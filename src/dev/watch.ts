import { existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { AssetRegistry } from "../shared/assets";
import { expandGlobs, listFiles } from "../shared/glob";
import { info } from "../shared/log";
import { configuredLayoutFiles } from "../content/layouts";
import type { Config } from "../opts";

function snapshot(files: string[]) {
	const result = new Map<string, number>();
	for (const file of files) {
		try {
			result.set(file, statSync(file).mtimeMs);
		} catch (e) {
			/* file disappeared */
		}
	}
	return result;
}

export function watchSources(
	config: Config,
	getRegistry: () => AssetRegistry,
	rebuild: () => Promise<void>,
	onReload: () => void,
) {
	let assetFiles: string[] = [];
	let lastAssetScan = 0;

	const collect = () => {
		const files = new Set<string>([
			...config.html,
			...expandGlobs(config.htmlPatterns),
		]);

		for (const layout of configuredLayoutFiles(config)) files.add(layout);
		for (const entry of config.entryPoints) files.add(entry);
		for (const file of [
			"pressure/html.json",
			"pressure/html.ts",
			"pressure/vars.json",
			config.hooks,
		]) {
			if (existsSync(file)) files.add(file);
		}
		if (existsSync(config.dataDir))
			listFiles(config.dataDir).forEach(file => files.add(file));

		const registry = getRegistry();
		for (const entry of registry.entries) files.add(entry.file);

		const now = Date.now();
		if (now - lastAssetScan > 2000) {
			assetFiles = registry.roots.flatMap(root => listFiles(root.dir));
			lastAssetScan = now;
		}
		for (const file of assetFiles) files.add(file);

		for (const entry of config.entryPoints) {
			const dir = dirname(entry);
			if (existsSync(dir))
				listFiles(dir, "**/*.{ts,tsx,js,jsx,scss,sass,css}").forEach(file =>
					files.add(file),
				);
		}

		return [
			...files,
		].map(file => resolve(file));
	};

	let previous = snapshot(collect());
	let busy = false;

	const timer = setInterval(async () => {
		if (busy) return;
		const current = snapshot(collect());
		const changed =
			current.size !== previous.size ||
			[
				...current,
			].some(([file, mtime]) => previous.get(file) !== mtime);

		if (!changed) return;
		previous = current;
		busy = true;
		try {
			info("Change detected, rebuilding");
			await rebuild();
			onReload();
		} finally {
			busy = false;
		}
	}, 400);

	return () => clearInterval(timer);
}
