import http from "node:http";

const PORT = Number(process.env.MOCK_LLM_PORT ?? "4010");
const LATENCY_MS = Number(process.env.MOCK_LLM_LATENCY_MS ?? "40");
const ERROR_RATE = Number(process.env.MOCK_LLM_ERROR_RATE ?? "0");

const server = http.createServer((req, res) => {
  if (req.url === "/v1/chat/completions" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (Math.random() < ERROR_RATE) {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Simulated upstream 503" }));
        return;
      }

      const parsed = JSON.parse(body || "{}") as { stream?: boolean };
      setTimeout(() => {
        if (!parsed.stream) {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              choices: [{ message: { content: "*nods* Ready when you are." } }],
            })
          );
          return;
        }

        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
        });
        res.write(
          `data: ${JSON.stringify({
            choices: [{ delta: { content: "*smiles* " } }],
          })}\n\n`
        );
        setTimeout(() => {
          res.write(
            `data: ${JSON.stringify({
              choices: [{ delta: { content: "Let's continue the story." } }],
            })}\n\n`
          );
          res.write("data: [DONE]\n\n");
          res.end();
        }, LATENCY_MS);
      }, LATENCY_MS);
    });
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock LLM server listening on http://127.0.0.1:${PORT}/v1`);
});
