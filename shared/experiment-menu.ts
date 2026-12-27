const menuId = 'playground-experiment-menu';
const styleId = 'playground-experiment-menu-style';

export const installExperimentMenu = function(options?: HTMLElement): (() => void) {
	if (document.getElementById(menuId)) return function(): void {};

	const style = document.createElement('style');
	style.id = styleId;
	style.textContent = `
		#${menuId} {
			position: fixed;
			top: max(0.65rem, env(safe-area-inset-top));
			right: max(0.65rem, env(safe-area-inset-right));
			z-index: 10000;
			font-family: system-ui, sans-serif;
			color: #fff;
			user-select: none;
		}
		#${menuId} summary {
			width: 2.75rem;
			height: 2.75rem;
			border: 1px solid rgb(255 255 255 / 22%);
			border-radius: 0.85rem;
			background: rgb(25 19 32 / 91%);
			box-shadow: 0 0.3rem 1rem rgb(0 0 0 / 25%);
			list-style: none;
			cursor: pointer;
			touch-action: manipulation;
			display: grid;
			place-items: center;
		}
		#${menuId} summary::-webkit-details-marker { display: none; }
		#${menuId} summary:focus-visible,
		#${menuId} a:focus-visible,
		#${menuId} button:focus-visible {
			outline: 3px solid #fff4e4;
			outline-offset: 3px;
		}
		#${menuId} .menu-icon {
			width: 1.1rem;
			display: grid;
			gap: 0.22rem;
		}
		#${menuId} .menu-icon span {
			height: 2px;
			border-radius: 2px;
			background: currentColor;
		}
		#${menuId} .menu-label {
			position: absolute;
			width: 1px;
			height: 1px;
			padding: 0;
			margin: -1px;
			overflow: hidden;
			clip: rect(0, 0, 0, 0);
			white-space: nowrap;
			border: 0;
		}
		#${menuId} nav {
			position: absolute;
			top: calc(100% + 0.5rem);
			right: 0;
			width: max-content;
			min-width: 13rem;
			padding: 0.4rem;
			border: 1px solid rgb(255 255 255 / 14%);
			border-radius: 0.8rem;
			background: #20172a;
			box-shadow: 0 0.8rem 2.5rem rgb(0 0 0 / 35%);
			display: grid;
			gap: 0.2rem;
		}
		#${menuId} a,
		#${menuId} button {
			min-height: 2.7rem;
			padding: 0.7rem 0.8rem;
			border: 0;
			border-radius: 0.5rem;
			background: transparent;
			color: inherit;
			font: 700 0.82rem/1.2 system-ui, sans-serif;
			text-align: left;
			text-decoration: none;
			cursor: pointer;
			touch-action: manipulation;
		}
		#${menuId} a:hover,
		#${menuId} button:hover { background: rgb(255 255 255 / 9%); }
		#${menuId} summary:active,
		#${menuId} a:active,
		#${menuId} button:active { transform: scale(0.97); }
	`;

	const details = document.createElement('details');
	details.id = menuId;
	const summary = document.createElement('summary');
	summary.setAttribute('aria-label', 'Open app menu');
	summary.title = 'App menu';
	const icon = document.createElement('span');
	icon.className = 'menu-icon';
	icon.setAttribute('aria-hidden', 'true');
	for (let line = 0; line < 3; line++) icon.append(document.createElement('span'));
	const label = document.createElement('span');
	label.className = 'menu-label';
	label.textContent = 'Menu';
	summary.append(icon, label);

	const navigation = document.createElement('nav');
	navigation.setAttribute('aria-label', 'App menu options');
	const homeLink = document.createElement('a');
	homeLink.href = new URL('../../', window.location.href).href;
	homeLink.textContent = 'Main Home Screen';
	const restartButton = document.createElement('button');
	restartButton.type = 'button';
	restartButton.textContent = 'Reload app';
	restartButton.addEventListener('click', function(): void { window.location.reload(); });
	if (options) navigation.append(options);
	navigation.append(homeLink, restartButton);
	details.append(summary, navigation);
	details.addEventListener('toggle', function(): void {
		summary.setAttribute('aria-label', details.open ? 'Close app menu' : 'Open app menu');
	});
	document.head.append(style);
	document.body.append(details);

	const onPointerDown = function(event: PointerEvent): void {
		if (event.target instanceof Node && !details.contains(event.target)) details.open = false;
	};
	const onKeyDown = function(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || !details.open) return;
		details.open = false;
		summary.focus();
	};
	let cleaned = false;
	const cleanup = function(): void {
		if (cleaned) return;
		cleaned = true;
		document.removeEventListener('pointerdown', onPointerDown);
		window.removeEventListener('keydown', onKeyDown);
		window.removeEventListener('pagehide', onPageHide);
		details.remove();
		style.remove();
	};
	const onPageHide = function(event: PageTransitionEvent): void {
		if (!event.persisted) cleanup();
	};
	document.addEventListener('pointerdown', onPointerDown);
	window.addEventListener('keydown', onKeyDown);
	window.addEventListener('pagehide', onPageHide);
	return cleanup;
};
