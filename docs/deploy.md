# Deploy ParseFloe to Cloudflare Workers

| Engine | Source | Quick deploy |
| --- | --- | --- |
| AnyDoc | Repository root | [![Deploy AnyDoc to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/LeadsFarmer/parsefloe) |
| LiteParse | Self-contained liteparse-lab directory | [![Deploy LiteParse to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/LeadsFarmer/parsefloe/tree/main/liteparse-lab) |

Each button creates a separate user-owned project. Sign in to Cloudflare and GitHub, choose the Worker and repository names and enter a unique runtime secret named `API_TOKEN`. Use `openssl rand -hex 32` to generate it. Keep the token private. Cloudflare may prompt for repository and build permissions. The build and deploy scripts prepare the WASM binary before Wrangler bundles it. If the setup UI does not configure the secret, add it from the deployed Worker's Settings → Variables and Secrets as a runtime secret, not a build-only environment variable.

## Manual deployment

Use Node.js 22 and npm. Clone the repository. For AnyDoc use the root; for LiteParse run `cd liteparse-lab` first. Execute:

```bash
npm install
npm run build
npx wrangler login
npm run deploy
npx wrangler secret put API_TOKEN
```

Choose a unique Worker name if one already exists in your account. Use the actual deployment URL printed by Wrangler. Do not overwrite an existing unrelated Worker.

## Verify the deployed Worker

Set WORKER_URL to your actual HTTPS Worker URL. Set API_TOKEN to the runtime secret in your local shell without committing it. Generate a test PDF from the original repository root with `npm run sample:pdf`.

```bash
curl -fsS "$WORKER_URL/health"
# No auth: expected 401 when configured, 503 before the secret is set.
curl -s -o /dev/null -w '%{http_code}\n' \
  -H 'Content-Type: application/pdf' --data-binary @sample.pdf "$WORKER_URL/parse"
curl -fsS "$WORKER_URL/parse" \
  -H "Authorization: Bearer $API_TOKEN" \
  -H 'Content-Type: application/pdf' --data-binary @sample.pdf
```

AnyDoc returns Markdown; LiteParse returns native text and page metadata with OCR disabled. The placeholder secret is rejected. The health endpoint is public and the processing endpoints are authenticated; consider additional rate limiting or Cloudflare Access for your deployment. Preview URLs are disabled. Keep observability and document confidentiality in mind.

## Limits

Both bundles were previously built locally in CI and fit the current 64 MiB uncompressed Worker size limit. Free-tier CPU is limited to 10 ms per request and memory to 128 MB on both plans; some files may require a paid Workers plan or a different architecture. This project also caps uploads at 5 MiB. We do not claim that all documents work in the free tier. See [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) and [official deploy-button documentation](https://developers.cloudflare.com/workers/platform/deploy-buttons/). A dry-run build is not a real remote deployment; verify your deployment before using it with real documents.

## Troubleshooting

- 503 service_not_configured: set a non-placeholder runtime API_TOKEN.
- 401 unauthorized: check the bearer token.
- 413: input exceeds the project's size limit or the page limit.
- 422: parsing failed or OCR is required; OCR is not implemented.
- Cloudflare CPU or memory errors: try a smaller document or review your plan and resource limits.

