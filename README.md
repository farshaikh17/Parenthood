# Parenthood

[Play Parenthood in your browser](https://farshaikh17.github.io/Parenthood/)

A free, educational baby-care simulation. A simulated newborn needs you and can't tell
you why: watch them, try something, and get to know them over their whole first year, in about ten real weeks.
It is not medical advice or an assessment of anyone's fitness to parent.

![Parenthood’s nursery, with a drawn baby and a shelf of things to care for them with](public/parenthood-preview.jpg)

## What’s included
- A real-time care clock and an accelerated development clock.
- A drawn baby whose face and body show how they feel. Home describes what you'd notice; the numbers are one step away.
- Touch to investigate, and rocking by hand. A keyboard or a single button does both.
- Sound made entirely on the device: a voice for each baby, weather, care and three lullabies.
- Games that end when the baby has had enough, and walks to four places with twenty things to see.
- Moments in the parents' own lives, with choices that come up again months later.
- Ten first foods, and a baby with opinions about them.
- Twelve chapters, a film of your own pictures, a birthday and a letter.
- A shelf that keeps the book of every baby you've looked after.
- An older brother or sister, if you'd like: a baby from the shelf, now two and a half.
- Seasons outside the window, and a room you can do up.
- Thirty firsts and milestones, each a picture for the wall that can be saved as an image.
- Seven hidden traits per baby, learned through care.
- Care actions, away-care, an event timeline, and factual journals and reports.
- In-app night alerts when enabled; no notifications after the app closes.
- Just sit for a while: six quiet, moving places with sound, breathing and a timer, at `quiet.html`. Nothing to look after.
- Two parents, two phones: with the optional sharing service set up, invite the other parent to look after the same baby from their own phone. The shared copy is locked on the phone; the service can't read it. See [DEPLOY.md](DEPLOY.md).
- Browser-local saves and offline access after the first successful online visit. Use Settings to download a private backup or restore it on another device. No account.
- One writable Parenthood tab or installed window per browser profile. A second waits for the first to close, so it cannot overwrite a newer save.
- No account, ads, remote database, AI service or subscription. Saves stay in this browser unless you share a baby.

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
