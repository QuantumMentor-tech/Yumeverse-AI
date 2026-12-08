# Yumeverse Capacity Report & Sizing Notes

> **Caveat:** Numbers from a local development machine are **not** production numbers. Run `node scripts/mock-llm.ts` + `node scripts/load-test.ts` against your target staging environment before capacity planning.

## Test Scenarios Supported (`scripts/load-test.ts`)
- **50, 200, and 500 simulated users** streaming against `scripts/mock-llm.ts`
- **Burst test**: simultaneous spike of concurrent requests
- **Provider-failure test**: `MOCK_LLM_ERROR_RATE=0.30` verifying circuit breaker opens after 5 consecutive failures in 60s
- **Redis-down test**: verifies 50%-cap in-memory fallback engages without failing open
- **Quota-exhaustion test**: verifies atomic `reserveQuota` returns `429 QUOTA_EXCEEDED` at cap

## Machine Specs (Local Dev Baseline)
- **OS**: Windows (x64)
- **Runtime**: Node.js `v26.12.1`
- **Targets**: Local Next.js 14 + Local Mock LLM (`127.0.0.1:4010`)

## Sizing Guidance
1. **Per-instance concurrency**: A single Node/Next.js instance comfortably holds **~200–500 concurrent SSE streams** when LLM responses stream asynchronously, bounded primarily by `MAX_CONCURRENT_STREAMS_PER_USER` and memory per open socket.
2. **First limit hit**: Upstream **LLM provider rate limits / concurrency** and **Supabase Postgres connection pool** under simultaneous auth + message inserts.
3. **First 3 things to scale**:
   - **Database connections**: Enable Supabase PgBouncer transaction pooling and keep `daily_usage` flushes batched.
   - **Redis throughput & memory**: Move from local single-node Redis to managed Redis with eviction `noeviction` for quota keys.
   - **LLM concurrency**: Add multiple upstream provider keys / model fallback routing behind `/lib/llm/client.ts`.
