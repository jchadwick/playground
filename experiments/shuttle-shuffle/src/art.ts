import { Graphics } from 'pixi.js';
import type { VehicleKind } from './rules';

const buses = new Map<number, Graphics>();
const riders = new Map<number, Graphics>();

const mix = function(a: number, b: number, t: number): number {
	const channel = function(shift: number): number {
		return Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
	};
	return (channel(16) << 16) | (channel(8) << 8) | channel(0);
};

export const bus = function(color: number, arrow = true): Graphics {
	const key = color * 2 + Number(arrow);
	let graphic = buses.get(key);
	if (!graphic) {
		graphic = drawBus(color, arrow);
		buses.set(key, graphic);
	}
	return graphic.clone(false);
};

export const vehicle = function(color: number, kind: VehicleKind, arrow = true): Graphics {
	if (kind === 'bus') return bus(color, arrow);
	const g = new Graphics();
	const dark = mix(color, 0x1d103a, .56);
	const glass = 0x8ed2e8;
	g.ellipse(2, 8, 20, 38).fill({ color: 0x252043, alpha: .24 });
	for (const x of [-18, 14]) {
		for (const y of [-24, 16]) g.roundRect(x, y, 5, 12, 2).fill(0x25243b);
	}
	g.roundRect(-16, -35, 32, 70, 11).fill(dark);
	g.roundRect(-14.5, -33, 29, 66, 10).fill(color);
	g.roundRect(-11, -26, 22, 18, 7).fill(0x28445e);
	g.roundRect(-9.5, -24, 19, 14, 5).fill(glass);
	g.roundRect(-11, 10, 22, 14, 5).fill(0x28445e);
	g.roundRect(-9.5, 11.5, 19, 11).fill(glass);
	g.roundRect(-13, -3, 26, 3, 1.5).fill(dark);
	g.roundRect(-12, -32, 5, 2, 1).fill(0xfff0b2);
	g.roundRect(7, -32, 5, 2, 1).fill(0xfff0b2);
	g.roundRect(-12, 29, 5, 2, 1).fill(0xff4758);
	g.roundRect(7, 29, 5, 2, 1).fill(0xff4758);
	if (kind === 'taxi') {
		g.roundRect(-8, -11, 16, 8, 2).fill(0xffd43a).stroke({ color: 0x4e3b23, width: 1 });
		g.roundRect(-13, 2, 3, 7, 1).fill(0xfff1b6);
		g.roundRect(-8, 2, 3, 7, 1).fill(0x28243b);
		g.roundRect(-3, 2, 3, 7, 1).fill(0xfff1b6);
		g.roundRect(2, 2, 3, 7, 1).fill(0x28243b);
		g.roundRect(7, 2, 3, 7, 1).fill(0xfff1b6);
		g.roundRect(12, 2, 3, 7, 1).fill(0x28243b);
	}
	if (arrow) {
		const points = [0, -19, 7, -11, 3, -11, 3, 0, -3, 0, -3, -11, -7, -11];
		g.poly(points).fill(0xffffff).stroke({ width: 1, color: 0x35405c, join: 'round' });
	}
	return g;
};

