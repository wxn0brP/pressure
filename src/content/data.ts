import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { importFresh } from "../shared/imports";
import { compileLayoutFor } from "./layouts";
import type { Config } from "../opts";
import { compilePathFor } from "./paths";

export interface PressureContext {
	data: Record<string, any>;
	pathFor?: (
		file: string,
		data: Record<string, any>,
		defaultPath: string,
	) => string | undefined;
	layoutFor?: (
		file: string,
		data: Record<string, any>,
	) => string | string[] | undefined;
}

export function readTemplateData(file: string, content?: string) {
	if (!existsSync(file)) return {};
	const source = content ?? readFileSync(file, "utf-8");
	const data: Record<string, any> = {};

	for (const match of source.matchAll(/<!--\s*data-file\s+([^\s]+)\s*-->/g)) {
		const name = match[1];
		if (
			!name ||
			name.startsWith("/") ||
			name.includes("\\") ||
			name.includes("\0") ||
			name.split("/").includes("..")
		)
			continue;
		const candidate = join(dirname(file), name);
		if (!existsSync(candidate)) continue;
		try {
			const parsed = JSON.parse(readFileSync(candidate, "utf-8"));
			if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
				Object.assign(data, parsed);
		} catch (e) {
			/* invalid data file */
		}
	}

	const match = source.match(/<!--\s*data\s*(\{[\s\S]*?\})\s*-->/);
	if (match) {
		try {
			Object.assign(data, JSON.parse(match[1]));
		} catch (e) {
			/* invalid template data */
		}
	}
	return data;
}

export async function loadContext(config: Config): Promise<PressureContext> {
	const data: Record<string, any> = {};
	let mod: Record<string, any> | null = null;

	if (existsSync("pressure/html.json"))
		Object.assign(
			data,
			JSON.parse(readFileSync("pressure/html.json", "utf-8")),
		);

	if (existsSync("pressure/html.ts")) {
		mod = await importFresh("pressure/html.ts");
		Object.assign(data, mod.data ?? {});
	}

	return {
		data,
		pathFor:
			typeof mod?.pathFor === "function"
				? mod.pathFor
				: compilePathFor(config.pathFor, config),
		layoutFor:
			typeof mod?.layoutFor === "function"
				? mod.layoutFor
				: compileLayoutFor(config.layoutFor),
	};
}

export async function resolvePageData(
	config: Config,
	ctx: PressureContext,
	file: string,
	templateData: Record<string, any>,
) {
	const data: Record<string, any> = {
		...ctx.data,
	};
	const [from] = config.htmlPath.split(":");
	const rel = relative(from, file)
		.replace(/\\/g, "/")
		.replace(/\.[^.]+$/, "");
	const segments = rel.split("/").filter(Boolean);

	for (let i = 1; i <= segments.length; i++) {
		const base = join(config.dataDir, segments.slice(0, i).join("/"));
		for (const ext of [
			".json",
			".ts",
		]) {
			const candidate = base + ext;
			if (!existsSync(candidate)) continue;
			if (ext === ".json") {
				Object.assign(data, JSON.parse(readFileSync(candidate, "utf-8")));
			} else {
				const mod = await importFresh(candidate);
				Object.assign(data, mod.data ?? mod.default ?? {});
			}
		}
	}

	Object.assign(data, templateData);
	return data;
}
