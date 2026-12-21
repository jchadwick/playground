import { experiments } from './catalog';

const list = document.querySelector<HTMLUListElement>('#experiments');
const count = document.querySelector<HTMLElement>('#experiment-count');
const emptyState = document.querySelector<HTMLElement>('#empty-state');

if (!list || !count || !emptyState) throw new Error('Launcher elements are missing.');

count.textContent = `${experiments.length} ${experiments.length === 1 ? 'project' : 'projects'}`;
emptyState.hidden = experiments.length > 0;

for (const experiment of experiments) {
	const item = document.createElement('li');
	item.className = 'experiment-card';

	const link = document.createElement('a');
	link.className = 'experiment-link';
	link.href = experiment.href;

	const title = document.createElement('h3');
	title.textContent = experiment.title;

	const description = document.createElement('p');
	description.textContent = experiment.description;

	link.append(title, description);
	item.append(link);
	list.append(item);
}
