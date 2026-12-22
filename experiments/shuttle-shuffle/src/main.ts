import { Application, Container, Graphics, Rectangle, Sprite, Text, type Ticker } from 'pixi.js';
import '@fontsource/fredoka/latin-700.css';
import { passenger, vehicle as vehicleArt } from './art';
import { inputLayout } from './inputs';
import { advance } from './progression';
import { arrange, blocked, create, dispatch, hintBus, inputFor, levelCount, resolveNext, vehicleCapacity, type GameEvent, type GameState, type ParkedBus, type Vehicle } from './rules';
import { bays, scene } from './scene';

interface AnimationJob {
	readonly ms: number;
	readonly frame: (progress: number) => void;
	readonly end: () => void;
	elapsed: number;
}

interface ParkedVisual {
	readonly node: Container;
	readonly count: Text;
	readonly status?: Text;
}

type ButtonIcon = 'pause' | 'reset' | 'undo' | 'hint' | 'arrange';
type Position = (index: number) => readonly [number, number];

const storageKey = 'playground:shuttle-shuffle:progress';
const palette: readonly [number, number, number, number, number] = [0xff3998, 0xffbf0b, 0x39d741, 0xa54cfb, 0x10c9f1];
const gameRoot = document.getElementById('game');
if (!(gameRoot instanceof HTMLElement)) throw new Error('Game mount point is missing');

const app = new Application();
await Promise.all([
	document.fonts.load('700 24px Fredoka'),
	app.init({
		width: 420,
		height: 840,
		resolution: Math.min(window.devicePixelRatio || 1, 3),
		antialias: true,
		background: 0xa9df70,
		preserveDrawingBuffer: true,
	}),
]);
gameRoot.append(app.canvas);

const resize = function(): void {
	const scale = Math.min(gameRoot.clientWidth / 420, gameRoot.clientHeight / 840);
	app.canvas.style.width = `${420 * scale}px`;
	app.canvas.style.height = `${840 * scale}px`;
};
resize();
window.addEventListener('resize', resize);

const textures = palette.map(function(color) {
	return app.renderer.generateTexture({ target: passenger(color), resolution: 3, antialias: true });
});

const rider = function(color: number): Sprite {
	const texture = textures[color];
	if (!texture) throw new Error(`Unknown passenger color: ${color}`);
	const sprite = new Sprite(texture);
	sprite.anchor.set(.5);
	return sprite;
};

const add = function<T extends Container>(parent: Container, child: T, x = 0, y = 0): T {
	parent.addChild(child);
	child.position.set(x, y);
	return child;
};

const background = add(app.stage, new Container());
const play = add(app.stage, new Container());
const hud = add(app.stage, new Container());
const overlay = add(app.stage, new Container());

let inputName: string | undefined;
let position: Position = function() { return [210, 275]; };

const clear = function(layer: Container): void {
	for (const child of layer.removeChildren()) child.destroy({ children: true });
};

const label = function(parent: Container, text: string, x: number, y: number, size = 21, outline = 0x263458): Text {
	const result = add(parent, new Text({
		text,
		style: {
			fontFamily: 'Fredoka',
			fontWeight: '700',
			fontSize: size,
			fill: 0xffffff,
			stroke: { color: outline, width: size * .16, join: 'round' },
			dropShadow: { color: outline, distance: 2, angle: Math.PI / 2, alpha: .7 },
		},
	}), x, y);
	result.anchor.set(.5);
	return result;
};

const tap = function(target: Container, width: number, height: number, action: () => void): void {
	target.eventMode = 'static';
	target.cursor = 'pointer';
	target.hitArea = new Rectangle(-width / 2, -height / 2, width, height);
	target.on('pointertap', action);
};

