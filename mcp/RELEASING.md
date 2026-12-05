# ParseFloe MCP — release distribution

## Current release

Version 0.2.0 is published on [npm](https://www.npmjs.com/package/parsefloe-mcp) and [GitHub](https://github.com/LeadsFarmer/parsefloe/releases/tag/mcp-v0.2.0). Both public npm and GitHub tarballs have SHA-256 `0f830343ad818aa4beae80e6dd4ad98bc69d0d97d2f6f41a066bf10ae15eb5dc`. Never repack or overwrite that version.

## npm Trusted Publishing

The maintainer must authorize GitHub Actions in the package settings on npmjs.com. Set:

- Provider: GitHub Actions
- Organization or user: `LeadsFarmer`
- Repository: `parsefloe`
- Workflow filename: `publish-npm.yml`
- Environment: leave empty (the workflow does not use a named environment)
- Allowed action: `npm publish`

See [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/). Configure this when a new release is ready: an unvalidated Trusted Publisher configuration expires after two days. The workflow uses a GitHub-hosted runner, Node 24, no stored npm token, no dependency cache, and a separate verification job without OIDC permission. Run with `publish=false` first; this verifies the public release without publishing. For the next release, run with `publish=true` only after reviewing the verified GitHub release and enabling Trusted Publishing. Already published versions are compared by SHA-256 and skipped if identical. Do not retry if npm accepted the upload but the public registry is still processing it.

## Next MCP version

Before creating a new release, add the exact ownership field to the npm package manifest:

```json
{"mcpName":"io.github.LeadsFarmer/parsefloe"}
```

Bump the npm package and MCPB manifest version together, adapt the release build to use that version, and run all package and offline tests. npm 0.2.0 does not contain this ownership field; do not claim that it is listed as an npm package in the MCP Registry. The existing active registry entry uses MCPB and remains valid.

After the new GitHub release and npm version are public, verify that the npm tarball matches the tested GitHub archive. Update `server.json` with the new version, the new MCPB URL and SHA-256, and add an npm package descriptor with the same version:

```json
{
  "registryType": "npm",
  "identifier": "parsefloe-mcp",
  "version": "NEXT_VERSION",
  "transport": {"type": "stdio"},
  "packageArguments": [
    {
      "type": "named",
      "name": "--allow-dir",
      "description": "Absolute path to a dedicated local document folder.",
      "isRequired": true,
      "valueHint": "directory"
    }
  ]
}
```

Replace NEXT_VERSION with the released version; keep the mandatory directory argument with no default. Validate the complete manifest using the pinned official publisher before publication. Verify both package descriptors in the public registry response. Never publish a registry entry pointing to an unavailable npm version. See [official MCP package ownership rules](https://github.com/modelcontextprotocol/registry/blob/main/docs/modelcontextprotocol-io/package-types.mdx).
