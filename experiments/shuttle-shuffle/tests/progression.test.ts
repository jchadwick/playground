import { expect, test } from 'bun:test';
import { advance } from '../src/progression';

test('Clean wins advance by three, four, then five levels while the streak keeps growing', function() {
	let current = { level: 1, streak: 0 };
	const expected: readonly (readonly [number, number])[] = [[4, 1], [8, 2], [13, 3], [18, 4]];
	for (const [level, streak] of expected) {
		current = advance(current.level, current.streak, true, 20);
		expect(current).toEqual({ level, streak });
	}
});

test('A non-clean win advances one level and restarts the streak bonus', function() {
	const reset = advance(8, 2, false, 70);
	expect(reset).toEqual({ level: 9, streak: 0 });
	expect(advance(reset.level, reset.streak, true, 70)).toEqual({ level: 12, streak: 1 });
});

test('A jump stops at the final level and winning it resets progression', function() {
	expect(advance(67, 3, true, 70)).toEqual({ level: 70, streak: 4 });
	for (const clean of [true, false]) {
		expect(advance(70, 4, clean, 70)).toEqual({ level: 1, streak: 0 });
		expect(advance(1, 0, clean, 1)).toEqual({ level: 1, streak: 0 });
	}
});
