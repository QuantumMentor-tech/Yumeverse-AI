import { execSync } from "node:child_process";
import fs from "node:fs";

const SECRET_PATTERNS = [
  /sk-[A-Za-z0-9]{20,}/,
  /AIza[0-9A-Za-z\-_]{35}/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
  /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}\./,
];

function main() {
  const tracked = execSync("git ls-files", { encoding: "utf8" })
    .split(/\r?\n/)
    .filter(Boolean)
    .filter((f) => !f.endsWith(".lock") && !f.endsWith(".png"));

  const hits: string[] = [];
  for (const file of tracked) {
    if (!fs.existsSync(file)) continue;
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.test(content)) {
        hits.push(`${file} matched ${pattern}`);
      }
    }
  }

  if (hits.length > 0) {
    console.error("SECRETS SCAN FAILED:", hits);
    process.exit(1);
  }
  console.log(`Secrets scan passed (${tracked.length} tracked files).`);
}

main();
