import levelsData from './data/levels.json' with { type: 'json' };
import layoutsData from './data/layouts.json' with { type: 'json' };

export interface Vehicle {
	readonly id: number;
	readonly x: number;
	readonly y: number;
	readonly angle: number;
	readonly color: number;
	readonly kind: VehicleKind;
}

export type VehicleKind = 'taxi' | 'car' | 'bus';
export const vehicleCapacity: Readonly<Record<VehicleKind, number>> = { taxi: 4, car: 8, bus: 12 };

export interface ParkedBus extends Vehicle {
	readonly capacity: number;
	remaining: number;
	arrived: boolean;
}

export type GameStatus = 'playing' | 'won' | 'lost';

export interface GameState {
	buses: Vehicle[];
	slots: Array<ParkedBus | null>;
	queue: number[];
	pending: number[];
	status: GameStatus;
}

export type DispatchResult =
	| { readonly type: 'reserved'; readonly vehicle: Vehicle; readonly slot: number; readonly capacity: number }
	| { readonly type: 'blocked'; readonly vehicle: Vehicle }
	| { readonly type: 'full' }
	| { readonly type: 'unavailable' };

export interface GameEvent {
	readonly type: 'park' | 'board' | 'leave';
	readonly bus: ParkedBus;
	readonly slot: number;
	readonly count: number;
}

interface LevelConfig {
	readonly layout: string;
	readonly input: string;
	readonly seed: number;
	readonly group: number;
	readonly slots?: number;
	readonly limit?: number;
}

interface RowLayout {
	readonly y: number;
	readonly x: readonly number[];
	readonly angle: number | readonly number[];
}

interface GridLayout {
	readonly cols: number;
	readonly rows: number;
	readonly pitch: number;
	readonly tilt: number;
}

interface LayoutTemplate {
	readonly fixedHeadings?: boolean;
	readonly rows?: readonly RowLayout[];
	readonly grid?: GridLayout;
}

interface DraftVehicle {
	id: number;
	x: number;
	y: number;
	angle: number;
	color?: number;
}

const levels: readonly LevelConfig[] = levelsData;
const layouts: Readonly<Record<string, LayoutTemplate>> = layoutsData;
export const levelCount = levels.length;
const radians = Math.PI / 180;

const configFor = function(level: number): LevelConfig | undefined {
	return levels[level - 1];
};

export const inputFor = function(level: number): string {
	const config = configFor(level);
	if (!config) throw new Error(`Unknown level: ${level}`);
	return config.input;
};

const axes = function(bus: Pick<Vehicle, 'angle'>): readonly [{ x: number; y: number }, { x: number; y: number }] {
	const x = Math.sin(bus.angle * radians);
	const y = -Math.cos(bus.angle * radians);
	return [{ x, y }, { x: -y, y: x }];
};

const dot = function(u: { x: number; y: number }, v: { x: number; y: number }): number {
	return u.x * v.x + u.y * v.y;
};

const radius = function(basis: ReturnType<typeof axes>, axis: { x: number; y: number }): number {
	return 44 * Math.abs(dot(basis[0], axis)) + 22 * Math.abs(dot(basis[1], axis));
};

const obstructs = function(bus: Pick<Vehicle, 'x' | 'y' | 'angle'>, other: Pick<Vehicle, 'x' | 'y' | 'angle'>): boolean {
	const a = axes(bus);
	const b = axes(other);
	const delta = { x: other.x - bus.x, y: other.y - bus.y };
	let enter = 0;
	let exit = Infinity;
	for (const axis of [...a, ...b]) {
		const speed = dot(a[0], axis);
		const along = dot(delta, axis);
		const width = radius(a, axis) + radius(b, axis);
		if (Math.abs(speed) < 1e-8) {
			if (Math.abs(along) >= width - 1e-8) return false;
			continue;
		}
		const t1 = (along - width) / speed;
		const t2 = (along + width) / speed;
		enter = Math.max(enter, Math.min(t1, t2));
		exit = Math.min(exit, Math.max(t1, t2));
		if (enter >= exit - 1e-8) return false;
	}
	return true;
};

export const blocked = function(state: GameState, id: number): boolean {
	const bus = state.buses.find(function(candidate) { return candidate.id === id; });
	return !bus || state.buses.some(function(other) { return other !== bus && obstructs(bus, other); });
};

