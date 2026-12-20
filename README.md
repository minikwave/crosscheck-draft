# Crosscheck

A coach can have two candidates for each of five roles and still lose every lineup to one opposing pick. Crosscheck shows which roles compete for the same names and lets a coach rehearse another plan before the next game.

[Open the full app](https://minikwave.github.io/crosscheck-draft/) · [Game 3 walkthrough](walkthrough/index.html) · [Method and development notes](METHOD.md)

## Try two draft decisions

**Game 3, tied 1–1.** Choose **Start sample series**. Twenty previous picks are unavailable. Top and Jungle both need Unit 23. Choose **Add Unit 31 to Jungle** to restore a lineup. The previous game's ban on Unit 31 has expired. Try **Team B picks Unit 31** and **Undo opponent pick**. Undo restores the draft and preserves the extra Jungle candidate.

**Game 5, tied 2–2.** Choose **Game 5 practice**. After 40 prior picks, the sample pools allow 16 assignments. Select Unit 42 or 43. Either choice leaves Top and Jungle competing for one name. Choose **Add Unit 50 to Jungle**. Now 32 assignments are possible before the opposing pick, and the team can absorb any one of the nine illustrated losses. Choose **Try this in the full planner** to inspect the picks, score and remaining roles.

## Use your own pools

1. Open **Open full planner**. Enter five picks per team and any bans. Record the winner to move on. Both teams lose access to earlier picks for the rest of this best-of-five. Bans expire after one game.
2. Open **Check role reserves**. Enter one candidate per line for each role. **Before the draft** removes prior picks. **After entered picks** also removes the current picks of both teams, projecting what would remain for a future draft. Neither view filters current bans. The draft board checks those separately.
3. Select **Export series** before closing the tab. **Import** accepts a local JSON series such as [this tied sample](fixtures/series-1-1.json). A series stores picks, bans and results. Role notes stay in the current tab and disappear on reload. Undo covers game records only.

## Run locally

Download the repository and open `index.html` in a modern desktop browser. The app runs offline with no accounts, keys, package installation or build step. To rebuild the self-contained page and exercise data with Python 3.9+ and run the checks with Node.js 24, run these commands in the repository root.

```sh
python src/build.py
node tests/rules.cjs
node tests/steps.cjs
```

The source for the Game 3 guide and full planner lives in `walkthrough/index.html`. The builder combines it with `src/lab.html` and generates `fixtures/game-five.json`. For static hosting, serve the repository root.

## Scope

The examples use fictional units and manual entries. The app has no game client integration, live advice, win prediction, official roster, GRID feed or player tracking. It checks distinct names and shared series locks. The coach decides the strategy, enforces pick order and verifies event-specific rules.

[MIT license](LICENSE) · Copyright © 2026 Blockwave Labs