const drawBus = function(color: number, arrow: boolean): Graphics {
	const g = new Graphics();
	const shade = function(t: number): number { return mix(color, 0x1d103a, t); };
	const light = function(t: number): number { return mix(color, 0xffffff, t); };
	const box = function(x: number, y: number, w: number, h: number, r: number, fill: number, alpha = 1): void {
		g.roundRect(x, y, w, h, r).fill({ color: fill, alpha });
	};

	box(-21, -40, 43, 84, 10, 0x231d47, .16);
	box(-19, -40, 39, 83, 8, 0x231d47, .26);
	for (const x of [-21, 15]) {
		for (const y of [-30, 20]) {
			box(x, y, 6, 14, 2.5, 0x22233d);
			box(x + .7, y + 2, 4.6, 8, 2, 0x46536a);
		}
	}
	box(-19.5, -44, 39, 86, 8.5, shade(.57));
	box(-19, -43.5, 38, 83.5, 8, shade(.2));
	box(-18.6, -43.3, 37.2, 80.5, 7.6, color);
	for (const x of [-14, 8]) {
		box(x, -43.1, 6, 3, 1.5, 0xffefab);
		box(x, -43, 5, 1.5, .75, 0xffffff);
		box(x, 36.3, 6, 3.5, 1.5, shade(.62));
		box(x + .5, 36.6, 5, 2.2, 1, 0xff424d);
		box(x + 1, 36.6, 3, .8, .4, 0xffc889);
	}
	box(-6, 37, 12, 2.7, 1, shade(.48));
	box(-4, 37.6, 8, 1.5, .5, 0xffedb2);
	box(-19, -40.8, 38, 76.6, 7.4, shade(.65));
	box(-18.3, -40, 36.6, 75, 7, 0x243653);
	box(-16.6, -39.5, 33.2, 11, 5.8, 0x47678c);
	g.poly([-12, -39, 0, -39, -8, -32, -16, -32, -16, -35]).fill(0x87bbd6);
	g.poly([3, -39, 7, -39, -1, -32, -5, -32]).fill(0x6e9cc1);
	box(-13, 30, 26, 4, 2, 0x527699);
	for (const side of [-1, 1]) {
		const x = side < 0 ? -19.4 : 15.4;
		for (let y = -27; y < 29; y += 11.5) {
			box(x, y, 4, 10, 1.3, shade(.78));
			box(x + .6, y + .6, 2.8, 8.2, 1, 0x456182);
			box(x + .8, y + 1, 1.3, 5, .65, 0x83accc);
		}
		box(side * 19.5 - 2.5, -34, 5, 8, 2.4, shade(.45));
		box(side * 19.5 - 2.5, -34, 5, 6, 2.4, color);
		box(side * 19.5 - 1.5, -33.5, 3, 1.6, .8, light(.44));
	}
	box(-16.5, -35, 33, 67.5, 6.4, shade(.46));
	box(-16.5, -36, 33, 66, 6.4, shade(.14));
	box(-16, -36, 31.5, 64, 6, light(.38));
	box(-15.3, -34.7, 30.7, 63, 5.6, color);
	box(-14.5, -33, 28.3, 58.8, 5, light(.08));
	box(-15, -30, 1.4, 47, .7, light(.37));
	box(13.4, -28, 1.3, 48, .65, shade(.12));
	box(-9, -35.2, 18, 1.4, .7, light(.68));
	box(-8, 14, 16, 11, 2.8, shade(.2));
	box(-7.3, 14.3, 14.6, 9, 2.2, light(.32));
	box(-6.6, 15.2, 13.2, 8, 1.8, color);
	for (const y of [17, 19, 21]) box(-4.8, y, 9.6, .9, .45, shade(.15));
	if (arrow) {
		const points = [0, -24, 10.6, -12.5, 4.1, -12.5, 4.1, 6, -4.1, 6, -4.1, -12.5, -10.6, -12.5];
		g.poly(points.map(function(value, i) { return i % 2 ? value + 1.5 : value; }))
			.stroke({ width: 3.3, color: shade(.55), alpha: .55, join: 'round' });
		g.poly(points).stroke({ width: 3.2, color: 0x35405c, join: 'round' });
		g.poly(points).fill(0xffffff).stroke({ width: .9, color: 0xffffff, join: 'round' });
	}
	return g;
};

export const passenger = function(color: number): Graphics {
	let graphic = riders.get(color);
	if (!graphic) {
		graphic = new Graphics();
		const dark = mix(color, 0x231435, .36);
		const mid = mix(color, 0x231435, .16);
		graphic.ellipse(0, 7.2, 5.7, 2.3).fill({ color: 0x252043, alpha: .24 });
		for (const x of [-2.25, 2.25]) {
			graphic.roundRect(x - 1.9, 3.8, 3.8, 5, 1.9).fill(dark);
			graphic.roundRect(x - 1.7, 3.7, 3.4, 4, 1.7).fill(mid);
			graphic.ellipse(x * 2.15, 2.7, 2.1, 3.3).fill(dark);
			graphic.ellipse(x * 2.15, 2, 2.1, 3.1).fill(color);
		}
		graphic.ellipse(0, 2.5, 4.7, 4.7).fill(mid);
		graphic.ellipse(0, 2.1, 4.4, 4.3).fill(color);
		graphic.circle(0, -2.5, 6.25).fill(dark);
		graphic.circle(0, -3.35, 6.15).fill(mid);
		graphic.circle(-.3, -3.95, 5.55).fill(color);
		graphic.ellipse(-.9, -5.2, 4.2, 3.7).fill({ color: 0xffffff, alpha: .13 });
		graphic.ellipse(-1.9, -6.5, 2.2, 1.4).fill({ color: 0xffffff, alpha: .29 });
		riders.set(color, graphic);
	}
	return graphic.clone(false);
};
