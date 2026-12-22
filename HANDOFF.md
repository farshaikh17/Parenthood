# Parenthood handoff
The supported product is the free, offline simulator on GitHub Pages. An optional small
service in `worker/` lets two phones share a baby; the app works in full without it.
The previous multi-service design is preserved in Git history and is not a second
supported build. Simulation behavior lives in `src/simulation`; publish instructions
and smoke checks are in [DEPLOY.md](DEPLOY.md).