const button = function(
	parent: Container,
	x: number,
	y: number,
	width: number,
	height: number,
	title: string,
	action: () => void,
	icon?: ButtonIcon,
): Container {
	const control = add(parent, new Container(), x, y);
	const graphic = add(control, new Graphics());
	for (const [offset, color] of [[7, 0x92a5c4], [4, 0x1265ae], [0, 0x238ee0], [-3, 0x40b6fa]] as const) {
		graphic.roundRect(-width / 2, -height / 2 + offset, width, height, Math.min(16, height * .3)).fill(color);
	}
	graphic.roundRect(-width / 2 + 4, -height / 2, width - 8, height * .38, 12).fill({ color: 0xffffff, alpha: .13 });
	graphic.roundRect(-width / 2 + 7, -height / 2 + 1, width - 14, 3, 2).fill({ color: 0xffffff, alpha: .4 });
	if (title) label(control, title, 0, icon ? 15 : -1, icon ? 18 : 23, 0x165696);
	if (icon) {
		const symbol = add(control, new Graphics(), 0, title ? -13 : 0);
		const stroke = function(points: number[], strokeWidth = 5): void {
			symbol.poly(points, false).stroke({ width: strokeWidth, color: 0xffffff, cap: 'round', join: 'round' });
		};
		if (icon === 'pause') {
			for (const x of [-10, 3]) symbol.roundRect(x, -11, 7, 22, 2).fill(0xffffff);
		}
		if (icon === 'reset' || icon === 'undo') {
			symbol.arc(1, 1, 11, -2.5, icon === 'undo' ? .35 : 2.5).stroke({ width: 5, color: 0xffffff, cap: 'round' });
			stroke([-10, -14, -10, -5, -1, -5]);
		}
		if (icon === 'hint') {
			symbol.circle(0, -4, 12).fill(0xffdc36).stroke({ width: 2, color: 0xc77b20 });
			symbol.circle(-4, -8, 3).fill(0xfff7ae);
			stroke([-4, 9, 4, 9], 4);
			stroke([-2, 14, 2, 14], 3);
			for (const angle of [-1, 0, 1]) {
				stroke([16 * Math.sin(angle), -4 - 16 * Math.cos(angle), 20 * Math.sin(angle), -4 - 20 * Math.cos(angle)], 3);
			}
		}
		if (icon === 'arrange') {
			for (let i = 0; i < 3; i++) {
				const passengerGraphic = add(control, passenger(palette[i] ?? palette[0]), (i - 1) * 17, -14);
				passengerGraphic.scale.set(1.35);
			}
		}
	}
	tap(control, width, height + 6, action);
	return control;
};

const readProgress = function(): { level: number; streak: number; clean: boolean } {
	try {
		const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
		if (typeof value !== 'object' || value === null) return { level: 1, streak: 0, clean: true };
		if (!('level' in value) || !('streak' in value) || !('clean' in value)) return { level: 1, streak: 0, clean: true };
		const savedLevel = value.level;
		const savedStreak = value.streak;
		return {
			level: typeof savedLevel === 'number' && Number.isInteger(savedLevel) ? Math.max(1, Math.min(levelCount, savedLevel)) : 1,
			streak: typeof savedStreak === 'number' && Number.isInteger(savedStreak) ? Math.max(0, savedStreak) : 0,
			clean: value.clean === true,
		};
	} catch {
		return { level: 1, streak: 0, clean: true };
	}
};

const savedProgress = readProgress();
let level = savedProgress.level;
let streak = savedProgress.streak;
let clean = savedProgress.clean;

const save = function(): void {
	try {
		localStorage.setItem(storageKey, JSON.stringify({ level, streak, clean }));
	} catch {
		// Progress remains playable when the browser blocks local storage.
	}
};

const breakStreak = function(): void {
	if (!clean) return;
	clean = false;
	streak = 0;
	save();
};

const hasLost = function(game: GameState): boolean {
	return game.status === 'lost';
};

const destination = function(): { readonly level: number; readonly streak: number } {
	return advance(level, streak, clean, levelCount);
};

let state: GameState = create(level);
let history: Array<{ readonly state: GameState; readonly used: boolean }> = [];
let paused = false;
let job: AnimationJob | null = null;
let vehicles = new Map<number, Container>();
let riders: Sprite[] = [];
let parked: ParkedVisual[] = [];
let notice: Text | undefined;
let noticeTime = 0;
let used = false;
let openBaysLabel: Text | undefined;
const departingVisuals = new Map<number, ParkedVisual>();
const arrivalMotions = new Map<number, AnimationJob>();
const arrivedVehicles = new Set<number>();

