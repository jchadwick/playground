import { installAppearance } from '../shared/native-menu';
import { experiments, type Experiment } from './catalog';

const preferences = document.getElementById('preferences');
if (preferences) installAppearance(preferences);

const refreshMarker = '__playground_reset';
const currentUrl = new URL(location.href);
if (currentUrl.searchParams.has(refreshMarker)) {
	currentUrl.searchParams.delete(refreshMarker);
	history.replaceState(null, '', currentUrl);
}

const renderCollection = function(kind: Experiment['kind'], id: string): void {
	const list = document.getElementById(id);
	const emptyState = document.getElementById(`${id}-empty`);
	if (!list || !emptyState) throw new Error(`Launcher collection is missing: ${id}`);

	for (const experiment of experiments) {
		if (experiment.kind !== kind) continue;
		const item = document.createElement('li');
		item.className = 'experiment-card';

		const link = document.createElement('a');
		link.className = 'mobile-row experiment-link';
		link.href = experiment.href;

		const title = document.createElement('h3');
		title.textContent = experiment.title;

		const description = document.createElement('p');
		description.textContent = experiment.description;

		const copy = document.createElement('div');
		copy.append(title, description);
		link.append(copy);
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
const resetButton = document.getElementById('offline-reset');
const resetOfflineCopy = async function(button: HTMLButtonElement, status: HTMLElement): Promise<void> {
	button.disabled = true;
	status.hidden = false;
	status.textContent = 'Clearing the offline copy…';
	try {
		const pageScope = new URL('./', location.href).href;
		const registration = await navigator.serviceWorker.getRegistration(pageScope);
		if (registration) await registration.unregister();

		const cacheScope = registration?.scope ?? pageScope;
		const cachePrefix = `playground:${cacheScope}:`;
		const cacheNames = (await caches.keys()).filter(name => name.startsWith(cachePrefix));
		await Promise.all(cacheNames.map(name => caches.delete(name)));

		const freshUrl = new URL(location.href);
		freshUrl.searchParams.set(refreshMarker, Date.now().toString());
		location.replace(freshUrl.href);
	} catch {
		status.textContent = 'Could not reset the offline copy. Try again.';
		button.disabled = false;
	}
};

if (offlineStatus && resetButton instanceof HTMLButtonElement && document.documentElement.hasAttribute('data-offline') && 'serviceWorker' in navigator) {
	resetButton.hidden = false;
	resetButton.addEventListener('click', function() {
		void resetOfflineCopy(resetButton, offlineStatus);
	});
	void prepareOffline(offlineStatus);
}
