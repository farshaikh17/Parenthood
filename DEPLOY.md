# Publish Parenthood Free
The public build is the single-device simulation. No account, API key, billing setup,
Worker, database, scheduled task or AI service is required. Household sharing, closed-app
push, and AI narration are not included. The factual journal and journey report work locally.

## Build and verify the exact static files
```sh
bun install --frozen-lockfile
npm run lint
npm test
npm run build:free
```
Upload only `dist/` from `build:free`, not the older server build or any environment files.
The frontend supports both a host root and a GitHub Pages repository subpath.

## Free host
For this public repo, GitHub Pages is available on GitHub Free:
Settings → Pages → Build and deployment → Source → GitHub Actions.
Run **Publish Parenthood Free** from the reviewed source branch to deploy a verified static
build. It is manual to avoid publishing work in progress. Use the returned Pages URL, then
open the app once online before testing offline or adding it to your Home Screen.
Cloudflare Pages static Direct Upload can also host this same directory; no Pages Functions
are needed. Do not link the experimental backend to the public build.

## Release smoke
1. Open the public URL in a clean browser and start with a synthetic caregiver and baby.
2. Complete one care action, verify it appears in the timeline, and write a factual journal entry.
3. Reload and verify the same simulation and local journal survive. Once the service worker is
   active, go offline and reload. The page, styles and simulation should still work.
4. Check the install prompt or browser menu on the devices you support (separately from desktop).
5. Confirm no application request carries simulation data off-device.

## Experimental integrations are not launch-ready
The Worker source is preserved for further development, not deployed here. A shared household
needs authenticated membership, role checks, invitation expiry, revocation and isolation tests.
Push needs subscription ownership and real-device verification; optional AI needs a hard spend
cap and explicit consent before sending notes. Do not add a paid integration to the free release.