const openBayCount = function(): number {
	return state.slots.filter(function(slot) { return slot === null; }).length;
};

const updateOpenBaysLabel = function(): void {
	if (!openBaysLabel) return;
	const count = openBayCount();
	openBaysLabel.text = `${count} ${count === 1 ? 'bay' : 'bays'} open`;
};

const reset = function(): void {
	job = null;
	arrivalMotions.clear();
	arrivedVehicles.clear();
	departingVisuals.clear();
	paused = false;
	history = [];
	used = false;
	state = create(level);
	save();
	draw();
};

const message = function(text: string): void {
	if (!notice) return;
	notice.text = text;
	noticeTime = 1750;
	notice.visible = true;
};

const park = function(busState: ParkedBus, index: number): void {
	const bay = bays[index];
	if (bay === undefined) return;
	const departing = departingVisuals.get(index);
	const keepBehindDeparting = function(child: Container): void {
		if (departing?.node.parent === play) play.setChildIndex(child, play.getChildIndex(departing.node));
	};
	const node = add(play, vehicleArt(palette[busState.color] ?? palette[0], busState.kind, false), bay, 323);
	keepBehindDeparting(node);
	node.angle = -18;
	node.scale.set(.84 * (busState.kind === 'taxi' ? .68 : busState.kind === 'car' ? .82 : 1));
	node.alpha = busState.arrived ? 1 : .38;
	const count = label(play, String(busState.remaining), bay + 9, 360, 17);
	keepBehindDeparting(count);
	const status = busState.arrived ? undefined : label(play, 'ON WAY', bay, 292, 11);
	if (status) keepBehindDeparting(status);
	parked[index] = status ? { node, count, status } : { node, count };
};

const draw = function(): void {
	if (inputName !== inputFor(level)) {
		inputName = inputFor(level);
		const layout = inputLayout(inputName);
		position = layout.position;
		clear(background);
		add(background, scene(layout));
	}
	clear(play);
	clear(hud);
	clear(overlay);
	vehicles = new Map();
	parked = [];
	riders = [];
	state.queue.slice(0, 188).forEach(function(color, index) {
		const [x, y] = position(index);
		const sprite = add(play, rider(color), x, y);
		sprite.zIndex = Math.round(y);
		riders.push(sprite);
	});
	play.sortChildren();
	for (const sprite of riders) sprite.zIndex = 0;
	state.slots.forEach(function(busState, index) { if (busState) park(busState, index); });
	for (const busState of state.buses) {
		const node = add(play, vehicleArt(palette[busState.color] ?? palette[0], busState.kind), busState.x, busState.y);
		node.angle = busState.angle;
		node.scale.set(busState.kind === 'taxi' ? .68 : busState.kind === 'car' ? .82 : 1);
		const vehicleName = busState.kind === 'taxi' ? 'TAXI' : busState.kind === 'car' ? 'CAR' : 'BUS';
		label(play, `${vehicleName} · ${vehicleCapacity[busState.kind]} seats`, busState.x, busState.y + 44, 10);
		vehicles.set(busState.id, node);
		tap(node, 50, 95, function() { choose(busState); });
	}
	button(hud, 36, 37, 48, 46, '', restart, 'reset');
	button(hud, 384, 37, 48, 46, '', function() { paused = true; modal(); }, 'pause');
	button(hud, 150, 38, 36, 38, '‹', function() { setLevel(Math.max(1, level - 1)); });
	label(hud, `Level ${level}`, 210, 36, 28);
	button(hud, 270, 38, 36, 38, '›', function() { setLevel(Math.min(levelCount, level + 1)); });
	const openBays = openBayCount();
	openBaysLabel = label(hud, `${openBays} ${openBays === 1 ? 'bay' : 'bays'} open`, 210, 80, 18);
	button(hud, 76, 784, 106, 64, 'Undo', undo, 'undo');
	const arrangeButton = button(hud, 210, 784, 116, 64, used ? 'Used' : 'Arrange', sort, 'arrange');
	arrangeButton.alpha = used ? .55 : 1;
	button(hud, 344, 784, 106, 64, 'Hint', hint, 'hint');
	notice = label(hud, '', 210, 718, 17);
	notice.visible = false;
	if (state.status !== 'playing') modal();
};

