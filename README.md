# Tiertop

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

A cake tier slides back and forth above the cake stand in a cosy bakery. Tap to drop it. Whatever hangs over the edge is sliced off and tumbles away, so the next tier is smaller. Land it right on top for a perfect drop and a shower of sprinkles. String three perfects together and your tiers start to grow back. In **Flavor Tower** you also choose which flavor goes on next: three of a kind in a row make a treat. Endless Tower goes as high as you can stack. Six Orders are set cakes to bake, each with its own twist.

**Play:** https://tiertop.vercel.app · also in the [Foundry Arcade](https://foundry-arcade.vercel.app)

![Tiertop: a finished ten-tier birthday cake with candles](docs/screenshot.png)

## How to play

- Tap anywhere, click, or press Space (or Enter, ↓, S) to drop the sliding tier. P or Esc pauses. Enter continues on the end screen.
- A drop within a few pixels of the tier below is **perfect**: no slicing, plus sprinkles. From the third perfect in a row, each perfect also widens the tier a little (up to the starting width).
- Miss the cake completely and it's over.
- **Flavor Tower**: Swap (the button, X, W, ↑ or Shift) trades the sliding tier for the one on your spare plate, and you can see what comes next. Three strawberry in a row make the cake wider, three chocolate save your next bad drop from being sliced, and three lime slow the slide for six tiers. Its best is saved apart from Endless.
- **Endless Tower**: the slide speeds up as the tower grows. Your tallest tower is saved.
- **Orders**: Birthday Cake, Wedding Tower, Jelly Wobble (tiers speed up and slow down as they slide), Teeny Tiers (narrow start), Speedy Bake and Grand Gâteau. Stars for finishing, 30% perfect drops and 60% perfect drops. Each order unlocks when you finish the one before.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5461
npm test
npm run build      # base "/"
BASE_PATH=/play/tiertop/ npm run build   # or: npx vite build --base=/play/tiertop/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`. When previewing a base-path build, pass the same `BASE_PATH` to `vite preview`.

## How it works

Vite and TypeScript, drawn on a 2D canvas, with no runtime dependencies. `src/engine.ts` holds the stacking rules apart from drawing: the slide, the overlap and trim, perfect drops and regrowth, speed ramps, wobble, and stars. `src/render.ts` paints the bakery wall with parallax shelves and lamps, the cake stand, frosted tiers with drips and sprinkles, the sliced pieces tumbling off, and candles on a finished order. The camera pulls back to show the whole cake when it fits. All music and sound effects are synthesised in code with Web Audio (`src/audio.ts`): an original music-box waltz, and perfect-drop chimes that climb a scale with your combo. `build/pwa-plugin.ts` writes a service worker that precaches the build relative to its own scope.

## Verification

- `npm test` (26 tests): Flavor Tower's swaps and treats, and that choosing flavors matters (simulated players with steady, average and shaky aim stack 71, 41 and 24 tiers when they match flavors, against 51, 31 and 19 when they never swap); perfect drops keep the width, off-centre drops trim by the right amount, a miss ends the order, three perfects in a row grow the tier, the slide stays in range and alternates sides, and the perfect window. Every order can be finished with three stars by a steady hand, and still reaches at least 8 tiers with sloppy 12 px drops. Wobble changes the speed, and Endless speeds up but stays under its cap.
- Headless Chromium (Playwright): how-to, menu, the Orders list, Birthday Cake finished through real Space presses with stars, the end screen (Space can't press a button by accident, Enter starts the next order), Endless with trims and a miss, saved records after reload, pause, and tap-to-drop in 390×844 and 844×390 touch layouts. No console errors.
- A separate AI agent play-tested the live site in a browser. Its fixes: a quick second tap could drop the next tier by accident (the guard is now 260 ms), the slide now travels fully clear of the cake on both sides so a miss is possible from the start, clearer end-screen wording, a visible combo icon, pops that no longer cover the sliding tier, and gentler top speeds on the last two orders.
- Not tested: real phones and how the music sounds on phone speakers.

## Known limitations

- Scores and stars are stored per device (localStorage). There's no online leaderboard.

## Story

Part of Foundry's Arcade Classics set: quick, original takes on well-known genres for the Foundry Arcade, a hub of browser games aimed at roughly 11 to 13 year olds. Stacking sliding blocks on a timer is a familiar idea. Tiertop's own pieces are the bakery, Flavor Tower's treats, sprinkles and regrowth, the six orders and the candles.

## AI assistance and Zach's role

Claude Code (Anthropic) wrote the code, art, synthesised audio and tests. Zach Shirley chose to build a quick set of original genre games for his arcade, set the rules for originality and publication, and owns the project.

## Attribution

- No third-party assets. Fonts come from the visitor's own system.

## License

All rights reserved; source is public to read.
