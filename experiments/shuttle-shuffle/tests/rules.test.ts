import { expect, test } from 'bun:test';
import { inputLayout } from '../src/inputs';
import { arrange, blocked, create, dispatch, hintBus, inputFor, levelCount, move, resolveNext, vehicleCapacity, type GameState } from '../src/rules';

const solve = function(state: GameState, seen = new Set<string>()): boolean {
	if (state.status !== 'playing') return state.status === 'won';
	const key = `${state.buses.map(function(bus) { return bus.id; }).join(',')}/${state.queue.length}`;
	if (seen.has(key)) return false;
	seen.add(key);
	for (const bus of state.buses) {
		if (bus.color !== state.queue[0] || blocked(state, bus.id)) continue;
		const next = structuredClone(state);
		const events = move(next, bus.id);
		const firstEvent = events[0];
		if (!firstEvent || firstEvent.type !== 'park' || firstEvent.bus.remaining !== vehicleCapacity[firstEvent.bus.kind]) return false;
		const remaining = next.buses.reduce(function(total, item) { return total + vehicleCapacity[item.kind]; }, 0) + next.slots.reduce(function(total, parkedBus) {
			return total + (parkedBus?.remaining ?? 0);
		}, 0);
		if (next.queue.length !== remaining) return false;
		if (solve(next, seen)) return true;
	}
	return false;
};

const solveDeferred = function(state: GameState, seen = new Set<string>()): boolean {
	if (state.status !== 'playing') return state.status === 'won';
	const key = [state.buses.map(function(bus) { return bus.id; }).join(','), state.queue.join(','),
		...state.slots.map(function(bus) { return bus ? `${bus.id}:${bus.remaining}:${Number(bus.arrived)}` : ''; })].join('/');
	if (seen.has(key)) return false;
	seen.add(key);
	for (const bus of state.buses) {
		if (bus.color !== state.queue[0] || blocked(state, bus.id)) continue;
		const next = structuredClone(state);
		const result = dispatch(next, bus.id);
		if (result.type !== 'reserved') return false;
		const events = resolveNext(next);
		const park = events.find(function(event) { return event.type === 'park'; });
		if (!park || park.bus.remaining !== vehicleCapacity[bus.kind]) return false;
		const remaining = next.buses.reduce(function(total, item) { return total + vehicleCapacity[item.kind]; }, 0)
			+ next.slots.reduce(function(total, item) { return total + (item?.remaining ?? 0); }, 0);
		if (next.queue.length !== remaining) return false;
		if (solveDeferred(next, seen)) return true;
	}
	return false;
};

test('Level data maps each puzzle to a passenger route with usable rider positions', function() {
	expect(levelCount).toBeGreaterThan(0);
	for (let level = 1; level <= levelCount; level++) {
		const route = inputFor(level);
		const layout = inputLayout(route);
		for (const index of create(level).queue.keys()) {
			const [x, y] = layout.position(index);
			expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
		}
	}
});

for (let level = 1; level <= levelCount; level++) {
	test(`Level ${level} fits the lot and has a winning path`, function() {
		const state = create(level);
		expect(state).toEqual(create(level));
		expect(state.buses.length).toBeGreaterThanOrEqual(11);
		expect(state.buses.length).toBeLessThanOrEqual(18);
		for (const bus of state.buses) {
			const angle = bus.angle * Math.PI / 180;
			const cosine = Math.abs(Math.cos(angle));
			const sine = Math.abs(Math.sin(angle));
			expect(Math.abs(bus.x - 210) + 22 * cosine + 44 * sine).toBeLessThanOrEqual(190);
			expect(Math.abs(bus.y - 561) + 44 * cosine + 22 * sine).toBeLessThanOrEqual(156);
		}
		expect(solve(state)).toBe(true);
	});
}

test('A blocked or nonexistent bus cannot be dispatched', function() {
	const state = create(1);
	expect(move(state, 1)).toEqual([]);
	expect(move(state, -1)).toEqual([]);
	expect(state).toEqual(create(1));
	expect(move(state, 3).map(function(event) { return event.type; })).toEqual(['park', 'board', 'leave']);
	expect(blocked(state, 2)).toBe(false);
});

test('Synchronous move cannot leapfrog an outstanding reservation', function() {
	const state = create(21);
	const first = state.buses.find(function(bus) { return !blocked(state, bus.id); });
	expect(first).toBeDefined();
	if (!first) return;
	expect(dispatch(state, first.id).type).toBe('reserved');
	const pending = state.pending.slice();
	const next = state.buses.find(function(bus) { return !blocked(state, bus.id); });
	if (next) expect(move(state, next.id)).toEqual([]);
	expect(state.pending).toEqual(pending);
	expect(hintBus(state)).toBeUndefined();
});

test('Filling the curb loses, then arrange releases all parked vehicles', function() {
	const state: GameState = {
		buses: [0, 1, 2, 3, 4].map(function(id) { return { id, color: id, x: id * 60, y: 0, angle: 0, kind: 'bus' as const }; }),
		slots: Array(4).fill(null),
		pending: [],
		status: 'playing',
		queue: [4, 3, 2, 1, 0].flatMap(function(color) { return Array(12).fill(color); }),
	};
	for (let id = 0; id < 4; id++) expect(move(state, id).length).toBe(1);
	expect(state.status).toBe('lost');
	expect(move(state, 4)).toEqual([]);
	expect(arrange(state).length).toBe(8);
	expect(state.status).toBe('playing');
	expect(state.slots.every(function(bus) { return !bus; })).toBe(true);
	move(state, 4);
	expect(state.status).toBe('won');
});