const modal = function(): void {
	clear(overlay);
	const won = state.status === 'won';
	const next = destination();
	const skipped = next.level - level - 1;
	const bonus = won && !paused && skipped > 0;
	const backgroundGraphic = add(overlay, new Graphics());
	backgroundGraphic.rect(0, 0, 420, 840).fill({ color: 0x111838, alpha: .62 });
	backgroundGraphic.roundRect(40, 270, 340, 300, 32).fill(0x415a98)
		.roundRect(40, 261, 340, 300, 32).fill(0xe9f6ff).stroke({ width: 5, color: 0xffffff });
	backgroundGraphic.eventMode = 'static';
	label(overlay, paused ? 'Paused' : won ? level === levelCount ? 'All routes clear!' : bonus ? 'Perfect run!' : 'Level clear!' : 'Bays full!', 210, 312, 34);
	label(overlay, paused ? 'Tap a clear bus to send it.' : won ? bonus ? `Skipping ${skipped} ${skipped === 1 ? 'level' : 'levels'}!` : 'Everyone is on board!' : 'No room for the next color.', 210, 363, 19);
	if (paused) label(overlay, 'Match the front of the line.', 210, 389, 19);
	button(overlay, 210, 439, 235, 48, paused ? 'Resume' : won ? level === levelCount ? 'Play again' : `Play level ${next.level}` : 'Undo', function() {
		if (paused) {
			paused = false;
			clear(overlay);
		} else if (won) {
			level = next.level;
			streak = next.streak;
			clean = true;
			reset();
		} else {
			undo();
		}
	});
	if (!won) button(overlay, 210, 510, 235, 46, 'Restart', restart);
	else {
		for (let i = 0; i < palette.length; i++) {
			const color = palette[i];
			if (color === undefined) continue;
			const person = add(overlay, passenger(color), 148 + 31 * i, 514);
			person.scale.set(1.7);
		}
	}
};

const restart = function(): void {
	breakStreak();
	reset();
};

const setLevel = function(next: number): void {
	level = next;
	streak = 0;
	clean = false;
	reset();
};

const undo = function(): void {
	const previous = history.pop();
	if (!previous) return message('No moves to undo');
	breakStreak();
	job = null;
	arrivalMotions.clear();
	arrivedVehicles.clear();
	departingVisuals.clear();
	state = previous.state;
	used = previous.used;
	draw();
};

const remember = function(): void {
	history.push({ state: structuredClone(state), used });
};

const sort = function(): void {
	if (job || arrivalMotions.size || used) return;
	if (!state.slots.some(Boolean)) return message('Park a bus first');
	breakStreak();
	remember();
	used = true;
	const events = arrange(state);
	const ordered = events.filter(function(event) { return event.type === 'board'; })
		.flatMap(function(event) { return Array.from({ length: event.count }, function() { return event.bus.color; }); })
		.concat(state.queue);
	riders.forEach(function(sprite, index) {
		sprite.destroy();
		const color = ordered[index];
		if (color !== undefined) riders[index] = add(play, rider(color), ...position(index));
	});
	animate(events);
};

const hint = function(): void {
	if (job) return;
	const next = hintBus(state);
	if (!next) return;
	breakStreak();
	const node = vehicles.get(next.id);
	if (!node) return;
	const ring = add(play, new Graphics(), node.x, node.y);
	ring.angle = node.angle;
	ring.roundRect(-25, -47, 50, 94, 10).stroke({ color: 0xffae00, width: 6 })
		.roundRect(-25, -47, 50, 94, 10).stroke({ color: 0xfffeec, width: 3 });
	run(950, function(progress) { ring.alpha = .65 + .35 * Math.cos(progress * 12); }, function() { ring.destroy(); });
};

