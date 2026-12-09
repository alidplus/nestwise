# Releasing

Publishing is a version bump and a tag. Do not run `npm publish` from a laptop. The release workflow does it.

## Publish

1. On `main`, set `version` in `package.json` to the new version, for example `0.1.0`. Commit that change.
2. Tag the same commit. The tag is `v` plus the version: `v0.1.0`.
3. Push the commit and the tag: `git push origin main` and `git push origin v0.1.0`.

Pushing a `v*` tag runs `.github/workflows/release.yml`. It installs dependencies, builds, tests, and refuses to publish unless the tag equals `v` plus `package.json`'s `version`. It then runs `npm publish --provenance --access public`. `prepublishOnly` builds and tests again before the pack. After a successful publish, the workflow opens a GitHub release for that tag.

The workflow authenticates with the `NPM_TOKEN` Actions secret (an npm granular access token that can publish `nestwise`). Provenance uses GitHub's OIDC token (`id-token: write`). The token never belongs in the repo.

## Trusted publishing

npm can trust this GitHub workflow and skip the token.

1. On npm, open the `nestwise` package, then Settings, then Trusted Publisher. Add GitHub Actions with repository `alidplus/nestwise` and workflow `release.yml`.
2. Remove `NODE_AUTH_TOKEN` from the publish step in `release.yml`.
3. Delete the `NPM_TOKEN` secret.

Leave `permissions: id-token: write` and `npm publish --provenance --access public`. The Node LTS runner's npm (11.5.1 or newer) uses the workflow's OIDC token to publish. `publishConfig.provenance` stays `true`.
