export interface Experiment {
	readonly kind: 'game' | 'app';
	readonly title: string;
	readonly href: string;
	readonly description: string;
}

// Add a page under experiments/<slug>/, then add its launcher details here.
export const experiments: readonly Experiment[] = [
	{
		kind: 'game',
		title: 'Prism Pour',
		href: './experiments/prism-pour/',
		description: 'Sort hidden layers of color through taller tubes as each level grows more challenging.',
	},
	{
		kind: 'game',
		title: 'Grab the Mic',
		href: './experiments/grab-the-mic/',
		description: 'Race to sing a lyric with 2–10 players. Rarer words earn double points.',
	},
	{
		kind: 'game',
		title: 'Shuttle Shuffle',
		href: './experiments/shuttle-shuffle/',
		description: 'Clear a crowded bus lot by matching each bus to the passengers at the front of the line.',
	},
];
