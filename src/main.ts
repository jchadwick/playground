import { experiments, type Experiment } from './catalog';

const renderCollection = function(kind: Experiment['kind'], id: string): void {
	const list = document.getElementById(id);
	const emptyState = document.getElementById(`${id}-empty`);
	if (!list || !emptyState) throw new Error(`Launcher collection is missing: ${id}`);

	for (const experiment of experiments) {
		if (experiment.kind !== kind) continue;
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

	list.hidden = list.childElementCount === 0;
	emptyState.hidden = !list.hidden;
};

renderCollection('game', 'games');
renderCollection('app', 'apps');

const prepareOffline = async function(status: HTMLElement): Promise<void> {
	status.hidden = false;
	status.textContent = 'Saving for offline use…';
	try {
		const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
		if (!registration.active) {
			const worker = registration.installing ?? registration.waiting;
			if (!worker) throw new Error('Offline worker did not start');
			await new Promise<void>(function(resolve, reject) {
				const onStateChange = function(): void {
					if (worker.state !== 'activated' && worker.state !== 'redundant') return;
					worker.removeEventListener('statechange', onStateChange);
					if (worker.state === 'activated') resolve();
					else reject(new Error('Offline download failed'));
				};
				worker.addEventListener('statechange', onStateChange);
				onStateChange();
			});
		}
		status.textContent = 'Available offline';
	} catch {
		status.textContent = 'Offline copy unavailable. Refresh to try again.';
	}
};

const offlineStatus = document.getElementById('offline-status');
if (offlineStatus && document.documentElement.hasAttribute('data-offline') && 'serviceWorker' in navigator) {
	void prepareOffline(offlineStatus);
}
