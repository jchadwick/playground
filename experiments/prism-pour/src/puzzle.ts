// Each string lists the liquid layers from the base to the rim.
export const complete = (tube: string) => /^(.)\1{3}$/.test(tube);
export const solved = (board: string[]) => board.every(tube => !tube || complete(tube));

export const pour = (board: string[], from: number, to: number) => {
	const source = board[from];
	const target = board[to];
	const color = source?.at(-1);
	if (!source || !color || target === undefined || from === to || target.length >= 4
		|| (target && !target.endsWith(color))) return null;

	let count = 1;
	while (count < 4 - target.length && source.at(-count - 1) === color) count++;
	const next = board.slice();
	next[from] = source.slice(0, -count);
	next[to] = target + color.repeat(count);
	return next;
};
