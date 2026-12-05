# Smart Router v2.0 — conservative OCR acceptance

## Motivation

The first [DP-Bench pilot](benchmarks/external/report.json) compared 20 fixed pages. The original router improved eight pages versus AnyDoc, tied eleven, and degraded one. In the largest regression, native extraction returned 223 normalized words, OCR returned 231, and the reference contained 224. Similar counts alone did not establish fidelity. The exact cause is not established by these metrics.

## Policy (frozen before validation)

For a PDF whose inspection recommends OCR, try native AnyDoc Markdown, then LiteParse + local Tesseract if the document is within the existing 20-page OCR cap. If native extraction is unavailable, use successful OCR as before. If both succeed, compare normalized Unicode word/number sequences locally:

- Require successful OCR calls, no reported failed calls, and no unresolved recommended-page coverage in the available indicators; this is not independently verified coverage.
- Reject substantial OCR text corruption.
- If native text is usable, require at least 85% of native word occurrences retained, 80% of native words retained in order (longest common subsequence), and OCR length of at least 85% of native word count.
- Keep native Markdown if OCR adds no new normalized words, introduces repeated-line warnings or exceeds the comparison budget.
- Allow clean completed OCR to replace severely corrupted native text; the output still requires review.
- Preserve native output with an explicit warning when OCR fails or exceeds the page limit. If neither candidate is usable, attempt native LiteParse or report the failure.

The exact token comparison is bounded to 4,096 words and 240,000 UTF-16 code units per candidate. LCS uses linear working memory and bounded quadratic time. When the comparison is too large, keep native Markdown with a warning instead of pretending the comparison succeeded. This is a risk-control heuristic, not a measure of truth, layout, or correctness. There is no guarantee of better extraction, and real scanned/mixed documents can still be incomplete. Compare engines exposes the OCR alternative when auto tried OCR and kept native. JSON routing includes version, decision reason, candidate counts and retention indicators; no text is copied into guard metadata.

The separate Quality v1.0 score is unchanged. Manual engine selection, file limits, browser-only processing and the Cloudflare Worker APIs are unchanged.

## Independent validation protocol

Compare the frozen v1 build at commit `320990da9dfc33887861f75e5fdd1966730a0f43`, AnyDoc alone, and v2 on the same local Chromium runner for each split. The original 20-page pilot is a development set. The separate [holdout manifest](../online/benchmarks/external/dp-bench-holdout.json) takes sorted source positions 10, 20, …, 200 of the same pinned 200-page DP-Bench mirror, fixed before running; no overlap with pilot positions 5, 15, …, 195. This is a systematic disjoint sample, not a representative random test, and related document types can occur in both splits. No OmniDocBench data is used.

Three modes × twenty pages = 60 measured cases per split, one trial per case, no warm-up, rotated mode order, fresh workers. Both versions use pinned top-level dependencies and the same browser build and runner within each split; transitive npm resolution can vary. Report includes all outcomes, normalized reference metrics, timings, route decisions and paired deltas. Only metrics/hashes and source IDs are stored; no reference or extracted document text is published.

Do not tune against the holdout and then present it as independent validation. Deploy v2 only after successful unit/browser/offline/worker tests and review of paired results. If the holdout regresses, retain v1 in production and report the regression.

## Measured v2 results (December 5, 2026)

