import { sorted } from './puzzle';

export const colors: Record<string, string> = {
	r: '#ff496b', b: '#388bff', y: '#ffcf33', g: '#16ca99', p: '#a258ff', o: '#ff812e', c: '#25c9d8', t: '#ff72cc',
};

export const layerIsHidden = (index: number, hiddenCount: number) => index < hiddenCount;
export const initialHiddenCount = (tubeLength: number, depth: number) => Math.min(depth, Math.max(0, tubeLength - 1));
export const revealExposedLayer = (hiddenCount: number, remainingLength: number) =>
	hiddenCount > 0 && remainingLength <= hiddenCount ? hiddenCount - 1 : hiddenCount;
export const tubeIsVisiblySorted = (tube: string, hiddenCount: number) => sorted(tube) && hiddenCount === 0;

export const drawTube = (ctx: CanvasRenderingContext2D, tube: string, active: boolean, legal: boolean, capacity = 4, hidden = 0) => {
	const height = Math.min(262, 172 + (capacity - 4) * 14);
	const unit = (height - 20) / capacity;
	const edge = active || legal ? '#438aff' : '#9298b8';
	const box = (x: number, y: number, w: number, h: number, radius: number | number[]) => {
		ctx.beginPath();
		ctx.roundRect(x, y, w, h, radius);
	};
	box(-33, 0, 66, height, [5, 5, 33, 33]);
	ctx.fillStyle = '#ffffff38';
	ctx.fill();
	ctx.strokeStyle = edge;
	ctx.lineWidth = active ? 4 : 2;
	ctx.stroke();

	ctx.save();
	box(-28, 5, 56, height - 10, [2, 2, 28, 28]);
	ctx.clip();
	for (let i = 0; i < tube.length; i++) {
		const y = height - 5 - (i + 1) * unit;
		ctx.fillStyle = colors[tube.charAt(i)] ?? 'gray';
		ctx.fillRect(-28, y, 56, unit + 1);
		if (layerIsHidden(i, hidden)) {
			ctx.fillStyle = '#748096d9';
			ctx.fillRect(-28, y, 56, unit);
			ctx.fillStyle = '#ffffffa8';
			ctx.font = '600 19px system-ui';
			ctx.textAlign = 'center';
			ctx.fillText('?', 0, y + unit * .7);
		}
		if (i === tube.length - 1) {
			ctx.beginPath();
			ctx.ellipse(0, y, 28, 4, 0, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = '#ffffff52';
			ctx.fill();
		}
	}
	const sheen = ctx.createLinearGradient(-28, 0, 28, 0);
	sheen.addColorStop(0, '#21234a29');
	sheen.addColorStop(.28, '#ffffff18');
	sheen.addColorStop(.7, '#ffffff00');
	sheen.addColorStop(1, '#24154a38');
	ctx.fillStyle = sheen;
	ctx.fillRect(-28, 0, 56, 170);
	box(-21, 12, 6, height - 45, 3);
	ctx.fillStyle = '#ffffff69';
	ctx.fill();
	ctx.restore();

	box(-37, -5, 74, 10, 5);
	ctx.fillStyle = legal ? '#70ceff' : '#e0e6fc';
	ctx.fill();
	ctx.lineWidth = legal ? 4 : 2;
	ctx.stroke();
	if (tubeIsVisiblySorted(tube, hidden)) {
		ctx.beginPath();
		ctx.arc(0, height - 40, 15, 0, Math.PI * 2);
		ctx.fillStyle = '#19203b99';
		ctx.fill();
		ctx.beginPath();
		ctx.moveTo(-7, height - 40);
		ctx.lineTo(-2, height - 35);
		ctx.lineTo(8, height - 46);
		ctx.strokeStyle = 'white';
		ctx.lineWidth = 4;
		ctx.stroke();
	}
};
