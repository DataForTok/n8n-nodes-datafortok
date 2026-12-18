# Publishing @datafortok/n8n-nodes-datafortok (owner steps)

Checked against n8n's docs, the starter and `@n8n/node-cli` 1.6.5 on 2026-12-18:
- Verification guidelines: https://docs.n8n.io/connect/create-nodes/build-your-node/reference/verification-guidelines
- Submit community nodes: https://docs.n8n.io/connect/create-nodes/deploy-your-node/submit-community-nodes
- Starter repo: https://github.com/n8n-io/n8n-nodes-starter (commit cc23e97)
- npm trusted publishing: https://docs.npmjs.com/trusted-publishers

## What the rules require, and where this package stands

| n8n requirement | This package |
|---|---|
| Built with the `n8n-node` CLI (`@n8n/node-cli` 0.23.0 or later); `n8n-node lint` clean | `npm run lint` clean with node-cli 1.6.5; `npm run build` clean |
| Passes `npx @n8n/scan-community-package <package>` | Local scan of the built folder passes ("passed the security checks that run before publishing"). Provenance and source checks run after the first publish |
| From 2026-05-01, published from a GitHub Action with an npm provenance statement; local publishes are refused | `.github/workflows/publish.yml` runs on a version tag with `id-token: write`; `n8n-node release` in CI publishes with `NPM_CONFIG_PROVENANCE=true` |
| npm repository URL matches the GitHub repo; same author on npm and GitHub; MIT licence | `repository` = `github.com/DataForTok/n8n-nodes-datafortok`; author DataForTok, info@datafortok.com; `LICENSE.md` MIT |
| No runtime dependencies; no env vars or file access; one service per package; English | None / none / DataForTok only / English |
| Official-node signals: company email domain, npm scope, GitHub org, listing on the vendor's site | Scoped name `@datafortok/...` (the npm scope already holds `@datafortok/client`), GitHub org DataForTok, info@datafortok.com. Still to do: an n8n page on datafortok.com |

## Steps

1. **Public repo.** Create `github.com/DataForTok/n8n-nodes-datafortok` (default branch `main`: `n8n-node release` requires it) and push this folder as its root, including `.github/workflows/publish.yml` and `package-lock.json` (the workflow runs `npm ci`).
2. **Local check.**
   ```bash
   npm ci
   npm run lint
   npm run build
   npx @n8n/scan-community-package .
   npm run dev        # n8n with the node loaded at http://localhost:5678
   ```
   In the local n8n: create the credential with a `sk_test_` key (the test should pass), run Profile → Get and Video → Get, import the templates, attach the node to an AI Agent as a tool. Then one live run with a `sk_live_` key. Note the n8n version in `CHANGELOG.md`.
3. **npm auth for the Action.** Either
   - **Trusted Publisher** (preferred): npmjs.com → package settings → Publish access → Trusted Publishers → GitHub Actions: owner `DataForTok`, repo `n8n-nodes-datafortok`, workflow `publish.yml`, environment blank. If npm will not let you configure it before the package exists, use the token route for 0.1.0 and switch afterwards; or
   - **Granular token**: read-and-write on `@datafortok/*`, saved as the `NPM_TOKEN` repo secret. Delete it once the Trusted Publisher works.
4. **Release.** `npm run release` locally on `main`: it lints, builds, bumps the version, updates the changelog, commits, tags and pushes. The tag starts `publish.yml`, which publishes with provenance. `publishConfig.access` is `public`, so the scoped package is public.
5. **Scan the published package.** `npx @n8n/scan-community-package @datafortok/n8n-nodes-datafortok` must pass, including provenance.
6. **Submit for verification** at https://creators.n8n.io/nodes; tick "I am an official representative of this integration". Review takes up to four weeks.
7. **After approval:** add the npm and n8n links to datafortok.com (integrations page) and submit the workflow templates (one at a time until three are approved).