const createLayout = function(template: LayoutTemplate, limit: number | undefined, random: () => number): DraftVehicle[] {
	const buses: DraftVehicle[] = [];
	const add = function(x: number, y: number, angle: number): void {
		buses.push({ id: buses.length + 1, x, y, angle });
	};
	if (template.rows) {
		for (const row of template.rows) {
			for (const [index, x] of row.x.entries()) {
				const angle = Array.isArray(row.angle) ? row.angle[index] : row.angle;
				if (angle === undefined) throw new Error('Incomplete vehicle headings');
				add(x, row.y, angle);
			}
		}
		return buses;
	}
	if (!template.grid) throw new Error('Layout has neither rows nor a grid');

	const { cols, rows, pitch, tilt } = template.grid;
	const c = Math.cos(tilt * radians);
	const s = Math.sin(tilt * radians);
	const cells = new Set(Array.from({ length: rows * cols }, function(_, i) { return i; }));
	while (cells.size && buses.length < (limit ?? Infinity)) {
		const optionsForCell = [...cells];
		const i = optionsForCell[Math.floor(random() * optionsForCell.length)];
		if (i === undefined) break;
		cells.delete(i);
		const neighbors = [i - cols, i + cols];
		if (i % cols) neighbors.push(i - 1);
		if (i % cols < cols - 1) neighbors.push(i + 1);
		const options = neighbors.filter(function(j) { return cells.has(j); });
		if (!options.length) continue;
		const j = options[Math.floor(random() * options.length)];
		if (j === undefined) continue;
		cells.delete(j);
		const x = (i % cols + j % cols + 1 - cols) * pitch / 2;
		const y = (Math.floor(i / cols) + Math.floor(j / cols) + 1 - rows) * pitch / 2;
		add(210 + c * x - s * y, 561 + s * x + c * y, tilt + (Math.abs(i - j) === 1 ? 90 : 0));
	}
	return buses;
};

export const create = function(level: number): GameState {
	const config = configFor(level);
	if (!config) throw new Error(`Invalid level configuration: ${level}`);
	const template = layouts[config.layout];
	if (!template || !Number.isInteger(config.group) || config.group < 1 || config.group > 4 || !Number.isInteger(config.seed)
		|| (config.slots !== undefined && (!Number.isInteger(config.slots) || config.slots < 2 || config.slots > 4))) {
		throw new Error(`Invalid level configuration: ${level}`);
	}
	const { group, limit } = config;
	let seed = config.seed;
	const random = function(): number {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 4294967296;
	};
	const buses = createLayout(template, limit, random);
	const pending = buses.slice();
	const colors: number[] = [];
	const departureOrder: DraftVehicle[] = [];
	const queue: number[] = [];
	while (pending.length) {
		const choices: Array<{ bus: DraftVehicle; angle: number }> = [];
		for (const bus of pending) {
			for (const flip of template.fixedHeadings ? [0] : [0, 180]) {
				const angle = (bus.angle + flip + 360) % 360;
				const candidate = { ...bus, angle, color: 0 };
				if (!pending.some(function(other) { return other !== bus && obstructs(candidate, other); })) {
					choices.push({ bus, angle });
				}
			}
		}
		if (!choices.length) throw new Error(`Unsolvable layout ${level}`);
		const choice = choices[Math.floor(random() * choices.length)];
		if (!choice) throw new Error(`Could not choose a bus for level ${level}`);
		const { bus, angle } = choice;
		pending.splice(pending.indexOf(bus), 1);
		bus.angle = angle;
		departureOrder.push(bus);
		const palette = [0, 1, 2, 3, 4].filter(function(color) { return !colors.slice(-3).includes(color); });
		const color = palette[Math.floor(random() * palette.length)];
		if (color === undefined) throw new Error('No available bus colors');
		bus.color = color;
		colors.push(color);
	}
	const vehicles = buses.map(function(bus): Vehicle {
		const color = bus.color;
		if (color === undefined) throw new Error('Missing vehicle color');
		const kind: VehicleKind = level <= 20 || level >= 53 ? 'bus' : level <= 35 ? 'taxi' : 'car';
		return { ...bus, color, kind };
	});
	const byId = new Map(vehicles.map(function(vehicle) { return [vehicle.id, vehicle] as const; }));
	const orderedVehicles = departureOrder.map(function(vehicle) {
		const result = byId.get(vehicle.id);
		if (!result) throw new Error('Missing generated vehicle');
		return result;
	});
	for (let i = 0; i < orderedVehicles.length; i += group) {
		const wave = orderedVehicles.slice(i, i + group);
		const reversed = wave.slice().reverse();
		for (const vehicle of [...wave, ...reversed]) {
			queue.push(...Array(vehicleCapacity[vehicle.kind] / 2).fill(vehicle.color));
		}
	}
	return { buses: vehicles, slots: Array(config.slots ?? 3).fill(null), queue, pending: [], status: 'playing' };
};

