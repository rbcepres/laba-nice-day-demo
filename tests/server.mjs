import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.LND_TEST_PORT || 4174);
const stableRoot = resolve(process.env.LND_STABLE_ROOT || resolve(root, '../laba-nice-day-demo'));
let upgradeCandidate = false;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.css': 'text/css; charset=utf-8'
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    if (url.pathname === '/__test__/upgrade-candidate' && req.method === 'POST') {
      upgradeCandidate = true;
      res.writeHead(204).end();
      return;
    }
    if (url.pathname === '/__test__/upgrade-stable' && req.method === 'POST') {
      upgradeCandidate = false;
      res.writeHead(204).end();
      return;
    }
    const upgradePath = url.pathname.startsWith('/upgrade/');
    const relative = upgradePath ? (url.pathname.slice('/upgrade/'.length) || 'index.html') : (url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1)));
    const base = upgradePath && !upgradeCandidate ? stableRoot : root;
    const path = resolve(base, relative);
    if (path !== base && !path.startsWith(base + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    let body = await readFile(path);
    if (relative === 'release-config.js' && process.env.LND_AUTH_TEST_ENABLED === '1') {
      body = Buffer.from(body.toString('utf8').replace('authenticationEnabled: false', 'authenticationEnabled: true'));
    }
    res.writeHead(200, {
      'Content-Type': types[extname(path)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

server.listen(port, '127.0.0.1', () => process.stdout.write(`LND synthetic acceptance server on 127.0.0.1:${port}\n`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
