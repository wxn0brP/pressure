import { join, relative, resolve } from "node:path";
import { matchesGlob } from "../shared/glob";
import type { Config, PathForMap } from "../opts";

export function defaultOutputPath(config: Config, file: string) {
	const [from, to] = config.htmlPath.split(":");
	const rel = relative(resolve(from), resolve(file)).replace(/\\/g, "/");
	return join(to, rel).replace(/\\/g, "/");
}

export function compilePathFor(map: PathForMap, config: Config) {
	const [from] = config.htmlPath.split(":");
	return (file: string) => {
		let target: string | undefined;
		for (const [pattern, to] of Object.entries(map)) {
			if (matchesGlob(pattern, file)) target = to;
		}
		if (!target) return undefined;
		const rel = relative(resolve(from), resolve(file))
			.replace(/\\/g, "/")
			.replace(/\.[^.]+$/, "");
		const parts = rel.split("/");
		return target
			.replaceAll("{path}", rel)
			.replaceAll("{name}", parts.at(-1) ?? "")
			.replaceAll("{dir}", parts.slice(0, -1).join("/"));
	};
}

export function getOutputPath(
	config: Config,
	file: string,
	data: Record<string, any>,
	pathFor?: (
		file: string,
		data: Record<string, any>,
		defaultPath: string,
	) => string | undefined,
) {
	const defaultPath = defaultOutputPath(config, file);
	const result = pathFor?.(file, data, defaultPath) || defaultPath;
	return file.endsWith(".md") ? result.replace(/\.md$/, ".html") : result;
}

export function outputToUrl(config: Config, output: string) {
	const rel = relative(config.dir, output).replace(/\\/g, "/");
	if (rel === "index.html") return "/";
	if (rel.endsWith("/index.html"))
		return `/${rel.slice(0, -"index.html".length)}`;
	return `/${rel.replace(/\.html$/, "")}`;
}
