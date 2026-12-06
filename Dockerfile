# ParseFloe MCP v0.2.1 — Glama stdio inspection, Linux
# Release commit: dfca0e79b6e7cf4e0408bb31ae315b97c415afa6
FROM node:22-bookworm-slim AS release
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*
RUN curl --fail --show-error --silent --location --retry 3 \
      --proto '=https' --proto-redir '=https' \
      https://github.com/LeadsFarmer/parsefloe/releases/download/mcp-v0.2.1/parsefloe-mcp-0.2.1.tgz \
      --output /tmp/parsefloe.tgz \
    && echo 'ecb7dec28167c86df8be4e57bde1b5fd41eafdcfc4c29a5c11215dd2d9f200df  /tmp/parsefloe.tgz' | sha256sum -c - \
    && mkdir -p /opt/parsefloe \
    && tar -xzf /tmp/parsefloe.tgz --strip-components=1 --no-same-owner --no-same-permissions -C /opt/parsefloe \
    && chmod -R a-w /opt/parsefloe \
    && rm /tmp/parsefloe.tgz

FROM node:22-bookworm-slim AS runtime
LABEL org.opencontainers.image.title="ParseFloe MCP" \
      org.opencontainers.image.version="0.2.1" \
      org.opencontainers.image.source="https://github.com/LeadsFarmer/parsefloe" \
      org.opencontainers.image.revision="dfca0e79b6e7cf4e0408bb31ae315b97c415afa6" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production
COPY --from=release /opt/parsefloe /opt/parsefloe
RUN mkdir -p /documents \
    && chmod 0555 /documents
WORKDIR /opt/parsefloe
USER node
# Fail the build if a bundled runtime or any local model is missing.
RUN node --input-type=module -e 'import {readFileSync,readdirSync,statSync} from "node:fs"; import {dirname,join} from "node:path"; import {fileURLToPath} from "node:url"; import assert from "node:assert/strict"; const p=JSON.parse(readFileSync("package.json","utf8")); assert.equal(p.version,"0.2.1"); const [major,minor]=process.versions.node.split(".").map(Number); assert(major===22 && minor>=12); for(const dep of ["@modelcontextprotocol/sdk/server/mcp.js","zod/v4","tesseract.js"]){assert(import.meta.resolve(dep));} for(const dep of ["@firecrawl/anydoc-wasm","@llamaindex/liteparse-wasm","docling.rs-wasm/web"]){const dir=dirname(fileURLToPath(import.meta.resolve(dep))); const files=readdirSync(dir).filter(n=>n.endsWith("_bg.wasm")); assert.equal(files.length,1,dep); assert(statSync(join(dir,files[0])).size>0,dep);} for(const code of "eng fra spa deu ita por nld pol tur ara rus ukr hin chi_sim chi_tra jpn kor".split(" ")){assert(statSync(`generated/lang/${code}.traineddata.gz`).size>10000,code);} for(const name of ["router.js","quality.js","ocr-guard.js","ocr-languages.js"]){assert(statSync(`generated/${name}`).size>0,name);} '
RUN test "$(node src/server.js --version)" = '0.2.1'
WORKDIR /documents
# Do not expose HTTP or use a filesystem-wide allow-list. Keep stdin open.
# Runtime callers should mount documents read-only and disable network access.
ENTRYPOINT []
CMD ["node", "/opt/parsefloe/src/server.js", "--allow-dir", "/documents"]
