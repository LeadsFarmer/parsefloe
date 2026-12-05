# External reference corpora

## DP-Bench pilot

We evaluate 20 pages of Upstage's [DP-Bench](https://huggingface.co/datasets/upstage/dp-bench) (dataset card declares MIT) through the pinned [OpenDataLoader benchmark mirror](https://github.com/opendataloader-project/opendataloader-bench/tree/7af1d8f4d0c09f51ea1a5c6ba5f66e993286d109), which identifies DP-Bench as MIT in its third-party notices. The mirror supplies PDFs and matching Markdown references. The 200 PDF paths are sorted, selecting positions 5, 15, ..., 195, fixed before running. The [source manifest](../online/benchmarks/external/dp-bench-manifest.json) pins the revision, file sizes and Git blob hashes. Each downloaded file is checked before use.

This pilot compares the actual ParseFloe browser converter in five modes on the same pages. Mode order is rotated by fixture; one measured run per mode/page, no warm-up. All modes use the English OCR setting when applicable. WER/CER use our normalized text metrics (see [methodology](benchmarks.md)); reference score counts failures as zero. WER/CER and latency summarize successful cases only. These are **ParseFloe diagnostic metrics on a subset**, not official DP-Bench NID/TEDS scores or a claim of superiority over another published leaderboard. The sample is systematic, not guaranteed representative. No table geometry, formula fidelity, peak memory or multilingual scores are measured.

Only numerical metrics, identifiers, hashes, versions and source links are published. Third-party PDFs, references and predicted text are not committed, uploaded as artifacts or hosted by ParseFloe. Source data is fetched temporarily by the benchmark runner; browser requests are restricted to the locally served converter. The benchmark workflow is separate from site builds and runs only on its own code changes or manual dispatch.

## Reproduce

Build the converter in `online/` and start it locally as described in [benchmarks.md](benchmarks.md). Then in a second terminal:

```bash
cd online
TEST_URL=http://127.0.0.1:4173/ npm run benchmark:external
```

The metrics-only report is written to the ignored `online/external-benchmark-output/report.json` directory by default. The CI job publishes only this report as an artifact.

## OmniDocBench: optional local research adapter

The [OmniDocBench dataset card](https://huggingface.co/datasets/opendatalab/OmniDocBench) explicitly restricts the data to noncommercial research. Its evaluator code has an Apache-2.0 license, which does not override the dataset conditions. ParseFloe does **not** download, redistribute, benchmark or publish OmniDocBench data in its CI or commercial workflows.

For researchers with authorized noncommercial access, the optional adapter accepts a local OmniDocBench annotation JSON and matching image-derived PDFs created with the upstream image-to-PDF tool. It selects evenly spaced English pages with nonempty text references, respects ignored text blocks, sorts them by annotated reading order and checks file matching. It is intentionally limited to text-only diagnostics and does not implement the official OmniDocBench evaluator, table or formula scoring. Native PDF modes may fail on rasterized pages. No official leaderboard result is claimed.

Only run this locally if your use complies with the dataset terms:

```bash
cd online
EXTERNAL_SOURCE=omnidoc OMNIDOC_RESEARCH_ACK=1 \
OMNIDOC_ANNOTATIONS=/path/to/OmniDocBench.json \
OMNIDOC_PDF_DIR=/path/to/image-derived-pdfs \
OMNIDOC_REVISION=your-dataset-revision \
OMNIDOC_LIMIT=20 TEST_URL=http://127.0.0.1:4173/ \
npm run benchmark:external
```

The adapter refuses CI execution and requires explicit acknowledgement. Its synthetic schema/guard tests do not validate the actual dataset or the official evaluator. Results remain local; no automatic public publication exists. Source material and any derived data remain subject to upstream rights. Contact the dataset maintainers for permission before any commercial use.

## Attribution

- Upstage, [DP-Bench: Document Parsing Benchmark](https://huggingface.co/datasets/upstage/dp-bench).
- [OpenDataLoader Benchmark](https://github.com/opendataloader-project/opendataloader-bench), pinned revision `7af1d8f4d0c09f51ea1a5c6ba5f66e993286d109`.
- Ouyang et al., [OmniDocBench](https://arxiv.org/abs/2412.07626), CVPR 2025.

## First measured results (December 5, 2026)

[Public report](https://leadsfarmer.github.io/parsefloe/benchmarks/external/) · [Metrics JSON](https://leadsfarmer.github.io/parsefloe/benchmarks/external/report.json) · [CI run](https://github.com/LeadsFarmer/parsefloe/actions/runs/47556973189).

| Mode | Reference score | Completed | WER | CER | Median |
| --- | ---: | ---: | ---: | ---: | ---: |
| AnyDoc | 93.18% | 20/20 | 6.82% | 5.35% | 244 ms |
| Smart Router | 92.42% | 20/20 | 7.58% | 5.71% | 805 ms |
| LiteParse + Tesseract | 84.30% | 20/20 | 15.70% | 12.45% | 851 ms |
| LiteParse native | 83.60% | 20/20 | 16.40% | 13.35% | 361 ms |
| Docling.rs | 82.41% | 20/20 | 17.59% | 13.98% | 227 ms |

Smart Router improved 8 pages, tied 11, and degraded 1 compared with AnyDoc. OCR was selected on 10 pages. The largest regression (01030000000015) decreased from 91.52% to 49.55%. Further tuning must use a separate validation sample to avoid fitting the reported pilot.

## Router v2 validation

The [v2 protocol](router-v2.md) freezes the policy before evaluating a disjoint 20-page holdout (sorted positions 10, 20, …, 200). The paired workflow compares AnyDoc, the frozen v1 build and v2 on both splits, with one measured trial per mode/page. Results on the development pilot are not independent validation.

The [measured v2 validation report](https://leadsfarmer.github.io/parsefloe/benchmarks/router-v2/) records the results for both the development pilot and the disjoint holdout. See [policy and measured results](router-v2.md).
