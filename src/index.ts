#!/usr/bin/env bun

import { existsSync, mkdirSync } from "node:fs";
import { join, relative } from "node:path";
import { buildAssetRegistry, normalizeUrl } from "./shared/assets";
import { buildCode } from "./build/esbuild";
import { generateModules } from "./build/gen";
import { expandGlobs } from "./shared/glob";
import { buildHTML, cleanInlineOutputs } from "./content/html";
import { loadHooks } from "./build/hooks";
import { importFresh, nextImportEpoch } from "./shared/imports";
import { config, isServe } from "./opts";
import { info, success } from "./shared/log";
import { startServer } from "./dev/serve";
import { watchSources } from "./dev/watch";

async function build(writeHtml = true) {
	nextImportEpoch();
	config.html = expandGlobs(config.htmlPatterns);
	if (!existsSync(config.dir))
		mkdirSync(config.dir, {
			recursive: true,
		});

	if (config.gen) {
		if (config.gen === true) {
			const srcDir = join(process.cwd(), "src");
			const outFile = join(srcDir, "__all_modules.ts");
			generateModules(
				srcDir,
				outFile,
				config.bannedFiles || [
					"self",
					"index",
				],
			);
		} else if (existsSync(config.gen)) {
			await importFresh(config.gen);
			info("Gen script executed", config.gen);
		}
	}

	const hooks = await loadHooks(config);
	await hooks.beforeBuild?.(config);

	const metafile = await buildCode(config);
	const registry = buildAssetRegistry(config);

	const outputs = new Map<string, string>();
	const builtOutputs =
		metafile && "outputs" in metafile ? metafile.outputs : {};
	for (const file of Object.keys(builtOutputs)) {
		if (!/\.(js|css|map)$/.test(file)) continue;
		const rel = relative(config.dir, file).replace(/\\/g, "/");
		outputs.set(normalizeUrl(`/${rel}`), file);
	}

	const pages = await buildHTML(
		config,
		registry,
		outputs,
		hooks,
		isServe,
		writeHtml,
	);
	if (config.singleFile) cleanInlineOutputs(outputs);

	success("Build Done");
	return {
		registry,
		pages,
	};
}

let built = await build(!isServe);

if (isServe) {
	const server = await startServer(config, built.registry, () => built.pages);
	watchSources(
		config,
		() => built.registry,
		async () => {
			built = await build(false);
		},
		server.notify,
	);
}