const choose = function(busState: Vehicle): void {
	if (paused) return;
	if (state.pending.includes(busState.id)) return;
	const node = vehicles.get(busState.id);
	if (!node) return;
	if (blocked(state, busState.id)) {
		breakStreak();
		message('Another bus is in the way');
		if (!job) run(240, function(progress) { node.x = busState.x + Math.sin(6 * Math.PI * progress) * 4; }, function() { node.x = busState.x; });
		return;
	}
	if (!state.slots.some(function(slot) { return slot === null; })) {
		return message('All bays are reserved');
	}
	if (!state.pending.length) remember();
	if (notice) notice.visible = false;
	const start = { x: node.x, y: node.y };
	const result = dispatch(state, busState.id);
	if (result.type !== 'reserved') return message(result.type === 'full' ? 'All bays are reserved' : 'That bus is unavailable');
	const bay = bays[result.slot];
	if (bay === undefined) return;
	const reservation = state.slots[result.slot];
	if (reservation) park(reservation, result.slot);
	updateOpenBaysLabel();
	const reserved = parked[result.slot];
	if (reserved) {
		reserved.count.text = String(result.capacity);
		reserved.count.style.fill = 0xfff3a5;
	}
	if (node.parent) node.parent.removeChild(node);
	play.addChild(node);
	node.alpha = 1;
	vehicles.set(result.vehicle.id, node);
	beginArrival(result.vehicle.id, result.slot, start);
};

const beginArrival = function(id: number, slot: number, start: { readonly x: number; readonly y: number }): void {
	const node = vehicles.get(id);
	const bay = bays[slot];
	if (!node || bay === undefined) {
		arrivedVehicles.add(id);
		return resolveArrival();
	}
	const vehicleScale = node.scale.x;
	arrivalMotions.set(id, {
		ms: 300,
		elapsed: 0,
		frame(progress) {
			node.position.set(lerp(start.x, bay, progress ** 2), lerp(start.y, 323, progress ** 2));
			node.scale.set(vehicleScale * (1 - .16 * progress));
		},
		end() {
			node.destroy();
			vehicles.delete(id);
			const visual = parked[slot];
			if (visual) {
				visual.node.alpha = 1;
				if (visual.status) visual.status.visible = false;
			}
			arrivedVehicles.add(id);
			resolveArrival();
		},
	});
};

const resolveArrival = function(): void {
	if (job) return;
	const id = state.pending[0];
	if (id === undefined) return draw();
	if (!arrivedVehicles.has(id)) return;
	arrivedVehicles.delete(id);
	const events = resolveNext(state).filter(function(event) { return event.type !== 'park'; });
	if (hasLost(state)) breakStreak();
	animate(events);
};

const run = function(ms: number, frame: (progress: number) => void, end: () => void): void {
	job = { ms, frame, end, elapsed: 0 };
};

const lerp = function(start: number, end: number, amount: number): number {
	return start + (end - start) * amount;
};

