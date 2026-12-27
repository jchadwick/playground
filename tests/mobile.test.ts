import { expect, test } from 'bun:test';
import { join } from 'node:path';
import { bundleEntry, projectRoot } from '../scripts/workspace';

for (const template of ['basic', 'react', 'phaser']) {
	test(`${template} bundles shared mobile styles and Tailwind utilities`, async function() {
		const directory = `templates/${template}`;
		const files = await bundleEntry({ directory, file: join(projectRoot, directory, 'index.html') }, true);
		const styles = [...files].filter(([path]) => path.endsWith('.css'));
		const css = (await Promise.all(styles.map(([, file]) => file.text()))).join('\n');
		expect(css).toContain('.mobile-title');
		expect(css).toContain('color-scheme:dark');
		expect(css).toContain('color-scheme:light');
		expect(css).toContain('data-theme');
		expect(css).toContain('.text-subtle');
		expect(css).not.toContain('@theme');
	});
}
