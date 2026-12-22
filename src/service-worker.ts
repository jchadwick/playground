/// <reference lib="webworker" />

export {};

declare const self: ServiceWorkerGlobalScope;
// Provided by the production build.
declare const release: string;
declare const assetPaths: readonly string[];

const scope = self.registration.scope;
const cachePrefix = `playground:${scope}:`;
const cacheName = `${cachePrefix}${release}`;

self.addEventListener('install', function(event) {
	event.waitUntil((async function() {
		const cache = await caches.open(cacheName);
		try {
			await cache.addAll(assetPaths.map(path => new Request(new URL(path, scope), { cache: 'reload' })));
		} catch (error) {
			await caches.delete(cacheName);
			throw error;
		}
		await self.skipWaiting();
	})());
});

self.addEventListener('activate', function(event) {
	event.waitUntil((async function() {
		const oldCaches = (await caches.keys()).filter(key => key.startsWith(cachePrefix) && key !== cacheName);
		await Promise.all(oldCaches.map(key => caches.delete(key)));
		await self.clients.claim();
	})());
});

const offlineResponse = async function(request: Request): Promise<Response> {
	const url = new URL(request.url);
	url.search = '';
	const cache = await caches.open(cacheName);
	if (url.pathname.endsWith('/')) url.pathname += 'index.html';
	const cached = await cache.match(url.href);
	if (cached) return cached;

	if (request.mode === 'navigate' && !url.pathname.endsWith('/index.html')) {
		url.pathname += '/index.html';
		if (await cache.match(url.href)) {
			const target = new URL(request.url);
			target.pathname += '/';
			return Response.redirect(target.href, 308);
		}
	}
	return request.mode === 'navigate'
		? new Response('This page is unavailable offline. Connect and refresh to try again.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
		: Response.error();
};

self.addEventListener('fetch', function(event) {
	const { request } = event;
	if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
	// Revalidate even fresh HTTP cache entries so a refresh sees a new deploy.
	event.respondWith(fetch(request, { cache: 'no-cache' }).catch(() => offlineResponse(request)));
});
