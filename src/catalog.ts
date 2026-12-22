export interface Experiment {
	readonly kind: 'game' | 'app';
	readonly title: string;
	readonly href: string;
	readonly description: string;
}

// Add a page under experiments/<slug>/, then add its launcher details here.
export const experiments: readonly Experiment[] = [];
