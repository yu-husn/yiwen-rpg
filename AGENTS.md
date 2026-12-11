# Publishing this game

Keep GitHub Pages and the Cloudflare deployment on the same reviewed game build.

- GitHub repository: https://github.com/yu-husn/yiwen-rpg
- GitHub game: https://yu-husn.github.io/yiwen-rpg/
- Cloudflare: use the actual production URL and Git connection shown in its dashboard. Until that connection exists and is verified, report it as pending, never as deployed.
- Preserve TEA/tea free chapter selection and the current question bank and scoring rules unless the task changes them.

For each authorized game update:

1. Update the editable game source first, if a separate source project exists, then regenerate these public files.
2. Test the affected game behavior, save/load and mobile/tablet layouts as appropriate. Keep player saves, teacher materials, screenshots, credentials and local QA files out of this repository and upload package.
3. Stage only the intended public files, inspect `git diff --cached --name-status`, then run `node scripts/build-cloudflare.cjs` locally. Its public-file list requires Git-tracked assets and follows HTML and CSS references. Explicitly register runtime assets outside content-hashed media in `deployment.config.json`. Never deploy the whole working directory.
4. Review the exact public diff and staged file list and run the required independent code/security review before publishing. Do not upload or commit credentials. The packer only replaces a generated directory whose ownership manifest and contents still match; move unrelated files elsewhere yourself instead of deleting them.
5. Push the reviewed update to `main`. GitHub Pages deploys from this branch; configure Cloudflare Workers Builds to build and deploy the same branch automatically.
6. Production releases must come from that Git connection, not a separately uploaded local pack. Disable Cloudflare's **Enable Preview Builds** as well as Wrangler `preview_urls`. Record the observed production URL in `deployment.config.json` and this document after setup.
7. Wait for both deployments, then run `node scripts/verify-deployments.cjs https://yu-husn.github.io/yiwen-rpg/ ACTUAL_CLOUDFLARE_URL` from the clean committed checkout. Supply the registered real URL, not that literal placeholder. It checks the deployed commit, complete public resource hashes and every configured Cloudflare header. Inspect game behavior on the Cloudflare origin too.
8. Report completion only when both sites match the build and Cloudflare headers are present. If either deployment fails, report the failed destination and continue diagnosis; do not call a Git push alone a successful dual deployment.

The two origins have separate browser saves. Use the existing JSON export/import to transfer a journey. Cloudflare hosting and headers do not make client-side scores authoritative. WAF configuration depends on the connected domain and account; verify actual rules instead of claiming they are enabled.