const animate = function(events: GameEvent[]): void {
	for (const event of events) {
		if (event.type === 'leave' && !departingVisuals.has(event.slot)) {
			const visual = parked[event.slot];
			if (visual) departingVisuals.set(event.slot, visual);
		}
	}
	updateOpenBaysLabel();
	const event = events.shift();
	if (!event) return resolveArrival();
	const { type, bus: busState, slot, count } = event;
	const next = function(): void { animate(events); };
	if (type === 'park') {
		const node = vehicles.get(busState.id);
		if (!node) return next();
		const dx = Math.sin(node.rotation);
		const dy = -Math.cos(node.rotation);
		const distance = Math.min(
			dx > 0 ? (470 - busState.x) / dx : dx < 0 ? (-50 - busState.x) / dx : Infinity,
			dy > 0 ? (790 - busState.y) / dy : dy < 0 ? (349 - busState.y) / dy : Infinity,
		);
		run(290, function(progress) {
			node.position.set(busState.x + dx * distance * progress ** 2, busState.y + dy * distance * progress ** 2);
			node.scale.set(1 - progress ** 5);
		}, function() {
			node.destroy();
			park(busState, slot);
			const visual = parked[slot];
			if (!visual) return next();
			run(240, function(progress) {
				visual.node.x = lerp(470, bays[slot] ?? 470, 1 - (1 - progress) ** 2);
				visual.node.angle = lerp(-90, -18, progress);
			}, next);
		});
	} else if (type === 'board') {
		const group = riders.splice(0, count);
		const visual = parked[slot];
		if (!visual) return next();
		for (const sprite of group) play.addChild(sprite);
		run(320 + count * 24, function(progress) {
			group.forEach(function(sprite, index) {
				const amount = Math.min(1, Math.max(0, (progress - .52 * index / count) / .48));
				const [x, y] = position(index);
				sprite.position.set(lerp(x, visual.node.x, amount), lerp(y, visual.node.y, amount) - 22 * Math.sin(amount * Math.PI));
				sprite.scale.set(1 - amount ** 4);
			});
			riders.forEach(function(sprite, index) {
				const [startX, startY] = position(index + count);
				const [endX, endY] = position(index);
				sprite.position.set(lerp(startX, endX, progress), lerp(startY, endY, progress));
			});
			visual.count.text = String(busState.remaining + Math.round(count * (1 - progress)));
		}, function() {
			for (const sprite of group) sprite.destroy();
			next();
		});
	} else {
		const visual = departingVisuals.get(slot) ?? parked[slot];
		if (!visual) {
			departingVisuals.delete(slot);
			updateOpenBaysLabel();
			return next();
		}
		visual.count.visible = false;
		run(310, function(progress) {
			visual.node.x = lerp(bays[slot] ?? 0, -60, progress ** 2);
			visual.node.angle = -18 - 72 * Math.min(1, progress * 3);
		}, function() {
			visual.node.destroy();
			visual.count.destroy();
			if (visual.status) visual.status.destroy();
			departingVisuals.delete(slot);
			updateOpenBaysLabel();
			next();
		});
	}
};

const tick = function(milliseconds: number): void {
	if (paused) return;
	if (noticeTime > 0 && (noticeTime -= milliseconds) <= 0 && notice) notice.visible = false;
	for (const [id, activeMotion] of arrivalMotions) {
		const delta = Math.min(milliseconds, activeMotion.ms - activeMotion.elapsed);
		activeMotion.elapsed += delta;
		activeMotion.frame(activeMotion.elapsed / activeMotion.ms);
		if (activeMotion.elapsed >= activeMotion.ms) {
			arrivalMotions.delete(id);
			activeMotion.end();
		}
	}
	while (job && milliseconds > 0) {
		const activeJob = job;
		const delta = Math.min(milliseconds, activeJob.ms - activeJob.elapsed);
		milliseconds -= delta;
		activeJob.elapsed += delta;
		activeJob.frame(activeJob.elapsed / activeJob.ms);
		if (activeJob.elapsed >= activeJob.ms) {
			job = null;
			activeJob.end();
		}
	}
	if (!job) resolveArrival();
};

draw();
const update = function(ticker: Ticker): void { tick(ticker.deltaMS); };
app.ticker.add(update);

const onKeyDown = function(event: KeyboardEvent): void {
	if (event.key === 'f') {
		if (document.fullscreenElement) void document.exitFullscreen();
		else void document.documentElement.requestFullscreen?.();
	}
	if (event.key === 'Escape' && paused) {
		paused = false;
		clear(overlay);
	}
};
window.addEventListener('keydown', onKeyDown);

const dispose = function(event: PageTransitionEvent): void {
	if (event.persisted) return;
	window.removeEventListener('resize', resize);
	window.removeEventListener('keydown', onKeyDown);
	window.removeEventListener('pagehide', dispose);
	app.ticker.remove(update);
	app.destroy(true);
};
window.addEventListener('pagehide', dispose);
