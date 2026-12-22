import { join } from 'node:path';
import type { Files } from './workspace';

export const addOfflineSupport = async function(root: string, files: Files): Promise<Files> {
	const page = files.get('/index.html');
	if (!page) throw new Error('Missing built launcher');

	const offlineFiles = new Map(files);
	const html = (await page.text())
		.replace('<html ', '<html data-offline ')
		.replace('</head>', '<link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./icons/playground-192.png"></head>');
	offlineFiles.set('/index.html', new Blob([html], { type: page.type }));

	const { outputs } = await Bun.build({
		entrypoints: [join(root, 'src/service-worker.ts')],
		target: 'browser',
		format: 'iife',
		minify: true,
	});
	const worker = outputs[0];
	if (!worker || outputs.length !== 1) throw new Error('Expected one offline worker script');
	const workerSource = await worker.text();
	const hash = new Bun.CryptoHasher('sha256').update(workerSource);
	const assetPaths: string[] = [];
	for (const [path, file] of [...offlineFiles].sort(([a], [b]) => a.localeCompare(b))) {
		assetPaths.push(path.slice(1).split('/').map(encodeURIComponent).join('/'));
		hash.update(JSON.stringify([path, file.size]));
		hash.update(await file.arrayBuffer());
	}
	if (offlineFiles.has('/sw.js')) throw new Error('Output collision: /sw.js');
	offlineFiles.set('/sw.js', new Blob([
		`const release = ${JSON.stringify(hash.digest('hex'))};\n`,
		`const assetPaths = ${JSON.stringify(assetPaths)};\n`,
		workerSource,
	], { type: 'text/javascript' }));
	return offlineFiles;
};
