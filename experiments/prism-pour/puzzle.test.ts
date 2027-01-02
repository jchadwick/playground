import { expect, test } from 'bun:test';
import { pour, solved } from './src/puzzle';
import { bottleCapacity, colorCount, generate, hiddenLayers, levelJump, tubeCapacities } from './src/generator';
import { initialHiddenCount, layerIsHidden, revealExposedLayer, tubeIsVisiblySorted } from './src/glass';

test('fast clears jump levels according to time across the full puzzle', () => {
	expect(levelJump(0, 10000)).toBe(3);
	expect(levelJump(0, 10001)).toBe(2);
	expect(levelJump(0, 20001)).toBe(1);
});

test('pouring respects the current bottle height', () => {
	expect(pour(['ryyyy', 'yyyy'], 0, 1, 5)).toEqual(['ryyy', 'yyyyy']);
	expect(pour(['ryyyy', 'yyyyy'], 0, 1, 5)).toBeNull();
	expect(pour(['ryyyy', 'b'], 0, 1, 5)).toBeNull();
});

test('a hidden layer is revealed when the layers above it are removed', () => {
	expect(initialHiddenCount(6, 2)).toBe(2);
	expect(initialHiddenCount(1, 2)).toBe(0);
	expect(initialHiddenCount(0, 2)).toBe(0);
	expect(layerIsHidden(0, 2)).toBe(true);
	expect(layerIsHidden(1, 1)).toBe(false);
	expect(revealExposedLayer(2, 2)).toBe(1);
	expect(revealExposedLayer(1, 1)).toBe(0);
	expect(revealExposedLayer(2, 4)).toBe(2);
});

test('liquid poured into an empty tube stays visible and cannot hide', () => {
	const hiddenCount = initialHiddenCount(0, 2);
	expect(hiddenCount).toBe(0);
	expect(layerIsHidden(0, hiddenCount)).toBe(false);
	expect(initialHiddenCount(1, hiddenCount)).toBe(0);
});

test('a tube checkmark never gives away an unrevealed color', () => {
	expect(tubeIsVisiblySorted('rrrrrr', 2)).toBe(false);
	expect(tubeIsVisiblySorted('rrrrrr', 0)).toBe(true);
});

test('generated levels keep one board while adding colors, height, and hidden layers', () => {
	for (const level of [0, 7, 11, 15, 21, 22, 25, 30]) {
		const capacity = bottleCapacity(level);
		const generated = generate(level);
		const capacities = tubeCapacities(level);
		expect(generated.board).toHaveLength(colorCount(level) + 1);
		expect(generated.board.filter(tube => !tube)).toHaveLength(1);
		expect(generated.board.every((tube, index) => tube.length <= (capacities[index] ?? capacity))).toBe(true);
		const empty = generated.board.findIndex(tube => !tube);
		expect(generated.capacities[empty]).toBe(Math.max(...generated.capacities));
		let state = generated.board;
		for (const [from, to] of generated.solution) {
			const next = pour(state, from, to, generated.capacities);
			if (!next) throw new Error('Generator produced an invalid solution');
			state = next;
		}
		expect(solved(state)).toBe(true);
	}
	expect(bottleCapacity(22)).toBe(8);
	expect(colorCount(22)).toBe(8);
	expect(hiddenLayers(22)).toBe(2);
	expect(tubeCapacities(22)).toHaveLength(9);
	expect(Math.max(...tubeCapacities(22))).toBeGreaterThan(Math.max(...tubeCapacities(22).slice(0, -1)));
});
