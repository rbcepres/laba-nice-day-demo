import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const chrome = process.env.LND_CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const startupTimeoutMs = Number(process.env.LND_CHROME_STARTUP_TIMEOUT_MS || 45000);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const tail = value => value.slice(-4000);

function ownedGroupAlive(child) {
  if (!child.pid) return false;
  if (process.platform === 'win32') return child.exitCode === null && child.signalCode === null;
  try { process.kill(-child.pid, 0); return true; }
  catch (error) { return error.code === 'EPERM'; }
}

const ownedBrowserAlive = child => !!child.pid && child.exitCode === null && child.signalCode === null;

function signalOwnedGroup(child, signal) {
  if (!child.pid) return;
  if (process.platform === 'win32') { if (child.exitCode === null) child.kill(signal); return; }
  // Only signal the isolated process group while its directly spawned leader
  // is still alive. After that point a reused PGID must never be signalled.
  if (!ownedBrowserAlive(child)) return;
  try { process.kill(-child.pid, signal); }
  catch (error) { if (error.code !== 'ESRCH') throw error; }
}

async function stopOwnedChrome(child, graceMs = 5000) {
  if (!ownedBrowserAlive(child)) {
    if (ownedGroupAlive(child)) throw new Error(`Chrome leader ${child.pid} exited while its process group remains; leaving that group and profile untouched for safe owner review`);
    return;
  }
  signalOwnedGroup(child, 'SIGTERM');
  const deadline = Date.now() + graceMs;
  while (ownedGroupAlive(child) && Date.now() < deadline) await delay(100);
  if (!ownedBrowserAlive(child) && ownedGroupAlive(child)) throw new Error(`Chrome leader ${child.pid} exited while child processes remain; refusing to signal a possibly reused process group`);
  if (ownedGroupAlive(child)) {
    signalOwnedGroup(child, 'SIGKILL');
    const killDeadline = Date.now() + 2000;
    while (ownedGroupAlive(child) && Date.now() < killDeadline) await delay(100);
  }
  if (ownedGroupAlive(child)) throw new Error(`Task-owned Chrome process group ${child.pid} did not exit after bounded cleanup`);
}

async function diagnostics({ child, stdout, stderr, profile, args, spawnError, portFile }) {
  let profileInfo = 'unavailable';
  let portInfo = 'not created';
  try {
    const info = await stat(profile);
    profileInfo = `mode=${(info.mode & 0o777).toString(8)} uid=${info.uid} gid=${info.gid}`;
  } catch (error) { profileInfo = `${error.code}: ${error.message}`; }
  try { portInfo = JSON.stringify((await readFile(portFile, 'utf8')).slice(0, 500)); }
  catch (error) { portInfo = `${error.code}: ${error.message}`; }
  return [
    `Chrome: ${chrome}`,
    `Arguments: ${args.join(' ')}`,
    `Profile: ${profile} (${profileInfo})`,
    `DevToolsActivePort: ${portInfo}`,
    `Process PID=${child.pid} exit=${child.exitCode} signal=${child.signalCode} killed=${child.killed}`,
    spawnError ? `Spawn error: ${spawnError.stack || spawnError}` : '',
    `stdout tail:\n${tail(stdout) || '(empty)'}`,
    `stderr tail:\n${tail(stderr) || '(empty)'}`
  ].filter(Boolean).join('\n');
}

export default async function globalSetup() {
  const externalEndpoint = process.env.LND_CHROME_CDP_ENDPOINT;
  if (externalEndpoint) {
    const response = await fetch(`${externalEndpoint.replace(/\/$/, '')}/json/version`, { signal: AbortSignal.timeout(Number(process.env.LND_CDP_HTTP_TIMEOUT_MS || 10000)) }).catch(error => {
      throw new Error(`Owner-provided Chrome CDP endpoint is unreachable: ${externalEndpoint} (${error.message})`);
    });
    if (!response.ok) throw new Error(`Owner-provided Chrome CDP endpoint returned HTTP ${response.status}`);
    const version = await response.json();
    if (!version.Browser?.startsWith('Chrome/') || !version.webSocketDebuggerUrl) throw new Error('Owner-provided endpoint is not a usable Chrome CDP endpoint');
    process.env.LND_CHROME_CDP_ENDPOINT = externalEndpoint.replace(/\/$/, '');
    process.env.LND_CHROME_CDP_STARTUP_MS = 'external-owner-managed';
    process.env.LND_CHROME_CDP_EXTERNAL = '1';
    return async () => {};
  }

  const executable = await stat(chrome).catch(error => {
    throw new Error(`Chrome executable is unavailable: ${chrome} (${error.code}: ${error.message})`);
  });
  if (!(executable.mode & 0o111)) throw new Error(`Chrome executable is not executable: ${chrome}`);

  const profile = await mkdtemp(path.join(os.tmpdir(), 'lnd-playwright-chrome-'));
  const args = [
    '--headless=new', '--disable-gpu', '--disable-background-networking',
    '--disable-extensions', '--no-first-run', '--no-default-browser-check',
    '--enable-logging=stderr', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'
  ];
  const child = spawn(chrome, args, { stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
  let stdout = '';
  let stderr = '';
  let spawnError = null;
  child.stdout.on('data', chunk => { stdout = (stdout + chunk.toString()).slice(-6000); });
  child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-6000); });
  child.once('error', error => { spawnError = error; });
  const portFile = path.join(profile, 'DevToolsActivePort');
  const started = Date.now();
  let port = null;

  try {
    while (Date.now() - started < startupTimeoutMs) {
      if (spawnError) throw spawnError;
      if (child.exitCode !== null || child.signalCode !== null) throw new Error('Chrome exited before CDP became ready');
      try {
        const [value] = (await readFile(portFile, 'utf8')).split('\n');
        const parsed = Number(value);
        if (Number.isInteger(parsed) && parsed > 0 && parsed < 65536) {
          const response = await fetch(`http://127.0.0.1:${parsed}/json/version`, { signal: AbortSignal.timeout(2000) });
          if (response.ok) {
            const version = await response.json();
            if (version.Browser && version.webSocketDebuggerUrl) { port = parsed; break; }
          }
        }
      } catch {
        // Chrome can create DevToolsActivePort before its HTTP endpoint is ready.
      }
      await delay(250);
    }
    if (!port) throw new Error(`Chrome CDP endpoint did not become ready within ${startupTimeoutMs} ms`);
    process.env.LND_CHROME_CDP_ENDPOINT = `http://127.0.0.1:${port}`;
    process.env.LND_CHROME_CDP_STARTUP_MS = String(Date.now() - started);
    console.log(`Task-owned Chrome ready: PID/process-group ${child.pid}; loopback CDP port ${port}; startup ${process.env.LND_CHROME_CDP_STARTUP_MS} ms; isolated profile ${profile}`);
  } catch (error) {
    let cleanupError = '';
    try { await stopOwnedChrome(child); } catch (failure) { cleanupError = ` Cleanup error: ${failure.message}`; }
    const detail = await diagnostics({ child, stdout, stderr, profile, args, spawnError, portFile });
    if (!ownedGroupAlive(child)) await rm(profile, { recursive: true, force: true });
    throw new Error(`${error.message}\n${detail}${cleanupError}`, { cause: error });
  }

  return async () => {
    await stopOwnedChrome(child);
    await rm(profile, { recursive: true, force: true });
  };
}
