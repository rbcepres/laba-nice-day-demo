#!/bin/bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
STABLE_FIXTURE="${LND_STABLE_ROOT:-$HOME/LND/worktrees/lnd-stable-v16.5.12-regression}"
CDP_ENDPOINT="http://127.0.0.1:19437"
TEST_PORT="4176"
MODE="${1:-focused}"
BROWSER_MODE="${2:-external}"
DEPENDENCY_SOURCE="${LND_PLAYWRIGHT_DEPENDENCIES:-$HOME/LND/laba-nice-day-demo-dev/node_modules}"

cd "$ROOT"
if [[ "$PWD" != "$ROOT" ]]; then echo "Unexpected worktree: $PWD" >&2; exit 2; fi
if [[ "$MODE" != "focused" && "$MODE" != "full" && "$MODE" != "gated" && "$MODE" != "auth-disabled" && "$MODE" != "auth-enabled" && "$MODE" != "auth-smoke" && "$MODE" != "rollback-compat" ]]; then echo "Usage: bash scripts/run-host-playwright.sh [focused|full|gated|auth-smoke|auth-disabled|auth-enabled|rollback-compat] [external|managed]" >&2; exit 2; fi
if [[ "$BROWSER_MODE" != "external" && "$BROWSER_MODE" != "managed" ]]; then echo "Browser mode must be external or managed" >&2; exit 2; fi
if [[ ! -d "$STABLE_FIXTURE" ]] || ! rg -q 'v16\.5\.12' "$STABLE_FIXTURE/sw.js"; then
  echo "Expected synthetic Stable v16.5.12 fixture missing or mismatched: $STABLE_FIXTURE" >&2; exit 2
fi
if [[ "$MODE" == "rollback-compat" ]] && { [[ ! -f "$STABLE_FIXTURE/local-auth.js" ]] || ! rg -q 'lnd-demo-v16\.5\.12-authcompat-1' "$STABLE_FIXTURE/sw.js" || ! rg -q 'PBKDF2-HMAC-SHA-256' "$STABLE_FIXTURE/local-auth.js"; }; then
  echo "rollback-compat mode requires the exact v16.5.12-authcompat.1 worktree as LND_STABLE_ROOT." >&2; exit 2
fi

RUN_ID="$(date -u +%Y%m%dT%H%M%SZ)-$$"
RUN_DIR="$ROOT/artifacts/tablet-ux/host-side-runs/$RUN_ID-$MODE"
mkdir -p "$RUN_DIR"
START_MARKER="$RUN_DIR/.run-start"
touch "$START_MARKER"
LOG="$RUN_DIR/execution.log"
created_link=0
cleanup() {
  if [[ "$created_link" == 1 && -L "$ROOT/node_modules" ]]; then rm "$ROOT/node_modules"; fi
}
trap cleanup EXIT INT TERM

if [[ ! -e "$ROOT/node_modules" ]]; then
  if [[ ! -f "$DEPENDENCY_SOURCE/@playwright/test/package.json" ]]; then
    echo "Pinned LND Playwright dependencies unavailable at $DEPENDENCY_SOURCE; no installation attempted." | tee "$LOG" >&2
    exit 2
  fi
  ln -s "$DEPENDENCY_SOURCE" "$ROOT/node_modules"
  created_link=1
fi
PLAYWRIGHT_VERSION="$(node -p "require('./node_modules/@playwright/test/package.json').version" 2>>"$LOG" || true)"
if [[ "$PLAYWRIGHT_VERSION" != "1.66.0" ]]; then
  echo "Expected existing Playwright 1.66.0, found ${PLAYWRIGHT_VERSION:-unavailable}. No install/update attempted." | tee -a "$LOG" >&2
  exit 2
fi

if lsof -nP -iTCP:"$TEST_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Local test port $TEST_PORT is already occupied; stopping without touching its owner." | tee "$LOG" >&2
  exit 2
fi

export LND_TEST_PORT="$TEST_PORT"
export LND_AUTH_TEST_ENABLED="${LND_AUTH_TEST_ENABLED:-0}"
export LND_STABLE_ROOT="$STABLE_FIXTURE"
export LND_UX_RELEASE_EVIDENCE_DIR="$RUN_DIR/visuals"
export NO_PROXY="${NO_PROXY:+$NO_PROXY,}127.0.0.1,localhost"
export no_proxy="${no_proxy:+$no_proxy,}127.0.0.1,localhost"

