import { renderHTML } from "@wxn0brp/falcon-frame";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import {
	assetData,
	expandAssetTokens,
	normalizeUrl,
	type AssetRegistry,
} from "../shared/assets";
import { detail, info, success } from "../shared/log";
import { loadContext, readTemplateData, resolvePageData } from "./data";
import { buildHead } from "./head";
import type { BuildHooks } from "../build/hooks";
import { checkLinks, type BuiltPage } from "../site/link-check";
import { inlineLayouts, resolveLayoutChain, toArray } from "./layouts";
import { renderMarkdown } from "./markdown";
import type { Config } from "../opts";
import { getOutputPath, outputToUrl } from "./paths";
import { generateRobots, generateSitemap } from "../site/sitemap";

export interface BuildResult {
	pages: BuiltPage[];
	outputs: string[];
}

function resolveFile(
	url: string,
	pageUrl: string,
	registry: AssetRegistry,
	outputs: Map<string, string>,
) {
	const resolved = new URL(url, `https://pressure.local${pageUrl}`);
	const key = normalizeUrl(resolved.pathname);
	return registry.findFile(key) ?? outputs.get(key) ?? null;
}

function inlineAssets(
	html: string,
	pageUrl: string,
	registry: AssetRegistry,
	outputs: Map<string, string>,
) {
	html = html.replace(
		/<script\b([^>]*)src=["']([^"']+)["']([^>]*)><\/script>/g,
		(match, before: string, src: string, after: string) => {
			const file = resolveFile(src, pageUrl, registry, outputs);
			if (!file) return match;
			const content = readFileSync(file, "utf-8").replace(
				/\/\/# sourceMappingURL=.*$/gm,
				"",
			);
			const attrs = `${before} ${after}`;
			const typeMatch = attrs.match(/type=["']([^"']+)["']/);
			const typeAttr = typeMatch ? ` type="${typeMatch[1]}"` : "";
			return `<script${typeAttr}>${content}</script>`;
		},
	);

	html = html.replace(
		/<link\b(?=[^>]*rel=["']stylesheet["'])[^>]*href=["']([^"']+)["'][^>]*>/g,
		(match, href: string) => {
			const file = resolveFile(href, pageUrl, registry, outputs);
			if (!file) return match;
			return `<style>${readFileSync(file, "utf-8")}</style>`;
		},
	);

	return html;
}

function injectLiveReload(html: string) {
	const script = `<script>new EventSource("/_pressure/reload").addEventListener("reload",()=>location.reload())</script>`;
	return html.includes("</body>")
		? html.replace("</body>", `${script}</body>`)
		: `${html}${script}`;
}

interface PageInfo {
	file: string;
	content: string;
	data: Record<string, any>;
	chain: string[];
}

export async function buildHTML(
	config: Config,
	registry: AssetRegistry,
	outputs: Map<string, string>,
	hooks: BuildHooks,
	liveReload: boolean,
	writeOutput = true,
): Promise<BuiltPage[]> {
	const files = config.html.filter(
		file => config.markdown || !file.endsWith(".md"),
	);
	if (!files.length) {
		info("No HTML files found");
		return [];
	}

	const ctx = await loadContext(config);
	const ffVars: Record<string, any> = {
		...config.vars,
	};
	if (existsSync("pressure/vars.json"))
		Object.assign(
			ffVars,
			JSON.parse(readFileSync("pressure/vars.json", "utf-8")),
		);
	const layoutFiles = new Set<string>();
	const infos: PageInfo[] = [];

	for (const file of files) {
		let content: string;
		let templateData: Record<string, any>;
		if (config.markdown && file.endsWith(".md")) {
			const rendered = renderMarkdown(file, registry);
			content = rendered.html;
			templateData = rendered.data;
		} else {
			content = readFileSync(file, "utf-8");
			templateData = readTemplateData(file, content);
		}

		const data = await resolvePageData(config, ctx, file, templateData);
		const resolvedChain = resolveLayoutChain(
			config,
			file,
			ctx,
			data,
			templateData,
		);
		const chain = resolvedChain.length ? resolvedChain : toArray(ffVars.layout);
		for (const layout of [
			...chain,
			...inlineLayouts(content),
		])
			layoutFiles.add(resolve(layout));
		infos.push({
			file,
			content,
			data,
			chain,
		});
	}

	const assets = assetData(registry);
	const pages: BuiltPage[] = [];
	for (const info of infos) {
		if (layoutFiles.has(resolve(info.file))) continue;

		const output = getOutputPath(config, info.file, info.data, ctx.pathFor);
		const url = outputToUrl(config, output);
		const data: Record<string, any> = {
			...assets,
			...info.data,
			canonical: config.siteUrl
				? `${config.siteUrl.replace(/\/+$/, "")}${url}`
				: url,
		};
		if (config.head) data.head = buildHead(data);

		let html = renderHTML({
			templatePath: info.file,
			templateContent: expandAssetTokens(info.content, registry),
			data,
			FFVar: {
				...ffVars,
				layout: info.chain,
			},
		});

		if (config.singleFile) html = inlineAssets(html, url, registry, outputs);
		if (liveReload) html = injectLiveReload(html);

		if (writeOutput) {
			mkdirSync(dirname(output), {
				recursive: true,
			});
			writeFileSync(output, html);
		}

		const page: BuiltPage = {
			source: info.file,
			output,
			url,
			html,
			data,
		};
		pages.push(page);
		await hooks.afterRender?.(page);
	}

	const generated = [
		...generateSitemap(config, pages),
		...generateRobots(config),
	];
	const known = new Set<string>([
		...registry.known,
		...outputs.keys(),
		...generated.map(file => outputToUrl(config, file)),
		...pages.flatMap(page => [
			page.url,
			page.url.endsWith("/") ? page.url : `${page.url}/`,
			page.url.replace(/\/$/, ""),
		]),
	]);
	const broken = checkLinks(pages, config, known);
	await hooks.afterBuild?.(pages);

	success(`HTML Build Done (${pages.length} pages, ${broken} broken links)`);
	for (const page of pages) detail(` - ${page.source} -> ${page.output}`);
	return pages;
}

export function cleanInlineOutputs(outputs: Map<string, string>) {
	for (const file of outputs.values()) {
		if (!existsSync(file)) continue;
		rmSync(file);
		const map = `${file}.map`;
		if (existsSync(map)) rmSync(map);
		info(`Removed inlined ${file}`);
	}
}