[Public report](https://leadsfarmer.github.io/parsefloe/benchmarks/router-v2/) · [Pilot JSON](benchmarks/router-v2/pilot.json) · [Holdout JSON](benchmarks/router-v2/holdout.json) · [CI validation](https://github.com/LeadsFarmer/parsefloe/actions/runs/47558359744).

### Development pilot (20 pages)

| Mode | Reference score | WER | CER | Median | Completed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Smart Router v2 | 94.52% | 5.48% | 4.17% | 607 ms | 20/20 |
| AnyDoc | 93.18% | 6.82% | 5.35% | 193 ms | 20/20 |
| Smart Router v1 | 92.42% | 7.58% | 5.71% | 565 ms | 20/20 |

One improved, 19 tied, zero regressed relative to frozen v1.

### Disjoint holdout (20 pages)

| Mode | Reference score | WER | CER | Median | Completed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Smart Router v2 | 90.55% | 9.45% | 7.30% | 1,371 ms | 20/20 |
| AnyDoc | 86.77% | 13.23% | 10.87% | 253 ms | 20/20 |
| Smart Router v1 | 82.07% | 17.93% | 14.24% | 1,181 ms | 20/20 |

Four improved, 16 tied, zero regressed relative to frozen v1. Mean paired gain +8.48 percentage points, +3.78 points against AnyDoc. All 120 cases completed. The holdout was not used to tune thresholds. The two splits use different CPU models; only compare latency within each split. The v2 holdout median is about 16% slower than v1 and substantially slower than AnyDoc alone. Scores are normalized reference-text diagnostics, not official DP-Bench scores or a general superiority claim.

All PR browser, offline, worker and paired validation checks passed. [PR #1](https://github.com/LeadsFarmer/parsefloe/pull/1) merged as `e1ef9d409a92cb4c71358f2079a4dd51391d71d0` after review of the holdout.

## Full-corpus extension (December 5, 2026)

[Full JSON report](benchmarks/router-v2/full.json) · [Successful CI run](https://github.com/LeadsFarmer/parsefloe/actions/runs/47568749346) · [Exact benchmark implementation](https://github.com/LeadsFarmer/parsefloe/tree/a319a11d89513fd014aaf21bd4466b7d37e5d390/online/benchmarks/external).

The frozen v2 router, the pinned v1 commit and AnyDoc alone were evaluated on every PDF in the same pinned 200-page mirror. Ten interleaved 20-page shards cover every page exactly once; shards 05 and 10 repeat the 40 previously evaluated pages. The other eight shards contain 160 previously unevaluated pages. No policy thresholds were changed. Each shard ran all three modes with the existing localhost Chromium protocol and rotated ordering. Input paths, byte counts and Git blob hashes were pinned and checked. Unit tests verified coverage and disjointness. The aggregate verified all 600 planned cases; three AnyDoc cases failed.

| Mode | Reference score (all attempts) | WER (successful only) | CER (successful only) | Pooled median | Completed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Smart Router v2 | 90.19% | 9.81% | 7.63% | 949 ms | 200/200 |
| AnyDoc | 87.36% | 11.31% | 9.31% | 232 ms | 197/200 |
| Smart Router v1 | 85.66% | 14.34% | 11.56% | 819.5 ms | 200/200 |

| Group | Paired successful (AnyDoc/v2) | AnyDoc WER | v2 WER | Relative WER reduction |
| --- | ---: | ---: | ---: | ---: |
| Full 200 | 197 | 11.31% | 9.46% | 16.32% |
| Previously evaluated 40 | 40 | 10.03% | 7.46% | 25.56% |
| New 160 | 157 | 11.63% | 9.97% | 14.29% |

Relative WER reductions are calculated using unrounded means on jointly successful cases, not the complement of the clipped reference score. Across all attempts v2 improved/tied/degraded 59/116/25 vs AnyDoc, and 22/176/2 vs v1; the worst score decreases were 25.75 and 36.46 percentage points respectively. Failed conversions score zero only for reference-score comparisons. v2 selected AnyDoc on 113 pages and LiteParse + OCR on 87. The mean WER reduction versus v1 is 31.62% across all 200 paired successful cases. The new 160 pages scored 89.61% (v2) vs 86.71% (AnyDoc) including failures.

The pooled latency medians span different runners and are descriptive. Inspect the per-shard timings in the raw report for comparisons on matched hardware; v2 trades speed for text fidelity and robustness. This is not an official DP-Bench leaderboard score, layout/table evaluation, multilingual evaluation or guarantee for other documents. The 160 pages are new to this evaluation, not an external independent dataset.

The archived report is the exact CI artifact JSON (SHA-256 `5d13b5ab2128be9dbac496227c75fa9d48aecd9172cc316bf8081f416a2fcd64`). No source or predicted document text is included.

