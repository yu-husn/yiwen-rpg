# GitHub and Cloudflare deployment

Repository: https://github.com/yu-husn/yiwen-rpg

Existing GitHub game: https://yu-husn.github.io/yiwen-rpg/

The game is a static website. Cloudflare serves a second copy of the same build; it does not redirect students back to GitHub. A production Cloudflare URL is available only after its project has been created and deployed.

## Connect the repository

In Cloudflare **Workers & Pages → Create application → GitHub**, select only this repository and configure:

| Setting | Value |
| --- | --- |
| Worker name | `yiwen-rpg` |
| Production branch | `main` |
| Root directory | Repository root |
| Build command | `node scripts/build-cloudflare.cjs` |
| Deploy command | `npx --yes wrangler@4.173.1 deploy` |
| Build environment variable | `NODE_VERSION=24` |
| Package manager | `pnpm@11.25.0`; install the committed lockfile |
| Preview deployments | Turn off **Enable Preview Builds** in the dashboard; `preview_urls: false` also disables version URLs |

Use the free/static hosting option. Paid plans, domain purchases and unrelated permissions are not needed for this setup. If the Worker name is already used in the account, select an unused name and update `wrangler.jsonc` to match it before deployment.

The build copies public HTML, its script/style references, CSS imports/fonts/images, content-hashed media, build metadata, licenses and `_headers` into `cloudflare-dist`. JavaScript is parsed without execution to check the asset tables' image paths; missing referenced media stops the build. Use standalone paths in those tables, rather than constructing media filenames dynamically. The build writes a deployment manifest containing the Git commit and every public asset hash. References use relative URLs so the same game works under the GitHub subdirectory and the Cloudflare root. Additional runtime assets outside those tables must be explicitly listed in `deployment.config.json` and tracked in Git.

Configuration, instructions, local saves and QA materials are not uploaded to Cloudflare. Review the staged public Git file list too: the packer's exclusions do not prevent an accidental GitHub commit. No API token belongs in this repository; the Cloudflare Git connection supplies deployment authorization.

Locally run `pnpm install --frozen-lockfile --ignore-scripts` before packaging. Stage the intended public inputs first. The packer reads and validates all inputs, writes a temporary package, and only then replaces a prior generated package with a verified ownership manifest. Unknown output files or modified generated files stop the build without deleting them. Local packaging validates the release; production deployment runs from the reviewed `main` commit through Workers Builds.

After connecting `main`, each reviewed Git push triggers both GitHub Pages and Cloudflare Builds. Record the actual dashboard production URL in `deployment.config.json`, this document and `AGENTS.md`, then verify the first deployment. `cloudflareUrl: null` means setup is pending and the dual-site checker must fail.

## Check both destinations

Run the following with the actual URL from the Cloudflare deployment result:

```text
node scripts/verify-deployments.cjs https://yu-husn.github.io/yiwen-rpg/ ACTUAL_CLOUDFLARE_URL
```

The check requires a clean committed checkout and the two registered production URLs. It checks that GitHub `main` and its successful Pages deployment use that commit, that Cloudflare's manifest matches that commit, and that every published game resource on both origins has the expected hash. All matching `_headers` directives are checked on each Cloudflare resource. Missing assets, stale CSS/images/scripts, missing headers and redirects fail the check. Also exercise chapter selection, matching, combat and save/load in the browser; check phone and tablet sizes.

## Security and saves

`_headers` adds MIME sniffing prevention, referrer and browser capability restrictions, HTTPS persistence, and restrictions on object embedding, base URLs, forms and framing. The CSP deliberately does not restrict script execution in this change: the existing game engine and visitor script need separate compatibility and supply-chain work.

Workers/static hosting is not a substitute for server-side score validation. Custom WAF rules depend on the account and domain; a redirect or free hosting URL does not prove those rules are active. Check the actual domain/security configuration before reporting WAF protection.

Browser saves are scoped to each origin. Players switching between GitHub and Cloudflare can export a JSON save from one game and import it into the other. Never upload those player files with the game.

Official references: [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [Static Assets](https://developers.cloudflare.com/workers/static-assets/), [Headers](https://developers.cloudflare.com/workers/static-assets/headers/).
