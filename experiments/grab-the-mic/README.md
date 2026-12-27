# Grab the Mic

A local word-and-song party game for 2–10 players. Open the top-right menu before play to set players, seconds per word (default 10), and points to win (5 to 25 in steps of 5, default 10). Reveal a word, race to buzz, then sing a lyric from memory for the group to judge. A klaxon sounds at timeout.

The game randomly draws from 715 prompts without replacement and saves each reveal in local storage. Rematches and reloads use the remaining words. After the last prompt, the next round automatically starts a fresh cycle without repeating the previous word or resetting scores. If storage is unavailable, history lasts until the page closes or reloads.

The first buzz pauses the buzz timer and starts a separately configurable answer clock (default 10 seconds). At zero the group decides if the singer finished in time. A miss resumes the paused clock for everyone who has not tried yet.

Scoring uses the [musiXmatch bag-of-words dataset](https://github.com/tbertinmahieux/MSongsDB/tree/master/Tasks_Demos/Lyrics), via the [test split and reverse mapping](https://github.com/emcartwright/486FinalProject). For each of 27,143 unique musiXmatch IDs, count each indexed stem once, using its representative word from the reverse mapping. The game bundles only the resulting counts for selected prompts. Words at or below the lower third cutoff earn two points, the rest earn one. This estimates difficulty across the sample, including different forms of words.

Tap a player pad or use its keyboard shortcut to buzz: **A** / **L** with two players, or **1–0** with more players. The game never displays or stores lyrics.
