# Shuttle Shuffle

A portrait bus puzzle for touch and mouse. Tap a bus with a clear path to send it to one of four bays. It boards matching passengers from the front of the line; clear the queue before all bays fill.

Undo restores a move. Arrange brings passengers for parked buses forward once per level. Hint highlights a suggested move. Clean wins skip ahead by a growing amount, and progress is saved per browser on this device.

Run the Playground with `bun run dev` and open `/experiments/shuttle-shuffle/`. The launcher bundles and caches this experiment with the rest of the site, so it works offline after the launcher has saved an offline copy.

The game uses PixiJS for rendering. Rules and adaptive progression live in separate modules, while `src/data/` contains the 20 level definitions plus reusable vehicle and passenger layouts.