const board = function(state: GameState, events: GameEvent[]): GameEvent[] {
	while (state.queue.length) {
		const color = state.queue[0];
		if (color === undefined) break;
		const slot = state.slots.findIndex(function(bus) { return bus?.arrived && bus.color === color; });
		if (slot < 0) break;
		const bus = state.slots[slot];
		if (!bus) break;
		let count = 0;
		while (count < bus.remaining && state.queue[count] === bus.color) count++;
		bus.remaining -= count;
		state.queue.splice(0, count);
		events.push({ type: 'board', bus: { ...bus }, slot, count });
		if (!bus.remaining) {
			state.slots[slot] = null;
			events.push({ type: 'leave', bus, slot, count: 0 });
		}
	}
	state.status = !state.queue.length ? 'won' : !state.pending.length && state.slots.every(Boolean) ? 'lost' : 'playing';
	return events;
};

/** Reserve a bay synchronously. The reservation is final immediately, while arrival/boarding is deferred. */
export const dispatch = function(state: GameState, id: number, unavailableSlots: ReadonlySet<number> = new Set()): DispatchResult {
	if (state.status !== 'playing') return { type: 'unavailable' };
	const vehicle = state.buses.find(function(candidate) { return candidate.id === id; });
	if (!vehicle) return { type: 'unavailable' };
	if (blocked(state, id)) return { type: 'blocked', vehicle };
	const slot = state.slots.findIndex(function(bus, index) { return bus === null && !unavailableSlots.has(index); });
	if (slot < 0) return { type: 'full' };
	const capacity = vehicleCapacity[vehicle.kind];
	state.buses.splice(state.buses.indexOf(vehicle), 1);
	state.slots[slot] = { ...vehicle, capacity, remaining: capacity, arrived: false };
	state.pending.push(vehicle.id);
	return { type: 'reserved', vehicle, slot, capacity };
};

/** Resolve the oldest reserved vehicle after its travel animation finishes. */
export const resolveNext = function(state: GameState): GameEvent[] {
	const id = state.pending.shift();
	if (id === undefined) return [];
	const slot = state.slots.findIndex(function(bus) { return bus?.id === id; });
	const bus = state.slots[slot];
	if (!bus || slot < 0) return [];
	bus.arrived = true;
	return board(state, [{ type: 'park', bus: { ...bus }, slot, count: 0 }]);
};

export const move = function(state: GameState, id: number): GameEvent[] {
	if (state.pending.length) return [];
	const slot = state.slots.indexOf(null);
	const vehicle = state.buses.find(function(candidate) { return candidate.id === id; });
	if (state.status !== 'playing' || slot < 0 || !vehicle || blocked(state, id)) return [];
	state.buses.splice(state.buses.indexOf(vehicle), 1);
	const capacity = vehicleCapacity[vehicle.kind];
	const parked: ParkedBus = { ...vehicle, capacity, remaining: capacity, arrived: true };
	state.slots[slot] = parked;
	return board(state, [{ type: 'park', bus: { ...parked }, slot, count: 0 }]);
};

export const arrange = function(state: GameState): GameEvent[] {
	const priority: number[] = [];
	for (const bus of state.slots) {
		if (!bus || !bus.arrived) continue;
		for (let i = 0; i < bus.remaining; i++) {
			const index = state.queue.indexOf(bus.color);
			if (index < 0) break;
			const [color] = state.queue.splice(index, 1);
			if (color !== undefined) priority.push(color);
		}
	}
	state.queue.unshift(...priority);
	return board(state, []);
};

export const hintBus = function(state: GameState): Vehicle | undefined {
	if (state.status !== 'playing' || state.pending.length || !state.slots.includes(null)) return undefined;
	const legal = function(current: GameState): Vehicle[] {
		return current.buses.filter(function(bus) { return !blocked(current, bus.id); })
			.sort(function(a, b) { return current.queue.indexOf(a.color) - current.queue.indexOf(b.color); });
	};
	const search = function(current: GameState, matchOnly: boolean, seen: Set<string>): Vehicle | undefined {
		if (current.status !== 'playing' || seen.size >= 512) return undefined;
		const key = [current.buses.map(function(bus) { return bus.id; }).join(','), current.queue.length,
			...current.slots.map(function(bus) { return bus ? `${bus.color}:${bus.remaining}` : ''; })].join('/');
		if (seen.has(key)) return undefined;
		seen.add(key);
		for (const bus of legal(current)) {
			if (matchOnly && bus.color !== current.queue[0]) break;
			const next: GameState = {
				buses: current.buses.map(function(item) { return { ...item }; }),
				slots: current.slots.map(function(item) { return item ? { ...item } : null; }),
				queue: current.queue.slice(),
				pending: [],
				status: current.status,
			};
			move(next, bus.id);
			if (next.status === 'won' || search(next, matchOnly, seen)) return bus;
		}
		return undefined;
	};
	return search(state, true, new Set()) ?? search(state, false, new Set()) ?? legal(state)[0];
};