test('Following hints wins every level without boosters or undo', function() {
	for (let level = 1; level <= levelCount; level++) {
		const state = create(level);
		while (state.status === 'playing') {
			const before = structuredClone(state);
			const bus = hintBus(state);
			expect(state).toEqual(before);
			if (!bus) break;
			expect(move(state, bus.id).length).toBeGreaterThan(0);
		}
		expect(state.status).toBe('won');
		expect(hintBus(state)).toBeUndefined();
	}
});

test('Seventy levels use three bays through level 30, then two', function() {
	expect(levelCount).toBe(70);
	for (let level = 1; level <= 30; level++) expect(create(level).slots).toHaveLength(3);
	for (let level = 31; level <= 70; level++) expect(create(level).slots).toHaveLength(2);
});

test('Dispatch reserves slots immediately, rejects duplicate/full taps, and resolves arrivals in tap order', function() {
	const available = [0, 1, 2, 3, 4].map(function(id) { return { id, color: id, x: id * 140, y: 0, angle: 0, kind: 'taxi' as const }; });
	const state: GameState = {
		buses: available.slice(), slots: [null, null, null],
		queue: [0, 1, 2, 3].flatMap(function(color) { return Array(4).fill(color); }), pending: [], status: 'playing',
	};
	const results = available.slice(0, 3).map(function(bus) { return dispatch(state, bus.id); });
	expect(results.map(function(result) { return result.type; })).toEqual(['reserved', 'reserved', 'reserved']);
	expect(state.pending).toEqual(available.slice(0, 3).map(function(bus) { return bus.id; }));
	expect(state.slots.every(Boolean)).toBe(true);
	expect(dispatch(state, available[0]?.id ?? -1).type).toBe('unavailable');
	const first = resolveNext(state);
	expect(first.map(function(event) { return event.type; })).toEqual(['park', 'board', 'leave']);
	expect(first[0]?.bus.id).toBe(available[0]?.id);
	expect(first[1]?.count).toBe(4);
	expect(state.slots[0]).toBeNull();
	expect(dispatch(state, available[3]?.id ?? -1).type).toBe('reserved');
	expect(dispatch(state, available[4]?.id ?? -1).type).toBe('full');
	const second = resolveNext(state);
	const third = resolveNext(state);
	const fourth = resolveNext(state);
	expect([second[0]?.bus.id, third[0]?.bus.id, fourth[0]?.bus.id]).toEqual([1, 2, 3]);
	expect([second[1]?.count, third[1]?.count, fourth[1]?.count]).toEqual([4, 4, 4]);
	expect(state.pending).toEqual([]);
	expect(state.queue).toEqual([]);
	expect(state.slots.every(function(bus) { return bus === null; })).toBe(true);
	expect(state.status).toBe('won');
});

test('Dispatch skips bays whose departure animation is still running', function() {
	const state: GameState = {
		buses: [{ id: 1, color: 1, x: 0, y: 0, angle: 0, kind: 'taxi' }],
		slots: [null, null], queue: [1, 1, 1, 1], pending: [], status: 'playing',
	};
	const result = dispatch(state, 1, new Set([0]));
	expect(result).toMatchObject({ type: 'reserved', slot: 1 });
	expect(state.slots[0]).toBeNull();
	expect(state.slots[1]?.id).toBe(1);
});

test('Dispatch reports full when every empty bay is visually departing', function() {
	const state: GameState = {
		buses: [{ id: 1, color: 1, x: 0, y: 0, angle: 0, kind: 'taxi' }],
		slots: [null], queue: [1, 1, 1, 1], pending: [], status: 'playing',
	};
	expect(dispatch(state, 1, new Set([0]))).toEqual({ type: 'full' });
	expect(state.buses).toHaveLength(1);
	expect(state.pending).toEqual([]);
});

test('Hint is unavailable when all bays are reserved or full', function() {
	const pendingState: GameState = {
		buses: [{ id: 1, color: 1, x: 0, y: 0, angle: 0, kind: 'bus' }], slots: [null], queue: [1], pending: [], status: 'playing',
	};
	expect(dispatch(pendingState, 1).type).toBe('reserved');
	expect(hintBus(pendingState)).toBeUndefined();
	const fullState: GameState = {
		buses: [{ id: 2, color: 2, x: 0, y: 0, angle: 0, kind: 'bus' }],
		slots: [{ id: 3, color: 3, x: 200, y: 0, angle: 0, kind: 'bus', capacity: 12, remaining: 12, arrived: true }],
		queue: [2], pending: [], status: 'playing',
	};
	expect(hintBus(fullState)).toBeUndefined();
});

test('A full set of wrong-color arrivals ends in loss after FIFO resolution', function() {
	const state: GameState = {
		buses: [0, 1, 2].map(function(id) { return { id, color: id + 1, x: id * 140, y: 0, angle: 0, kind: 'taxi' as const }; }),
		slots: [null, null, null], queue: Array(4).fill(9), pending: [], status: 'playing',
	};
	for (let id = 0; id < 3; id++) expect(dispatch(state, id).type).toBe('reserved');
	for (let id = 0; id < 3; id++) expect(resolveNext(state).map(function(event) { return event.type; })).toEqual(['park']);
	expect(state.pending).toEqual([]);
	expect(state.status).toBe('lost');
});

test('Mixed fleet capacities match each vehicle and levels 21–70 solve through deferred dispatch', function() {
	const kinds = new Set<string>();
	for (let level = 21; level <= 70; level++) {
		const state = create(level);
		for (const bus of state.buses) kinds.add(bus.kind);
		expect(state.queue.length).toBe(state.buses.reduce(function(total, bus) { return total + vehicleCapacity[bus.kind]; }, 0));
		expect(solveDeferred(state)).toBe(true);
	}
	expect(kinds).toEqual(new Set(['taxi', 'car', 'bus']));
});
