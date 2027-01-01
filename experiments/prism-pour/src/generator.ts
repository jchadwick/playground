import { complete } from './puzzle';

// Compare active play time against the optimal pour count across all boards.
export const levelJump = (level: number, elapsedMs: number) => {
	const perPour = elapsedMs / (level + 5);
	return perPour <= 2000 ? 3 : perPour <= 4000 ? 2 : 1;
};

// Spread the move budget over phone-sized boards as levels grow.
export const difficulty = (level: number, stage: number) => {
	const total = level + 5;
	const stages = Math.ceil(total / 15);
	return { stages, moves: Math.floor(total / stages) + Number(stage < total % stages) };
};

export const generate = (level: number, stage: number) => {
	const { moves } = difficulty(level, stage);
	const size = Math.min(6, Math.max(4, Math.ceil((moves + 2) / 3)));
	const seedFor = (index: number, part: number) => Math.imul(index + 1, 2654435761) ^ Math.imul(part + 1, 1597334677);
	let seed = seedFor(level, stage);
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
	const palette = shuffle([...'rbygpo']).slice(0, size);
	const solution: [number, number][] = [];
	const seen = new Set<string>();
	// Reverse each merge by splitting a uniform run onto a different color.
	// The last reverse move empties one tube. Going forward, the first pour
	// needs an empty tube, then each pour removes exactly one color run.
	const build = (board: string[], left: number): string[] | null => {
		if (!left) return board.some(complete) ? null : board;
		const key = board.join('/');
		if (seen.size >= 100 || seen.has(key)) return null;
		seen.add(key);
		const choices: [number, number, number][] = [];
		board.forEach((source, from) => {
			const color = source.at(-1);
			if (!color) return;
			board.forEach((target, to) => {
				if (target.endsWith(color)) return;
				for (let n = 1; n <= 4 - target.length; n++) {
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
	for (let attempt = 0; attempt < 120; attempt++) {
		seen.clear();
		// A known successful ordering for this size bounds work on unlucky seeds.
		if (attempt === 20) {
			seed = seedFor(moves - 5, 0);
			shuffle([...'rbygpo']);
		}
		const board = build([...palette.map(c => c.repeat(4)), ''], moves);
		if (board) return { board: [...board, ''], solution };
	}
	throw new Error('No puzzle for ' + moves + ' pours');
};
