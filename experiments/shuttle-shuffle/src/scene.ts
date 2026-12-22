import { Graphics } from 'pixi.js';

interface TrackPoint {
	readonly x: number;
	readonly y: number;
}

export interface SceneLayout {
	readonly screenWidth: number;
	readonly roadTop: number;
	readonly roadHeight: number;
	readonly bayY: number;
	readonly bayPositions: readonly number[];
}

export const scene = function(
	{ tracks, screenWidth, roadTop, roadHeight, bayY, bayPositions }: SceneLayout & { readonly tracks: readonly (readonly TrackPoint[])[] },
): Graphics {
	const g = new Graphics();
	const rect = function(x: number, y: number, w: number, h: number, radius: number, color: number): void {
		g.roundRect(x, y, w, h, radius).fill(color);
	};
	const dot = function(x: number, y: number, radius: number, color: number): void {
		g.circle(x, y, radius).fill(color);
	};
	const stroke = function(points: number[], color: number, strokeWidth: number): void {
		g.poly(points, false).stroke({ color, width: strokeWidth, cap: 'round', join: 'round' });
	};
	const scaleX = screenWidth / 420;
	const routeHeight = Math.max(1, roadHeight * .55);
	const scaleY = routeHeight / 270;
	const roadWidth = Math.min(62, Math.max(25, screenWidth / 12));
	const toScreen = function(point: TrackPoint): readonly [number, number] {
		return [point.x * scaleX, roadTop + point.y * scaleY];
	};

	rect(0, roadTop, screenWidth, roadHeight, Math.min(24, roadHeight * .1), 0x98d866);
	for (let i = 0; i < 72; i++) {
		const x = (i * 97 % 419) * scaleX;
		const y = roadTop + (i * 43 % Math.max(1, routeHeight - 8)) + 4;
		dot(x, y, Math.max(1, scaleX * (1 + i % 2)), i % 2 ? 0xabe47a : 0x83cb58);
	}
	const bushes: readonly (readonly [number, number, number])[] = [
		[18, 42, 17], [55, 18, 12], [108, 31, 13], [300, 24, 14], [386, 50, 18],
		[28, 142, 15], [398, 156, 16], [154, 112, 10], [265, 118, 11],
	];
	for (const [x, y, radius] of bushes) {
		const px = x * scaleX;
		const py = roadTop + y * scaleY;
		dot(px + 1, py + 3, radius * scaleX, 0x5eae4c);
		dot(px, py, radius * scaleX, 0x4eb44c);
		dot(px - radius * .28 * scaleX, py - radius * .35 * scaleX, radius * .55 * scaleX, 0x78d15a);
	}
	const lines = tracks.map(function(path) {
		return path.filter(function(_, index) { return index % 3 === 0; })
			.flatMap(function(point) { return [...toScreen(point)]; });
	});
	for (const [extra, color] of [[16, 0x779954], [14, 0xb6bcc9], [11, 0xfffdf4], [4, 0x565e73], [0, 0x777e93]] as const) {
		for (const points of lines) stroke(points, color, roadWidth + extra * scaleX);
	}

	const pavementHeight = Math.max(30, roadHeight * .24);
	const pavementTop = bayY - pavementHeight / 2;
	rect(0, pavementTop, screenWidth, pavementHeight, Math.min(16, pavementHeight * .25), 0x606a81);
	rect(0, pavementTop + 4, screenWidth, 4 * scaleX, 2, 0xf4f6ff);
	for (let x = 20 * scaleX; x < screenWidth; x += 32 * scaleX) rect(x, pavementTop + 4, 2 * scaleX, 5 * scaleX, 1, 0xc6cddd);
	for (const x of bayPositions) {
		const bayWidth = Math.min(70, Math.max(42, screenWidth / Math.max(6, bayPositions.length * 2.2)));
		const bayHeight = Math.min(72, pavementHeight * .86);
		const bay = new Graphics();
		bay.roundRect(-bayWidth / 2, -bayHeight / 2, bayWidth, bayHeight, Math.min(8, bayWidth * .12)).fill(0x566078);
		bay.roundRect(-bayWidth / 2, -bayHeight / 2, bayWidth, bayHeight, Math.min(8, bayWidth * .12))
			.stroke({ color: 0xd7dced, width: Math.max(1.5, scaleX * 1.5) });
		bay.position.set(x, bayY);
		bay.angle = -10;
		g.addChild(bay);
	}
	return g;
};
