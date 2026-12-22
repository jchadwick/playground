import { mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { addOfflineSupport } from './offline';
import { collectFiles, discoverEntries, projectRoot } from './workspace';

export const buildWorkspace = async function(root: string): Promise<void> {
	const entries = await discoverEntries(root);
	if (!entries.some(function(entry) { return entry.directory === ''; })) throw new Error('Missing root index.html');

	const files = await addOfflineSupport(root, await collectFiles(entries, true));
	const dist = join(root, 'dist');
	await rm(dist, { recursive: true, force: true });
	for (const [path, blob] of files) {
		const destination = join(dist, path);
		await mkdir(dirname(destination), { recursive: true });
		await Bun.write(destination, blob);
	}

	const cname = Bun.file(join(root, 'CNAME'));
	if (await cname.exists()) await Bun.write(join(dist, 'CNAME'), cname);
};

if (import.meta.main) {
	await buildWorkspace(projectRoot);
	console.log('Built playground in dist/');
}
