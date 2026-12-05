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


## Browser reference benchmark v1.0

[Published results](https://leadsfarmer.github.io/parsefloe/benchmarks/) · [Machine-readable report](https://leadsfarmer.github.io/parsefloe/benchmarks/report.json) · [Corpus ZIP](https://leadsfarmer.github.io/parsefloe/benchmarks/corpus.zip)

Seven original synthetic fixtures with exact expected text: native two-page PDF, native PDF table, CSV table, DOCX with a table, English and French image-only PDFs, and a mixed native/scanned PDF. Source: [corpus.mjs](../online/benchmarks/corpus.mjs). Generated corpus manifest contains expected text, expected table rows, file sizes and SHA-256 hashes. Scans are rasterized with Chromium and may differ in bytes across platforms. Corpus files are published under the repository MIT license.

### Reproduce

From the repository root, build and serve the converter:

```bash
cd online
npm install
npm run build
npx playwright install --with-deps chromium
npm run preview -- --host 127.0.0.1 --port 4173
```

In a second terminal:

```bash
cd online
TEST_URL=http://127.0.0.1:4173/ BENCHMARK_TRIALS=3 npm run benchmark
```

The runner produces `benchmark-output/index.html`, `report.json`, `corpus.json`, fixture files and `corpus.zip`. Set `BENCHMARK_OUTPUT_DIR` to choose another output directory. In CI, results are placed under the public site's benchmarks directory and uploaded as a workflow artifact. All inputs are synthetic; no credentials, uploads or remote inference calls are used.

### Metrics and interpretation

- One unmeasured warm-up and three measured trials per applicable fixture/mode by default. Fresh parser worker per conversion; browser service worker is blocked and request interception disables ordinary HTTP caching. End-to-end wall-clock includes asset loading over localhost, WASM initialization, parsing and UI rendering. Report includes CPU, platform, browser, versions and commit.
- WER and CER: Levenshtein edits divided by reference word/character count. Unicode NFKC, lowercase, common markup wrappers removed; retain Unicode letters/digits, accents and order, collapse whitespace. CER is computed on joined normalized tokens. Punctuation/layout are not scored. WER/CER may exceed 100%.
- Reference score = max(0, 1 - normalized WER). Failed trials receive zero for ranking but no fabricated WER/CER or successful latency. Rankings are mean reference scores within each document group with matched fixtures; no universal winner. WER/CER and timings summarize successful runs only. Native-only modes on scanned PDFs are diagnostic controls.
- Table row recall = fraction of expected rows whose normalized token sequence is contiguous in the output. Markdown pipe-row recall = exact normalized cells in a pipe-delimited line for Markdown outputs. These are content/format proxies, not layout, cell geometry, span or TEDS evaluations. TXT does not receive a Markdown row score.
- Every measured trial retains its outcome, duration, actual extracted text (capped for publication), reference metrics and available heuristic quality indicator. Failed conversions remain visible. Pure metric tests cover normalization, edits, row checks and failure aggregation.

The corpus is small and clean. It cannot establish production accuracy, performance on difficult scans, complex tables, real-world layouts, multilingual documents, mobile devices or peak memory. The reference-free Quality v1.0 score is separately reported, not used as a substitute for reference metrics. Broader corpus, memory instrumentation and calibrated scoring remain future work.

## Independent reference corpus

See the [external corpus guide](external-benchmark.md) for the pinned 20-page DP-Bench pilot and optional local-only OmniDocBench research adapter. External results are kept separate from synthetic tests.

The full-corpus extension evaluated all 200 pinned DP-Bench pages (600 attempts), including 160 new pages. See the [full evaluation protocol and measured results](router-v2.md#full-corpus-extension-december-5-2026) and [raw JSON](benchmarks/router-v2/full.json). This uses text-only reference metrics, not official leaderboard scoring.
