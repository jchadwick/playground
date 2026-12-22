# Shuttle Shuffle

A portrait vehicle puzzle for touch and mouse. Tap a vehicle with a clear path to reserve the next bay. A level has two, three, or four bays; vehicles board matching passengers from the front of the line, and queued arrivals resolve in tap order. Clear the queue before all bays fill.

Undo restores a move. Arrange brings passengers for parked buses forward once per level. Hint highlights a suggested move. Clean wins skip ahead by a growing amount, and progress is saved per browser on this device.

Run the Playground with `bun run dev` and open `/experiments/shuttle-shuffle/`. The launcher bundles and caches this experiment with the rest of the site, so it works offline after the launcher has saved an offline copy.

The game uses PixiJS for rendering. Rules and adaptive progression live in separate modules, while `src/data/` contains 70 level definitions plus reusable vehicle and passenger layouts. Gameplay exposes immediate bay reservations with ordered deferred arrivals; taxis, cars, and buses hold 4, 8, and 12 passengers respectively.
