import { spawnSync } from "node:child_process";

const pnpmCmd = process.platform === "win32" ? "pnpm.cmd" : "pnpm";

function runStep(label: string, cmd: string, args: string[]) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      NODE_OPTIONS: process.env.NODE_OPTIONS || "--max-old-space-size=4096",
    },
  });
  if (result.status !== 0) {
    console.error(`FAILED: ${label} (exit ${result.status ?? 1})`);
    process.exit(result.status ?? 1);
  }
}

runStep("Lint", pnpmCmd, ["lint"]);
runStep("Typecheck", pnpmCmd, ["typecheck"]);
runStep("Unit & Red-Team Tests", pnpmCmd, ["test"]);
runStep("RLS Audit", "node", ["scripts/rls-audit.ts"]);
runStep("Secrets Scan", "node", ["scripts/secrets-scan.ts"]);
runStep("Production Build", pnpmCmd, ["build"]);

if (process.env.SKIP_E2E !== "true") {
  runStep("Playwright E2E", pnpmCmd, ["test:e2e"]);
}

console.log("\nAll verify checks passed.");
