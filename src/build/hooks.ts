import { existsSync } from "node:fs";
import { importFresh } from "../shared/imports";
import type { BuiltPage } from "../site/link-check";
import type { Config } from "../opts";

export interface BuildHooks {
	beforeBuild?: (config: Config) => void | Promise<void>;
	afterRender?: (page: BuiltPage) => void | Promise<void>;
	afterBuild?: (pages: BuiltPage[]) => void | Promise<void>;
}

export async function loadHooks(config: Config): Promise<BuildHooks> {
	if (!existsSync(config.hooks)) return {};
	const mod = await importFresh(config.hooks);
	return {
		beforeBuild: mod.beforeBuild,
		afterRender: mod.afterRender,
		afterBuild: mod.afterBuild,
	};
}
