// Each string lists the liquid layers from the base to the rim.
type Capacities = number | readonly number[];
const capacityAt = (capacities: Capacities, index: number) =>
	typeof capacities === 'number' ? capacities : capacities[index] ?? 4;

export const sorted = (tube: string) => tube.length > 0 && [...tube].every(color => color === tube[0]);
export const complete = (tube: string, capacity = 4) => tube.length === capacity && sorted(tube);
export const solved = (board: string[]) => board.every(tube => !tube || sorted(tube));

export const pour = (board: string[], from: number, to: number, capacities: Capacities = 4) => {
	const source = board[from];
	const target = board[to];
	const color = source?.at(-1);
	const sourceCapacity = capacityAt(capacities, from);
	const targetCapacity = capacityAt(capacities, to);
	if (!source || !color || target === undefined || from === to || target.length >= targetCapacity
		|| (target && !target.endsWith(color))) return null;

	let count = 1;
	while (count < targetCapacity - target.length && source.at(-count - 1) === color) count++;
	if (source.length > sourceCapacity) return null;
	const next = board.slice();
	next[from] = source.slice(0, -count);
	next[to] = target + color.repeat(count);
	return next;
};
