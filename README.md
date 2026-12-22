# Parenthood

[Play Parenthood in your browser](https://farshaikh17.github.io/Parenthood/)

A free, educational baby-care simulation. Care for a simulated newborn, track sleep,
feeds and other care, and see how routines change over six developmental months.
It is not medical advice or an assessment of anyone's fitness to parent.

![Parenthood’s caregiving dashboard with a fictional household](public/parenthood-preview.jpg)

## What’s included
- A real-time care clock and an accelerated development clock.
- Care actions, milestones, away-care, an event timeline, and factual journals and reports.
- In-app night alerts when enabled; no notifications after the app closes.
- Browser-local saves and offline access after the first successful online visit. Use Settings to download a private backup or restore it on another device. No account or upload.
- One writable Parenthood tab or installed window per browser profile. A second waits for the first to close, so it cannot overwrite a newer save.
- No account, ads, remote database, AI service or subscription. Saves stay in this browser.

## Run and release
```sh
bun install --frozen-lockfile
npm run dev
```
Run `npm run lint`, `npm test`, and `npm run build` to verify. GitHub Actions
publishes the static site from `main` to GitHub Pages. [Release and verification guide](DEPLOY.md).

The React/TypeScript UI calls deterministic simulation rules. Recorded actions drive
journals and reports. The project was built with AI assistance; AI is not part of the running app.

[Product scope and release criteria](RELEASE-CRITERIA.md).

## License
Apache License 2.0. See [LICENSE](LICENSE). Changes are listed in [CHANGELOG.md](CHANGELOG.md).
