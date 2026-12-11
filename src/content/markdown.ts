import { readFileSync } from "node:fs";
import { marked } from "marked";
import { expandAssetTokens, type AssetRegistry } from "../shared/assets";
import { readTemplateData } from "./data";

export function renderMarkdown(file: string, registry?: AssetRegistry) {
	let source = readFileSync(file, "utf-8");
	if (registry) source = expandAssetTokens(source, registry);
	const frontmatter = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	let data: Record<string, any> = {};
	let body = source;

	if (frontmatter) {
		data = Bun.YAML.parse(frontmatter[1]) ?? {};
		body = source.slice(frontmatter[0].length);
	}

	const html = marked.parse(body, {
		async: false,
	}) as string;
	return {
		html,
		data: {
			...data,
			...readTemplateData(file, body),
		},
	};
}
