# Changelog

## 1.1.0

### New
- **The baby is really there.** Home is now the nursery: a drawn, moving baby whose face and body show how they feel, in a room whose light follows your clock.
- **You read the baby, not a gauge.** Home describes what you'd see ("pulling both knees up") instead of "Hunger 35%". The numbers are still under About, if you're stuck.
- **Care plays out in the room.** Take something from the shelf and watch it happen. Most care is one tap. Tummy time and baths are now on the shelf too.
- **Pictures.** Each of 16 firsts and milestones hangs a picture on the wall and goes in the book. Any of them can be saved or shared as an image, made on your device.
- **Getting to know them.** Each baby has their own nature, and seven traits come to light as you look after them.
- **When to look in next.** An estimate of when the baby will want someone, so there's no need to hover.
- Choose skin, hair and clothes. Babies from older saves get a look of their own that stays the same.

### Changed
- Setup is two steps instead of four, starting with the baby. It no longer asks a question whose answer was never used.
- A new baby arrives hungry, so there is something to work out straight away.
- Breastfeeding is a short, usual or long feed, not a measured amount. Bottles start at a typical size for the baby's age.
- New look throughout, larger text, and typefaces chosen for reading when tired. New app icon.
- Units start out metric outside the US.

### Fixed
- A wet nappy now keeps getting wetter. Before, it hardly changed, and a carer covering for you would never change it.
- On phones the tabs stay on screen instead of scrolling away with the page.
- Care now applies to the baby's latest state, not the state from when you tapped.

## 1.0.0 — first public release

### Fixed
- Soothing (cuddle, rocking, bath, burp, feed, change) now has an effect that fades over several minutes instead of vanishing a second later.
- Parent sleep debt builds correctly during wakeful nights and is paid back by sleep.
- Night wakings are always recorded, so journals and reports no longer show "0 night wakings" when night alerts are off. The setting is now called "Night alerts" and only controls the in-app alert.
- While you are away in a two-caregiver home, the partner covering is the one who gets tired, not you.
- Switching to metric partway through a game no longer turns 3 fl oz into 3 ml.
- Care the baby doesn't need (a clean nappy, a full baby, no wind) no longer earns stress relief or confidence. It isn't counted as a feed or nappy change in the journal either. Overfeeding no longer says "still seems hungry".
- A brief tab switch no longer adds a "while you were away" entry.
- The night-alert cry now grows louder the longer it goes unanswered.

### Safety and content
- Solid-food guidance now says "around 6 months", matching WHO, AAP and the simulation itself.
- Added "never shake a baby" guidance to the self-care note and when the baby is inconsolable.
- More neutral wording on the caregivers screen; clearer nappy and timeline labels; no leftover development wording.

### Accessibility
- Action results, mood changes and urgent alerts are announced to screen readers.
- Dashboard cards (wellbeing, baby, needs, caregiver) work with the keyboard.
- Each screen sets its own page title and moves focus to its heading.
- Settings labels match their controls; higher-contrast source links; labelled pause control.
- Long names wrap instead of squeezing the dashboard header; names are limited to 40 characters.

### Reliability and performance
- Background changes are saved every 15 seconds and when the page is hidden, instead of rewriting the whole save every second. Anything you do is still saved straight away.
- Parenthood asks the browser to keep its storage when you start a journey (helps on iOS Safari).
- Offline loading no longer depends on the host's `Vary` header.

### Project
- Added the Apache-2.0 LICENSE that the source files already declared.
- Removed leftover AI Studio files and the obsolete `metadata.json`, which wrongly listed a server-side AI capability.
- Removed unused dependencies, moved build tools to devDependencies, and added React type definitions so the typecheck covers the UI.
