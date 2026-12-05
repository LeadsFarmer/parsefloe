# Reproducible parser benchmark

The synthetic, one-page fixture is generated entirely in JavaScript and contains two known text strings. The benchmark checks both strings appear in each engine's output. No customer files, remote downloads or credentials are required.

## Run locally

Install dependencies and build both Workers, then start them on ports 8787 and 8789 using the README instructions, with separate inspector ports (9229 for AnyDoc and 9230 for LiteParse) to avoid Wrangler's internal socket conflict. From the repository root:

```bash
npm run benchmark
TRIALS=20 BENCHMARK_OUTPUT=benchmark-results.json npm run benchmark
```

Set `PARSEFLOE_TOKEN` to match both local Workers if you choose a different token.

## Interpretation

The report records median, minimum and maximum HTTP wall-clock latency after one warm-up per engine, text length and expected-text checks. It does not measure isolated WASM CPU time, cold starts, peak memory, OCR accuracy or production Cloudflare performance. The output formats differ; text length is not an accuracy score. LiteParse marks extraction incomplete because OCR is disabled. Compare runs only under similar hardware and runtime conditions.

CI uploads the JSON report when the smoke benchmark passes. No results are claimed before the job completes. Future work: larger files, multipage documents, scanned PDFs, tables and memory measurements.

## Browser functional tests (separate from benchmarks)

The [browser smoke suite](../online/test.mjs) verifies automatic routing, local English OCR on an image-only PDF, native PDF and CSV extraction, mixed-file batches and ZIP/manifest contents. These are functional checks, not comparative performance or accuracy scores. See the [successful browser workflow](https://github.com/LeadsFarmer/parsefloe/actions/runs/47548904140).
