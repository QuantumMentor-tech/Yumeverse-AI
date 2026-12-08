/**
 * Plain Node load-test runner against a local mock OpenAI-compatible LLM.
 * Usage: node scripts/load-test.ts --url=http://127.0.0.1:4010/v1 --users=50 --durationSec=15
 * NEVER point this script at a real LLM provider.
 */

function parseArg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const match = process.argv.find((a) => a.startsWith(prefix));
  return match ? match.slice(prefix.length) : fallback;
}

async function runScenario(
  targetUrl: string,
  users: number,
  durationSec: number
) {
  if (!targetUrl.includes("127.0.0.1") && !targetUrl.includes("localhost")) {
    throw new Error("Load test may ONLY target localhost / 127.0.0.1 mock servers.");
  }

  const endAt = Date.now() + durationSec * 1000;
  const ttfts: number[] = [];
  let total = 0;
  let ok = 0;
  let errors = 0;

  async function worker() {
    while (Date.now() < endAt) {
      total += 1;
      const start = performance.now();
      try {
        const res = await fetch(`${targetUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "mock-model",
            stream: true,
            messages: [{ role: "user", content: "Hello" }],
          }),
        });
        if (!res.ok || !res.body) {
          errors += 1;
          continue;
        }
        const reader = res.body.getReader();
        await reader.read();
        ttfts.push(performance.now() - start);
        while (!(await reader.read()).done) {
          // drain
        }
        ok += 1;
      } catch {
        errors += 1;
      }
    }
  }

  const startedAt = performance.now();
  await Promise.all(Array.from({ length: users }, () => worker()));
  const elapsedSec = Math.max(0.001, (performance.now() - startedAt) / 1000);

  ttfts.sort((a, b) => a - b);
  const p50 = Math.round(ttfts[Math.floor(ttfts.length * 0.5)] ?? 0);
  const p95 = Math.round(ttfts[Math.floor(ttfts.length * 0.95)] ?? 0);
  const rps = Number((total / elapsedSec).toFixed(1));
  const successRate = total > 0 ? Number(((ok / total) * 100).toFixed(1)) : 0;
  const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

  return { users, total, ok, errors, successRate, p50, p95, rps, memMb };
}

async function main() {
  const url = parseArg("url", "http://127.0.0.1:4010/v1");
  const users = Number(parseArg("users", "50"));
  const durationSec = Number(parseArg("durationSec", "10"));

  const stats = await runScenario(url, users, durationSec);
  console.log(JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
