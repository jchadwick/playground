import { expect, test } from 'bun:test';
import { requestPath, serveFiles } from '../../scripts/server';

const files = new Map<string, Blob>([
	['/index.html', new Blob(['home'], { type: 'text/html' })],
	['/experiments/demo/index.html', new Blob(['demo'], { type: 'text/html' })],
]);

test('requestPath decodes URL paths and rejects hidden segments', function() {
	expect(requestPath('http://localhost/experiments/my%20idea/')).toBe('/experiments/my idea/');
	expect(requestPath('http://localhost/.private/')).toBeUndefined();
});

test('serveFiles redirects experiment pages to their trailing-slash URL', function() {
	const response = serveFiles(new Request('http://localhost/experiments/demo'), files);

	expect(response.status).toBe(308);
	expect(response.headers.get('location')).toBe('http://localhost/experiments/demo/');
});

test('serveFiles returns the requested page for GET and HEAD', async function() {
	const get = serveFiles(new Request('http://localhost/'), files);
	const head = serveFiles(new Request('http://localhost/', { method: 'HEAD' }), files);

	expect(get.status).toBe(200);
	expect(get.headers.get('content-type')?.startsWith('text/html')).toBe(true);
	expect(await get.text()).toBe('home');
	expect(head.status).toBe(200);
	expect(await head.text()).toBe('');
});

test('serveFiles rejects methods other than GET and HEAD', function() {
	const response = serveFiles(new Request('http://localhost/', { method: 'POST' }), files);

	expect(response.status).toBe(405);
	expect(response.headers.get('allow')).toBe('GET, HEAD');
});
