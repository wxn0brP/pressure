import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { matchesGlob } from "../shared/glob";
import type { SitemapEntry } from "../opts";
import type { BuiltPage } from "./link-check";
import type { Config } from "../opts";

const DEFAULT_ROOT_ATTRS =
	'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';

function escapeXml(value: any) {
	return String(value)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&apos;");
}

function siteBase(config: Config) {
	return config.siteUrl.replace(/\/+$/, "");
}

interface BaseSitemap {
	rootAttrs: string;
	extras: Map<string, string>;
}

function readBase(file?: string): BaseSitemap {
	if (!file || !existsSync(file))
		return {
			rootAttrs: DEFAULT_ROOT_ATTRS,
			extras: new Map(),
		};

	const xml = readFileSync(file, "utf8");
	const root = xml.match(/<urlset([^>]*)>/);
	const rootAttrs = root ? root[1].trim() : DEFAULT_ROOT_ATTRS;
	const extras = new Map<string, string>();

	for (const match of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
		const block = match[1];
		const loc = block.match(/<loc>([\s\S]*?)<\/loc>/)?.[1].trim();
		if (!loc) continue;
		extras.set(loc, block.replace(/<loc>[\s\S]*?<\/loc>/, "").trim());
	}

	return {
		rootAttrs,
		extras,
	};
}

function buildExtras(entry: SitemapEntry, site: string) {
	const lines: string[] = [];
	if (entry.changefreq)
		lines.push(`<changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
	if (entry.priority !== undefined)
		lines.push(`<priority>${escapeXml(entry.priority)}</priority>`);
	if (entry.lastmod)
		lines.push(`<lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
	for (const alt of entry.alternates ?? []) {
		const href = /^https?:\/\//i.test(alt.href)
			? alt.href
			: site + (alt.href.startsWith("/") ? alt.href : `/${alt.href}`);
		lines.push(
			`<xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(href)}"/>`,
		);
	}
	return lines.length ? `\n\t\t${lines.join("\n\t\t")}` : "";
}

function renderUrl(loc: string, extras: string) {
	const tail = extras.startsWith("\n") ? extras : `\n\t\t${extras}`;
	return `\t<url>\n\t\t<loc>${escapeXml(loc)}</loc>${tail}\n\t</url>`;
}

export function generateSitemap(config: Config, pages: BuiltPage[]) {
	const opts = config.sitemap;
	if (!opts) return [];
	if (!config.siteUrl)
		throw new Error("[PRESSURE] sitemap requires siteUrl to be set");
	const base = readBase(opts.from);
	const site = siteBase(config);
	const entries = new Map<string, string>();

	for (const page of pages) {
		if (opts.exclude?.some(pattern => matchesGlob(pattern, page.url))) continue;
		if (
			opts.include?.length &&
			!opts.include.some(pattern => matchesGlob(pattern, page.url))
		)
			continue;

		const loc = site + page.url;
		const alternates =
			opts.alternates?.[page.url] ??
			opts.alternates?.[page.url.replace(/\/$/, "")] ??
			page.data.alternates;
		entries.set(
			loc,
			base.extras.get(loc) ??
				buildExtras(
					{
						loc,
						changefreq: page.data.changefreq ?? opts.defaults?.changefreq,
						priority: page.data.priority ?? opts.defaults?.priority,
						lastmod: page.data.lastmod ?? opts.defaults?.lastmod,
						alternates,
					},
					site,
				),
		);
	}

	for (const custom of opts.entries ?? []) {
		const loc = /^https?:\/\//.test(custom.loc)
			? custom.loc
			: site + custom.loc;
		entries.set(loc, base.extras.get(loc) ?? buildExtras(custom, site));
	}

	const needsXhtml =
		!base.rootAttrs.includes("xmlns:xhtml") &&
		[
			...entries.values(),
		].some(extras => extras.includes("xhtml:link"));
	const rootAttrs = needsXhtml
		? `${base.rootAttrs} xmlns:xhtml="http://www.w3.org/1999/xhtml"`
		: base.rootAttrs;

	const ordered = new Map<string, string>();
	for (const loc of base.extras.keys())
		if (entries.has(loc)) ordered.set(loc, entries.get(loc) as string);
	for (const [loc, extras] of entries)
		if (!ordered.has(loc)) ordered.set(loc, extras);

	const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset ${rootAttrs}>\n${[
		...ordered,
	]
		.map(([loc, extras]) => renderUrl(loc, extras))
		.join("\n")}\n</urlset>\n`;

	const out = opts.out ?? join(config.dir, "sitemap.xml");
	mkdirSync(dirname(out), {
		recursive: true,
	});
	writeFileSync(out, xml);
	return [
		out,
	];
}

export function generateRobots(config: Config) {
	const opts = config.robots;
	if (!opts) return [];

	let base = "";
	if (opts.from && existsSync(opts.from)) {
		base = readFileSync(opts.from, "utf8");
		base = opts.groups?.length
			? base.replace(
					/^(?:User-agent|Allow|Disallow|Crawl-delay|Sitemap):.*\r?\n?/gm,
					"",
				)
			: base.replace(/^Sitemap:.*\r?\n?/gm, "");
	}

	const blocks: string[] = [];
	for (const group of opts.groups ?? []) {
		const agents = Array.isArray(group.userAgent)
			? group.userAgent
			: [
					group.userAgent,
				];
		const lines = agents.map(agent => `User-agent: ${agent}`);
		for (const allow of group.allow ?? []) lines.push(`Allow: ${allow}`);
		for (const disallow of group.disallow ?? [])
			lines.push(`Disallow: ${disallow}`);
		if (group.crawlDelay !== undefined)
			lines.push(`Crawl-delay: ${group.crawlDelay}`);
		blocks.push(lines.join("\n"));
	}
	if (opts.lines?.length) blocks.push(opts.lines.join("\n"));

	const sitemap =
		opts.sitemap === false
			? null
			: (opts.sitemap ??
				(config.siteUrl ? `${siteBase(config)}/sitemap.xml` : null));
	if (sitemap) blocks.push(`Sitemap: ${sitemap}`);

	const content = `${[
		base.trim(),
		...blocks,
	]
		.filter(Boolean)
		.join("\n\n")}\n`;
	const out = opts.out ?? join(config.dir, "robots.txt");
	mkdirSync(dirname(out), {
		recursive: true,
	});
	writeFileSync(out, content);
	return [
		out,
	];
}
