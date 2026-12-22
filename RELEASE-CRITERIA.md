# Parenthood release criteria

## Product scope

Parenthood is a free simulation of infant care for one player, or two parents on two
phones. It is not advice about real children or a test of parenting ability. The promise
is that a player can start a fictional household, practice caregiving routines and
return to their own progress.
Sharing a baby between two phones is offered only when the service in `worker/` is set
up. The current release does not promise accounts or alerts after the app closes.

## Web release gate

- From a fresh browser profile, start single- and two-caregiver journeys. Complete a
  feed and another care action, find both in the timeline, and verify the journal on reload.
- After a successful first visit, disconnect the origin and reopen. The app shell,
  saved journey and privacy notice should still open on the same device.
- In two tabs, the second must wait. After the first closes, the second must show
  the latest save rather than replacing it.
- Export a private backup, reject a malformed file and cancel a valid import without
  changing progress. Restore a valid backup in a fresh profile and verify a note and an
  action. When storage refuses a write, show the failure rather than claiming success.
- Test narrow phone and desktop layouts; use keyboard navigation, including tab order,
  dialog entry and exit, and visible focus. Record which browser/device actually ran.
- Run the typecheck, simulation suite and static release tests. Confirm GitHub Actions,
  the deployed entry asset, manifest and the matching service worker after publishing.

## Android is a separate release

Use the same app source if packaging for Android. A local test build is the first
step, not a Play release. On a physical phone, confirm first launch offline, keyboard
and system-bar insets, Back/TalkBack, save and backup after force-stop and reboot,
and data persistence after upgrading. Recheck the package’s privacy behavior,
including any OS backup, against the written notice. Do not describe the site or a
debug APK as store-ready. A signed release bundle and the applicable Google Play
testing and submission requirements must be verified separately.
