import inputsData from './data/inputs.json' with { type: 'json' };

interface InputDefinition {
	readonly lanes: number;
	readonly paths: readonly (readonly (readonly number[])[])[];
}

interface Point {
	readonly x: number;
	readonly y: number;
}

type Position = readonly [number, number];

const inputs: Readonly<Record<string, InputDefinition>> = inputsData;

const pair = function(values: readonly number[] | undefined): Position {
	if (!values || values.length < 2) throw new Error('Input path has an incomplete point');
	const x = values[0];
	const y = values[1];
	if (x === undefined || y === undefined) throw new Error('Input path has an incomplete point');
	return [x, y];
};

const sample = function(path: readonly (readonly number[])[]): Point[] {
	const first = pair(path[0]);
	const points: Point[] = [{ x: first[0], y: first[1] }];
	for (const segment of path.slice(1)) {
		const last = points[points.length - 1];
		if (!last) throw new Error('Input path is empty');
		const [u, v] = pair(segment.slice(-2));
		const control = segment.length === 2 ? [last.x, last.y, u, v] : segment.slice(0, 4);
		if (segment.length !== 2 && segment.length !== 6) throw new Error('Input curve must have six coordinates');
		const a = control[0];
		const b = control[1];
		const c = control[2];
		const d = control[3];
		if (a === undefined || b === undefined || c === undefined || d === undefined) {
			throw new Error('Input curve has incomplete control points');
		}
		const steps = Math.ceil(2 * (Math.hypot(a - last.x, b - last.y) + Math.hypot(c - a, d - b) + Math.hypot(u - c, v - d)));
		for (let i = 1; i <= steps; i++) {
			const t = i / steps;
			const s = 1 - t;
			const x = s ** 3 * last.x + 3 * t * s * s * a + 3 * t * t * s * c + t ** 3 * u;
			const y = s ** 3 * last.y + 3 * t * s * s * b + 3 * t * t * s * d + t ** 3 * v;
			const previous = points[points.length - 1];
			if (!previous) throw new Error('Input path is empty');
			const distance = Math.hypot(x - previous.x, y - previous.y);
			if (distance >= 1) points.push({ x: previous.x + (x - previous.x) / distance, y: previous.y + (y - previous.y) / distance });
		}
	}
	return points;
};

export const inputLayout = function(name: string): { readonly tracks: readonly (readonly Point[])[]; readonly width: number; readonly position: (index: number) => Position } {
	const definition = inputs[name];
	if (!definition) throw new Error(`Unknown passenger route: ${name}`);
	const { lanes, paths } = definition;
	const tracks = paths.map(sample);
	if (!tracks.length) throw new Error(`Passenger route has no tracks: ${name}`);
	const width = lanes * 13 + 4;
	const position = function(index: number): Position {
		const row = Math.floor(index / lanes);
		const split = tracks.length > 1 ? 4 : 0;
		const branch = row < split ? 0 : (row - split) % tracks.length;
		const depth = row < split ? row : split + Math.floor((row - split) / tracks.length);
		const path = tracks[branch];
		if (!path) throw new Error(`Passenger route has no branch: ${name}`);
		const distance = depth * 13 + 9;
		const point = path[distance];
		const before = path[distance - 2];
		const after = path[distance + 2];
		if (!point || !before || !after) throw new Error(`Passenger route is too short for rider ${index}`);
		const offset = (index % lanes - (lanes - 1) / 2) * 13 / Math.hypot(after.x - before.x, after.y - before.y);
		return [point.x - (after.y - before.y) * offset, point.y + (after.x - before.x) * offset];
	};
	return { tracks, width, position };
};
