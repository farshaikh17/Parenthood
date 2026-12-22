# Publish Parenthood
GitHub Pages is the only host. GitHub Actions tests and builds the site on pull requests
and publishes the checked build when a change reaches `main`. The public app runs
in the browser. No account, API key or billing is needed. One optional service, below,
lets two phones share a baby; without it the app hides that feature. The old integrations remain in Git history, not in the application.

## Work locally
```sh
bun install --frozen-lockfile
npm run dev
```
Before merging, run `npm run lint`, `npm test`, and `npm run build`.
`npm run preview` serves the production build for offline testing.

## Release
The repository's **Settings → Pages → Source** should be **GitHub Actions**.
Follow the **Publish Parenthood Free** run in the Actions tab. It publishes only
from the default branch. Use the deployment's reported site URL.

## Check after publishing
Start with a synthetic caregiver and baby. Log a care action, open the Timeline,
write a journal entry, then verify the same save and journal after an offline reload.
Allow the first online visit to finish caching the site before disconnecting.
The app does not transfer local saves across browsers or from an old domain.

## Save compatibility and release smoke
Use a modern browser with Web Locks and site storage enabled. If upgrading from a
release that predates the single-window guard, close or refresh all old Parenthood
tabs and installed windows before opening the updated build. This applies to old
runtime code already loaded on a device, not to saved simulation data.

On two same-origin tabs in one browser profile, confirm only the first can write.
Log a private synthetic journal note, close the first tab, and verify the second
recovers the latest note without a reload. Download a save and test invalid-file
rejection, Cancel, confirmation, reload, and restore in a clean browser profile.
Do not upload backups to public support issues.

## Two phones, one baby
`worker/` is a small Cloudflare Worker with one Durable Object per shared baby. It holds
the latest locked copy and a version number, and passes messages between the phones. It
never receives the key. It fits the Workers Free plan.

1. In `worker/`, run `npx wrangler deploy`. `ORIGINS` in `wrangler.toml` lists the sites
   allowed to connect, separated by commas.
2. Build the app with `VITE_TOGETHER_URL=https://<worker address>`. The build adds that one
   address to the content security policy. With no address, nothing about sharing is shown.

To try it locally, add `http://localhost:4173` to `ORIGINS`, run `npx wrangler dev --port 8799`
in `worker/`, then build with `VITE_TOGETHER_URL=http://localhost:8799` and `npm run preview`.

How it fits together: `src/share/secret.ts` (the code and the lock), `src/share/link.ts`
(the connection, and which phone lets time pass), `src/share/merge.ts` (what happens when
both phones changed something). `src/share/share.test.ts` runs them against the real service code.
