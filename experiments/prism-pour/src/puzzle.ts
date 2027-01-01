// Each string lists the liquid layers from the base to the rim.
export const complete = (tube: string, capacity = 4) => tube.length === capacity && [...tube].every(color => color === tube[0]);
export const solved = (board: string[], capacity = 4) => board.every(tube => !tube || complete(tube, capacity));

export const pour = (board: string[], from: number, to: number, capacity = 4) => {
	const source = board[from];
	const target = board[to];
	const color = source?.at(-1);
	if (!source || !color || target === undefined || from === to || target.length >= capacity
		|| (target && !target.endsWith(color))) return null;

	let count = 1;
	while (count < capacity - target.length && source.at(-count - 1) === color) count++;
	const next = board.slice();
	next[from] = source.slice(0, -count);
	next[to] = target + color.repeat(count);
	return next;
};
