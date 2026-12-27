import { installExperimentMenu } from './experiment-menu';

export const installAppearance = function(group: HTMLElement): () => void {
	const key = 'playground:' + location.pathname.replace(/\/(index\.html)?$/, '') + ':appearance';
	const system = matchMedia('(prefers-color-scheme: dark)');
	const label = document.createElement('label');
	label.className = 'mobile-row';
	label.textContent = 'Appearance';
	const picker = document.createElement('select');
	for (const name of ['System', 'Light', 'Dark']) picker.add(new Option(name, name.toLowerCase()));
	try {
		const stored = localStorage.getItem(key);
		if (stored === 'light' || stored === 'dark') picker.value = stored;
	} catch {
		// Storage may be unavailable in private browsing.
	}

	const apply = function(): void {
		document.documentElement.dataset['theme'] = picker.value === 'system'
			? (system.matches ? 'dark' : 'light')
			: picker.value;
		const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
		if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--ui-bg').trim();
	};
	apply();
	system.addEventListener('change', apply);
	picker.addEventListener('change', function() {
		apply();
		try {
			localStorage.setItem(key, picker.value);
		} catch {
			// The selected theme still works for this session.
		}
	});
	label.append(picker);
	group.append(label);
	return function() {
		system.removeEventListener('change', apply);
		delete document.documentElement.dataset['theme'];
		label.remove();
	};
};

export const installNativeMenu = function(options?: HTMLElement): () => void {
	const group = document.createElement('div');
	const cleanup = installAppearance(group);
	if (options) group.append(options);
	const uninstall = installExperimentMenu(group);
	return function() {
		cleanup();
		uninstall();
	};
};
