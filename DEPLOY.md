# Publish Parenthood
GitHub Pages is the only host. GitHub Actions tests and builds the site on pull requests
and publishes the checked build when a change reaches `main`. The public app runs
entirely in the browser. No account, database, API key, billing or background service
is needed. The old integrations remain in Git history, not in the application.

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