set +e
{
  echo "LND host-side Playwright run: $RUN_ID"
  echo "Mode: $MODE"
  echo "Browser mode: $BROWSER_MODE"
  echo "Worktree: $ROOT"
  echo "Branch: $(git branch --show-current)"
  echo "HEAD: $(git rev-parse HEAD)"
  echo "Local test server: 127.0.0.1:$TEST_PORT (Playwright webServer owns startup and shutdown)"
  echo "Stable fixture: $STABLE_FIXTURE (synthetic only)"
  echo "Playwright: $PLAYWRIGHT_VERSION; workers: 1"
  echo "Artifacts: $RUN_DIR"
  if [[ "$BROWSER_MODE" == "external" ]]; then
    export LND_CHROME_CDP_ENDPOINT="$CDP_ENDPOINT"
    export LND_CDP_HTTP_TIMEOUT_MS=10000
    export LND_CHROME_CDP_EXTERNAL=1
    echo "CDP endpoint: $CDP_ENDPOINT (externally managed; this script will not launch or close Chrome)"
    if ! node --input-type=module -e 'const u=process.env.LND_CHROME_CDP_ENDPOINT;const r=await fetch(`${u}/json/version`,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error(`CDP HTTP ${r.status}`);const j=await r.json();if(!j.Browser?.startsWith("Chrome/")||!j.webSocketDebuggerUrl)throw Error("Invalid CDP endpoint response");console.log(`CDP preflight: ${j.Browser}; WebSocket ID ${j.webSocketDebuggerUrl.split("/").at(-1)}`)'; then
      echo "CDP preflight failed; no test was started."; exit 2
    fi
  else
    unset LND_CHROME_CDP_ENDPOINT LND_CHROME_CDP_EXTERNAL
    export LND_CHROME_PATH="${LND_CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
    export LND_CHROME_STARTUP_TIMEOUT_MS=45000
    if [[ ! -x "$LND_CHROME_PATH" ]]; then echo "Managed Chrome executable is unavailable or not executable: $LND_CHROME_PATH"; exit 2; fi
    echo "Managed Chrome executable: $LND_CHROME_PATH"
    echo "Managed mode launches one task-owned Chrome in an isolated temporary profile, exposes CDP on loopback only, waits at most 45 seconds, and cleans up only its process group."
  fi
  run_status=0
  if [[ "$MODE" == "auth-smoke" ]]; then
    export LND_AUTH_TEST_ENABLED=0
    echo "Authentication configuration smoke: disabled default plus explicit enabled-mode probes"
    LND_TEST_ARTIFACTS="$RUN_DIR/auth-smoke" ./node_modules/.bin/playwright test --config=playwright.config.mjs tests/auth-config-modes.spec.mjs
    run_status=$?
  elif [[ "$MODE" == "auth-disabled" ]]; then
    export LND_AUTH_TEST_ENABLED=0
    echo "Authentication configuration: disabled; legacy Stable .12 authentication compatibility path"
    LND_TEST_ARTIFACTS="$RUN_DIR/auth-disabled" ./node_modules/.bin/playwright test --config=playwright.config.mjs tests/auth-config-modes.spec.mjs tests/consumable-pricing.spec.mjs tests/inventory-redesign.spec.mjs tests/payment-transactions.spec.mjs
    run_status=$?
  elif [[ "$MODE" == "auth-enabled" ]]; then
    export LND_AUTH_TEST_ENABLED=1
    echo "Authentication configuration: enabled; enhanced authentication regression plus full cumulative suite"
    node --test tests/consumable-pricing-core.test.mjs tests/inventory-engine.test.mjs
    node_status=$?
    if [[ "$node_status" != 0 ]]; then
      echo "Node regression failed; enabled browser regression not started."
      run_status="$node_status"
    else
      LND_TEST_ARTIFACTS="$RUN_DIR/auth-enabled" ./node_modules/.bin/playwright test --config=playwright.config.mjs
      run_status=$?
    fi
  elif [[ "$MODE" == "rollback-compat" ]]; then
    export LND_AUTH_TEST_ENABLED=0
    export LND_STABLE_CACHE_NAME='lnd-demo-v16.5.12-authcompat-1'
    echo "Focused same-origin upgrade and rollback against v16.5.12-authcompat.1; synthetic data only"
    LND_TEST_ARTIFACTS="$RUN_DIR/rollback-compat" ./node_modules/.bin/playwright test --config=playwright.config.mjs tests/acceptance.spec.mjs --grep 'authentication-compatible code rollback'
    run_status=$?
  elif [[ "$MODE" == "full" ]]; then
    node --test tests/consumable-pricing-core.test.mjs tests/inventory-engine.test.mjs
    node_status=$?
    if [[ "$node_status" != 0 ]]; then
      echo "Node regression failed; browser regression not started."
      run_status="$node_status"
    else
      LND_TEST_ARTIFACTS="$RUN_DIR/full" ./node_modules/.bin/playwright test --config=playwright.config.mjs
      run_status=$?
    fi
  elif [[ "$MODE" == "gated" ]]; then
    echo "Gated run: focused consumable browser regression first."
    LND_TEST_ARTIFACTS="$RUN_DIR/focused" ./node_modules/.bin/playwright test --config=playwright.config.mjs tests/consumable-pricing.spec.mjs
    focused_status=$?
    if [[ "$focused_status" != 0 ]]; then
      echo "Focused regression failed; full regression was not started."
      run_status="$focused_status"
    else
      echo "Focused regression passed; starting Node and full browser regression."
      node --test tests/consumable-pricing-core.test.mjs tests/inventory-engine.test.mjs
      node_status=$?
      if [[ "$node_status" != 0 ]]; then
        echo "Node regression failed; full browser regression was not started."
        run_status="$node_status"
      else
        LND_TEST_ARTIFACTS="$RUN_DIR/full" ./node_modules/.bin/playwright test --config=playwright.config.mjs
        run_status=$?
      fi
    fi
  else
    LND_TEST_ARTIFACTS="$RUN_DIR/focused" ./node_modules/.bin/playwright test --config=playwright.config.mjs tests/consumable-pricing.spec.mjs
    run_status=$?
  fi
  exit "$run_status"
} 2>&1 | tee "$LOG"
status=${PIPESTATUS[0]}
set -e
mkdir -p "$RUN_DIR/project-artifacts"
while IFS= read -r -d '' artifact; do
  relative="${artifact#"$ROOT/artifacts/"}"
  destination="$RUN_DIR/project-artifacts/$relative"
  mkdir -p "$(dirname "$destination")"
  cp -p "$artifact" "$destination"
done < <(find "$ROOT/artifacts" -path "$ROOT/artifacts/tablet-ux/host-side-runs" -prune -o -type f -newer "$START_MARKER" -print0)
printf '\nRun exit code: %s\nEvidence directory: %s\n' "$status" "$RUN_DIR" | tee -a "$LOG"
exit "$status"
