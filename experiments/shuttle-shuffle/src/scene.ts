import { Graphics } from 'pixi.js';

interface TrackPoint {
	readonly x: number;
	readonly y: number;
}

export const bays: readonly [number, number, number, number] = [102, 174, 246, 318];

export const scene = function({ tracks, width }: { readonly tracks: readonly (readonly TrackPoint[])[]; readonly width: number }): Graphics {
	const g = new Graphics();
	const rect = function(x: number, y: number, w: number, h: number, r: number, color: number): void {
		g.roundRect(x, y, w, h, r).fill(color);
	};
	const dot = function(x: number, y: number, radius: number, color: number): void {
		g.circle(x, y, radius).fill(color);
	};
	const stroke = function(points: number[], color: number, strokeWidth: number): void {
		g.poly(points, false).stroke({ color, width: strokeWidth, cap: 'round', join: 'round' });
	};
	const bush = function(x: number, y: number, radius: number): void {
		g.ellipse(x + 2, y + 5, radius + 2, radius * .92).fill(0x7abc55);
		dot(x, y, radius, 0x379b50);
		dot(x, y - 3, radius * .95, 0x58bd4c);
		dot(x - 2, y - 6, radius * .72, 0x7ed74d);
		dot(x - radius * .32, y - radius * .67, radius * .21, 0xabea64);
	};

	rect(-50, -60, 520, 450, 0, 0xa9df70);
	let seed = 4;
	const random = function(): number {
		seed = seed * 16807 % 2147483647;
		return seed / 2147483647;
	};
	for (let i = 0; i < 220; i++) {
		const x = random() * 420;
		const y = random() * 270;
		g.ellipse(x, y, 1 + random() * 3, 1.6).fill(i % 2 ? 0x99d465 : 0xbce87c);
	}
	const bushes: readonly (readonly [number, number, number])[] = [
		[2, 18, 30], [42, 5, 20], [75, -5, 23], [111, 3, 13], [12, 62, 24], [39, 63, 13], [0, 92, 16],
		[406, 18, 28], [417, 61, 26], [401, 84, 15], [389, 110, 11], [0, 244, 21], [26, 263, 14],
		[413, 262, 29], [372, 264, 16], [163, 172, 10], [180, 171, 13], [199, 173, 8], [290, 248, 14],
		[309, 252, 20], [329, 255, 11],
	];
	for (const [x, y, radius] of bushes) bush(x, y, radius);
	const flowerCenters: readonly (readonly [number, number])[] = [
		[82, 55], [95, 48], [108, 58], [275, 182], [287, 175], [299, 183], [381, 225], [392, 217],
		[53, 250], [67, 255], [250, 57], [258, 65],
	];
	for (const [x, y] of flowerCenters) {
		for (let i = 0; i < 5; i++) dot(x + Math.sin(i * 1.257) * 3, y + Math.cos(i * 1.257) * 3, 2.6, 0xfffcec);
		dot(x, y, 2.6, 0xffb337);
	}
	const objects: readonly (readonly [number, number])[] = tracks.length === 2 ? [[183, 133]] : [[353, 158]];
	for (const [x, y] of objects) {
		rect(x + 2, y + 6, 48, 23, 5, 0x7eb75a);
		for (const offset of [6, 36]) rect(x + offset, y, 6, 26, 2, 0x526177);
		for (const offset of [0, 8, 16]) {
			rect(x, y + offset, 48, 7, 2, 0x995333);
			rect(x, y + offset - 2, 48, 6, 2, 0xf29a4a);
			rect(x, y + offset - 2, 48, 1.5, 1, 0xffcc7a);
		}
	}
	const lines = tracks.map(function(path) {
		return path.filter(function(_, i) { return i % 3 === 0; })
			.flatMap(function(point) { return [point.x, point.y]; });
	});
	for (const [extra, color] of [[18, 0x779954], [16, 0xb6bcc9], [13, 0xfffdf4], [5, 0x565e73], [0, 0x777e93]] as const) {
		for (const points of lines) stroke(points, color, width + extra);
	}
	rect(-20, 270, 460, 116, 0, 0x666d83);
	for (const x of [-13, 244]) {
		rect(x, 266, 189, 9, 3, 0x485368);
		rect(x, 264, 189, 7, 3, 0xf4f6ff);
		for (let i = 0; i < 6; i++) rect(x + 10 + i * 32, 264, 2, 7, 0, 0xc6cddd);
	}
	for (const x of bays) {
		const p = new Graphics();
		p.roundRect(-25, -40, 50, 80, 6).fill(0x5e657b);
		p.poly([-5, 40, -20, 40, -25, 36, -25, -36, -20, -40, 20, -40, 25, -36, 25, 36, 20, 40, 5, 40], false)
			.stroke({ color: 0xc6cee1, width: 2.5, join: 'round' });
		p.position.set(x, 327);
		p.angle = -18;
		g.addChild(p);
	}
	for (const x of [28, 392]) {
		rect(x - 12, 328, 24, 8, 3, 0x464f64);
		rect(x - 12, 325, 24, 8, 3, 0xff7926);
		g.poly([x - 9, 327, x - 2, 303, x + 2, 303, x + 9, 327]).fill(0xff8d2b);
		g.poly([x - 6, 317, x - 4, 311, x + 4, 311, x + 6, 317]).fill(0xfff6df);
	}
	rect(-5, 380, 430, 470, 0, 0xd6dff0);
	rect(-5, 376, 430, 5, 0, 0xf6faff);
	rect(-5, 381, 430, 5, 0, 0xaebbd2);
	for (let i = 0; i < 9; i++) rect(0, 389 + i * 54, 420, 1, 0, 0xced9eb);
	for (let i = 0; i < 8; i++) rect(21 + i * 54, 386, 1, 460, 0, 0xced9eb);
	rect(0, 737, 420, 110, 0, 0xc3cfe6);
	rect(0, 736, 420, 3, 0, 0xf1f6ff);
	return g;
};
