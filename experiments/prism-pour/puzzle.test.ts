import { expect, test } from 'bun:test';
import { pour, solved } from './src/puzzle';
import { difficulty, generate, levelJump } from './src/generator';

test('fast clears jump levels according to time across the entire puzzle', () => {
	expect(levelJump(0, 10000)).toBe(3);
	expect(levelJump(0, 10001)).toBe(2);
	expect(levelJump(0, 20000)).toBe(2);
	expect(levelJump(0, 20001)).toBe(1);
	// Level 12 requires 16 pours split across two boards.
	expect(levelJump(11, 32000)).toBe(3);
	expect(levelJump(11, 48000)).toBe(2);
	expect(levelJump(11, 65000)).toBe(1);
});

test('only matching layers transfer, up to capacity', () => {
	expect(pour(['ryyy', 'yy'], 0, 1)).toEqual(['ry', 'yyyy']);
	expect(pour(['ryyy', ''], 0, 1)).toEqual(['r', 'yyy']);
	expect(pour(['ryyy', 'b'], 0, 1)).toBeNull();
	expect(pour(['ryyy', 'yyyy'], 0, 1)).toBeNull();
});

test('generated levels require exactly one additional pour each', () => {
	for (let level = 0; level < 60; level++) {
		const { stages } = difficulty(level, 0);
		let total = 0;
		for (let stage = 0; stage < stages; stage++) {
			const { board, solution } = generate(level, stage);
			expect(board.filter(tube => !tube)).toHaveLength(2);
			const runs = board.join('/').replace(/(.)\1+/g, '$1').replaceAll('/', '').length;
			expect(solution.length).toBe(runs - (board.length - 2) + 1);
			let state = board;
			for (const [from, to] of solution) {
				const next = pour(state, from, to);
				if (!next) throw new Error('Invalid solution');
				state = next;
			}
			expect(solved(state)).toBe(true);
			total += solution.length;
		}
		expect(total).toBe(level + 5);
	}
});
