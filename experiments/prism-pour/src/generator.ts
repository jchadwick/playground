import { complete } from './puzzle';

export const bottleCapacity = (level: number) => 4 + Math.floor(level / 5);
export const colorCount = (level: number) => Math.min(8, 4 + Math.floor(level / 4));
export const hiddenLayers = (level: number) => Math.min(bottleCapacity(level) - 2, Math.floor(level / 8));
export const tubeCapacities = (level: number) => {
	const base = bottleCapacity(level);
	const size = colorCount(level);
	const spread = level < 12 ? 0 : level < 20 ? 1 : Math.min(3, 1 + Math.floor((level - 20) / 15));
	const regular = Array.from({ length: size }, (_, index) =>
		Math.max(3, base + ((index * 5 + level) % (spread * 2 + 1)) - spread));
	return [...regular, level < 12 ? base : base + spread + 3];
};

// Compare active play time against the optimal pour count across all boards.
export const levelJump = (level: number, elapsedMs: number) => {
	const perPour = elapsedMs / Math.min(level + 5, 26);
	return perPour <= 2000 ? 3 : perPour <= 4000 ? 2 : 1;
};

export const generate = (level: number) => {
	const capacity = bottleCapacity(level);
	const size = colorCount(level);
	const capacities = tubeCapacities(level);
	const moves = Math.min(level + 5, 26);
	let seed = Math.imul(level + 1, 2654435761);
	const shuffle = <T>(items: T[]) => {
		for (let i = items.length - 1; i > 0; i--) {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
			const j = Math.floor((i + 1) * seed / 4294967296);
			const a = items[i];
			const b = items[j];
			if (a !== undefined && b !== undefined) {
				items[i] = b;
				items[j] = a;
			}
		}
		return items;
	};
	const palette = shuffle([...'rbygpoct']).slice(0, size);
	const solution: [number, number][] = [];
	const seen = new Set<string>();
	// Reverse each merge by splitting a uniform run onto a different color.
	// The last reverse move empties one tube. Going forward, the first pour
	// needs an empty tube, then each pour removes exactly one color run.
	const largeTube = size;
	const build = (board: string[], left: number): string[] | null => {
		if (!left) return board.some((tube, index) => complete(tube, capacities[index] ?? capacity)) ? null : board;
		const key = board.join('/');
		if (seen.size >= 5000 || seen.has(key)) return null;
		seen.add(key);
		const choices: [number, number, number][] = [];
		board.forEach((source, from) => {
			const color = source.at(-1);
			if (!color) return;
			board.forEach((target, to) => {
				if (target.endsWith(color)) return;
				for (let n = 1; n <= (capacities[to] ?? capacity) - target.length; n++) {
					if (!source.endsWith(color.repeat(n))) break;
					if (left === 1 ? source.length === n : source.at(-n - 1) === color) {
						choices.push([from, to, n]);
					}
				}
			});
		});
		for (const [from, to, count] of shuffle(choices)) {
			const next = board.slice();
			const source = board[from] ?? '';
			next[to] += source.slice(-count);
			next[from] = source.slice(0, -count);
			const result = build(next, left - 1);
			if (result) {
				solution.push([to, from]);
				return result;
			}
		}
		return null;
	};
	// Restart a deep dead end with a different ordering.
	for (let attempt = 0; attempt < 32; attempt++) {
		seen.clear();
		seed = (Math.imul(level + 1 + attempt * 13, 2654435761) >>> 0);
		shuffle(palette);
		const start = [...palette.map((color, index) => color.repeat(capacities[index] ?? capacity)), ''];
		const board = build(start, moves);
		if (board) {
			const empty = board.findIndex(tube => !tube);
			const finalCapacities = capacities.slice();
			if (empty >= 0) finalCapacities[empty] = capacities[largeTube] ?? capacity;
			return { board, solution, capacities: finalCapacities };
		}
	}
	throw new Error('No puzzle for ' + moves + ' pours');
};
