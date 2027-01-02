import Phaser from 'phaser';
import { installNativeMenu } from '../../../shared/native-menu';
import { pour, solved } from './puzzle';
import { generate, hiddenLayers, levelJump, tubeCapacities } from './generator';
import { colors, drawTube, initialHiddenCount, revealExposedLayer } from './glass';

const uninstall = installNativeMenu();
const key = 'prism-pour:progress:v2';
let level = 0;
let elapsed = 0;
try {
	const [saved, , duration] = (localStorage.getItem(key) ?? localStorage.getItem('prism-pour:level') ?? '').split('/').map(Number);
	if (saved !== undefined && Number.isSafeInteger(saved) && saved >= 0) level = saved;
	elapsed = duration !== undefined && Number.isFinite(duration) && duration > 0
		? duration : (level + 5) * 4001;
} catch { /* Play without storage. */ }

const element = (id: string) => {
	const node = document.getElementById(id);
	if (!node) throw new Error('Missing ' + id);
	return node;
};
const undo = element('undo');
const restart = element('restart');
const next = element('next');
const targets = element('targets');
const names: Record<string, string> = {
	r: 'pink', b: 'blue', y: 'yellow', g: 'green', p: 'purple', o: 'orange', c: 'cyan', t: 'magenta',
};

const create = function(this: Phaser.Scene) {
	const texture = this.textures.createCanvas('glass', 800, 1200);
	if (!texture) throw new Error('Could not create board');
	this.add.image(0, 0, 'glass').setOrigin(0);
	const ctx = texture.context;
	ctx.scale(2, 2);
	let board: string[] = [];
	let history: { board: string[]; hidden: number[] }[] = [];
	let hiddenCounts: number[] = [];
	let selected = -1;
	let busy = false;
	let playing = false;
	let capacities = tubeCapacities(level);
	this.events.on('update', (_time: number, delta: number) => {
		if (playing && !document.hidden) elapsed += delta;
	});
	const position = (i: number) => {
		const split = Math.ceil(board.length / 2);
		const top = i < split;
		const count = top ? split : board.length - split;
		return { x: ((top ? i : i - split) + .5) * 400 / count, y: top ? 30 : 320 };
	};

	const paint = (moving = -1, destination = -1, progress = 0) => {
		ctx.clearRect(0, 0, 400, 600);
		const tubeAt = (i: number, tube: string, x: number, y: number, tilt = 0) => {
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate(tilt);
			const capacity = capacities[i] ?? 4;
			drawTube(ctx, tube, selected === i, Boolean(pour(board, selected, i, capacities)), capacity, hiddenCounts[i] ?? 0);
			ctx.restore();
		};
		board.forEach((tube, i) => {
			const { x, y } = position(i);
			ctx.beginPath();
			const tubeHeight = Math.min(270, 172 + ((capacities[i] ?? 4) - 4) * 14);
			ctx.ellipse(x, y + tubeHeight + 6, 32, 5, 0, 0, Math.PI * 2);
			ctx.fillStyle = '#55468a24';
			ctx.fill();
			if (i !== moving) tubeAt(i, tube, x, y - (selected === i ? 12 : 0));
		});
		const source = board[moving];
		if (source) {
			const start = position(moving);
			if (destination < 0) {
				tubeAt(moving, source, start.x + 6 * Math.sin(progress * Math.PI * 4), start.y);
			} else {
				const end = position(destination);
				const side = end.x < 200 ? 1 : -1;
				const t = Math.min(1, progress * 3, (1 - progress) * 3);
				const x = start.x + (end.x + side * 30 - start.x) * t;
				const y = start.y + (end.y - 42 - start.y) * t;
				if (t === 1) {
					ctx.fillStyle = colors[source.slice(-1)] ?? 'gray';
					ctx.fillRect(end.x + side * 12 - 4, y + 29, 8, 18);
				}
				tubeAt(moving, source, x, y, -side * t * 1.05);
			}
		}
		texture.refresh();
	};

	const refresh = () => {
		const won = solved(board);
		const moves = history.length;
		element('status').textContent = 'Level ' + (level + 1) + (won ? ' complete' : '') +
			' · ' + moves + (moves === 1 ? ' move' : ' moves');
		undo.toggleAttribute('disabled', !moves);
		restart.hidden = won;
		next.hidden = !won;
		if (won) playing = false;
		next.textContent = 'Go to level ' + (level + 1 + levelJump(level, elapsed));
		board.forEach((tube, i) => {
			const button = targets.children.item(i);
			button?.setAttribute('aria-pressed', String(i === selected));
		button?.setAttribute('aria-label', 'Tube ' + (i + 1) + ', ' +
			(tube.split('').slice(hiddenCounts[i] ?? 0).reverse().map(c => names[c] ?? 'teal').join(', ') || 'empty') +
			', ' + (hiddenCounts[i] ?? 0) + ' hidden layers');
		});
		paint();
	};

	const tap = (i: number) => {
		if (busy || solved(board)) return;
		if (board[i]) playing = true;
		if (selected < 0 || selected === i) {
			selected = selected === i || !board[i] ? -1 : i;
			refresh();
			return;
		}
		const from = selected;
		const result = pour(board, from, i, capacities);
		if (result) selected = -1;
		busy = true;
		this.tweens.addCounter({
			from: 0, to: 1,
			duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : result ? 420 : 180,
			onUpdate: tween => paint(result ? from : i, result ? i : -1, tween.getValue() ?? 0),
			onComplete: () => {
				if (result) {
					history.push({ board, hidden: hiddenCounts.slice() });
					board = result;
					hiddenCounts = hiddenCounts.slice();
					const remaining = board[from]?.length ?? 0;
					hiddenCounts[from] = revealExposedLayer(hiddenCounts[from] ?? 0, remaining);
				}
				busy = false;
				refresh();
			},
		});
	};

	const start = () => {
		if (busy) return;
		playing = false;
		const generated = generate(level);
		board = generated.board;
		capacities = generated.capacities;
		hiddenCounts = board.map(tube => initialHiddenCount(tube.length, hiddenLayers(level)));
		history = [];
		selected = -1;
		targets.replaceChildren();
		board.forEach((_, i) => {
			const button = document.createElement('button');
			const { x, y } = position(i);
			button.style.left = x / 4 + '%';
			button.style.top = (y - 24) / 5 + '%';
			button.onclick = () => tap(i);
			targets.append(button);
		});
		refresh();
	};
	undo.onclick = () => {
		if (busy) return;
		playing = true;
		const previous = history.pop();
		if (previous) {
			board = previous.board;
			hiddenCounts = previous.hidden;
		}
		selected = -1;
		refresh();
	};
	restart.onclick = start;
	next.onclick = () => {
		if (busy || !solved(board)) return;
		level += levelJump(level, elapsed);
		elapsed = 0;
		try { localStorage.setItem(key, [level, 0, elapsed].join('/')); } catch { /* Session only. */ }
		start();
	};
	start();
};

const game = new Phaser.Game({
	type: Phaser.CANVAS, parent: 'game', width: 800, height: 1200,
	transparent: true, scene: { create }, audio: { noAudio: true },
});
window.addEventListener('pagehide', event => {
	if (event.persisted) return;
	uninstall();
	game.destroy(true);
});
