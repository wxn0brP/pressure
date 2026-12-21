import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { sectionOf } from "./shared/config-keys";
import { expandGlobs } from "./shared/glob";
import { error } from "./shared/log";

if (process.argv[2] === "migrate") {
	const { runMigrate } = await import("./migrate");
	await runMigrate(process.argv.slice(3));
	process.exit(process.exitCode ?? 0);
}

export interface LayoutRule {
	match: string;
	preset: string | string[];
}

export type PathForMap = Record<string, string>;
export type LayoutForMap = Record<string, string | string[]>;

export interface AssetRoot {
	dir: string;
	url?: string;
	glob?: string;
}

export type LinkCheckMode = "warn" | "error" | false;

export interface SitemapAlternate {
	hreflang: string;
	href: string;
}

export interface SitemapEntry {
	loc: string;
	changefreq?: string;
	priority?: number | string;
	lastmod?: string;
	alternates?: SitemapAlternate[];
}

export interface SitemapOptions {
	from?: string;
	out?: string;
	include?: string[];
	exclude?: string[];
	defaults?: {
		changefreq?: string;
		priority?: number | string;
		lastmod?: string;
	};
	alternates?: Record<string, SitemapAlternate[]>;
	entries?: SitemapEntry[];
}

export interface RobotsGroup {
	userAgent: string | string[];
	allow?: string[];
	disallow?: string[];
	crawlDelay?: number;
}

export interface RobotsOptions {
	from?: string;
	out?: string;
	groups?: RobotsGroup[];
	lines?: string[];
	sitemap?: string | false;
}

export interface ConfigFile {
	build?: Partial<Config>;
	content?: Partial<Config>;
	dev?: Partial<Config>;
	site?: Partial<Config>;
	assets?: Config["assets"];
}

export interface Config {
	dir: string;
	entryPoints: string[];
	external: string[];
	html: string[];
	htmlPatterns: string[];
	htmlPath: string;
	assets: (string | AssetRoot)[];
	singleFile: boolean;
	minify: boolean;
	split: boolean;
	jsx: boolean;
	gen: boolean | string;
	bannedFiles: string[];
	vars: Record<string, any>;
	layout: string | string[];
	layouts: LayoutRule[];
	pathFor: PathForMap;
	layoutFor: LayoutForMap;
	dataDir: string;
	siteUrl: string;
	head: boolean;
	sitemap: false | SitemapOptions;
	robots: false | RobotsOptions;
	linkCheck: LinkCheckMode;
	ignoreLinks: string[];
	port: number;
	markdown: boolean;
	hooks: string;
	define: Record<string, string>;
	defineFile?: string;
}

const argv = process.argv.slice(2);
const normalizedArgv: string[] = [];
for (let i = 0; i < argv.length; i++) {
	const arg = argv[i];
	normalizedArgv.push(arg);
	if (
		(arg === "-g" || arg === "--gen") &&
		(i + 1 >= argv.length || argv[i + 1].startsWith("-"))
	)
		normalizedArgv.push("true");
}

const { values, positionals } = parseArgs({
	args: normalizedArgv,
	options: {
		help: {
			type: "boolean",
			default: false,
			short: "h",
		},
		version: {
			type: "boolean",
			default: false,
			short: "v",
		},
		dir: {
			type: "string",
			short: "d",
		},
		entry: {
			type: "string",
			short: "s",
		},
		external: {
			type: "string",
			short: "e",
		},
		html: {
			type: "string",
			short: "i",
		},
		hp: {
			type: "string",
		},
		assets: {
			type: "string",
			short: "a",
		},
		layout: {
			type: "string",
		},
		"data-dir": {
			type: "string",
		},
		"site-url": {
			type: "string",
		},
		"link-check": {
			type: "string",
		},
		"ignore-links": {
			type: "string",
		},
		sitemap: {
			type: "boolean",
			default: false,
		},
		"no-sitemap": {
			type: "boolean",
			default: false,
		},
		robots: {
			type: "boolean",
			default: false,
		},
		"no-robots": {
			type: "boolean",
			default: false,
		},
		head: {
			type: "boolean",
			default: false,
		},
		"no-head": {
			type: "boolean",
			default: false,
		},
		markdown: {
			type: "boolean",
			default: false,
		},
		"no-markdown": {
			type: "boolean",
			default: false,
		},
		serve: {
			type: "boolean",
			default: false,
		},
		"no-serve": {
			type: "boolean",
			default: false,
		},
		port: {
			type: "string",
		},
		hooks: {
			type: "string",
		},
		workflow: {
			type: "boolean",
			default: false,
		},
		"single-file": {
			type: "boolean",
			default: false,
		},
		minify: {
			type: "boolean",
			default: false,
		},
		"no-minify": {
			type: "boolean",
			default: false,
		},
		split: {
			type: "boolean",
			default: false,
		},
		"no-split": {
			type: "boolean",
			default: false,
		},
		jsx: {
			type: "boolean",
			default: false,
		},
		gen: {
			type: "string",
			short: "g",
		},
		"banned-files": {
			type: "string",
		},
		define: {
			type: "string",
		},
		"define-file": {
			type: "string",
		},
		"config-file": {
			type: "string",
			short: "f",
			default: "pressure.json",
		},
	},
	allowPositionals: true,
	allowNegatives: true,
});

const isDev = positionals.includes("dev");
export const isServe = values["no-serve"] ? false : isDev || values.serve;

if (values.help) {
	await import("./help");
	process.exit(0);
}

if (values.version) {
	console.log(require("../package.json").version);
	process.exit(0);
}

function normalizeConfig(raw: ConfigFile): Partial<Config> {
	const result: Record<string, any> = {};
	for (const domain of [
		raw.build,
		raw.content,
		raw.dev,
		raw.site,
	]) {
		if (domain && typeof domain === "object" && !Array.isArray(domain))
			Object.assign(result, domain);
	}
	if (raw.assets !== undefined) result.assets = raw.assets;
	return result as Partial<Config>;
}

let configFile: Partial<Config> = {};

if (existsSync(values["config-file"])) {
	const raw: ConfigFile =
		JSON.parse(readFileSync(values["config-file"], "utf-8")) || {};
	const legacyKeys = Object.keys(raw).filter(key => sectionOf(key));
	if (legacyKeys.length) {
		error(
			`Legacy flat config keys are no longer supported: ${legacyKeys.join(", ")}`,
		);
		error(
			`Run \`pressure migrate ${values["config-file"]}\` to update your config.`,
		);
		process.exit(1);
	}
	configFile = normalizeConfig(raw);
}

const htmlPatterns = values.html
	? values.html.split(",").filter(Boolean)
	: configFile.html || [
			"public/index.html",
		];

export const config: Config = {
	dir: values.dir || configFile.dir || "dist",
	entryPoints: configFile.entryPoints || [
		"src/index.ts",
	],
	external: configFile.external || [],
	html: htmlPatterns,
	htmlPatterns,
	htmlPath: values.hp || configFile.htmlPath || "public:dist",
	assets: configFile.assets || [],
	singleFile: values["single-file"] || configFile.singleFile || false,
	minify: values["no-minify"]
		? false
		: values.minify || (configFile.minify ?? true),
	split: values["no-split"]
		? false
		: values.split || (configFile.split ?? true),
	jsx: values.jsx || configFile.jsx || false,
	gen: parseGen(values.gen) ?? configFile.gen ?? false,
	bannedFiles: values["banned-files"]
		? values["banned-files"].split(",").filter(Boolean)
		: configFile.bannedFiles || [
				"self",
				"index",
			],
	vars: configFile.vars || {},
	layout: values.layout
		? values.layout.split(",").filter(Boolean)
		: configFile.layout || [],
	layouts: configFile.layouts || [],
	pathFor: configFile.pathFor || {},
	layoutFor: configFile.layoutFor || {},
	dataDir: values["data-dir"] || configFile.dataDir || "pressure/data",
	siteUrl: values["site-url"] || configFile.siteUrl || "",
	head: values["no-head"] ? false : values.head || (configFile.head ?? true),
	sitemap: values["no-sitemap"]
		? (false as const)
		: normalizeSitemap(values.sitemap || configFile.sitemap),
	robots: values["no-robots"]
		? (false as const)
		: normalizeRobots(values.robots || configFile.robots),
	linkCheck:
		parseLinkCheck(values["link-check"]) ?? configFile.linkCheck ?? "warn",
	ignoreLinks: values["ignore-links"]
		? values["ignore-links"].split(",").filter(Boolean)
		: configFile.ignoreLinks || [],
	port: Number(values.port) || configFile.port || 3000,
	markdown: values["no-markdown"]
		? false
		: values.markdown || configFile.markdown || false,
	hooks: values.hooks || configFile.hooks || "pressure/hooks.ts",
	define: {
		...(configFile.define || {}),
		...parseDefines(values.define),
	},
	defineFile: values["define-file"] || configFile.defineFile,
};

function normalizeSitemap(value: boolean | SitemapOptions | undefined) {
	if (!value) return false as const;
	return value === true ? {} : value;
}

function normalizeRobots(value: boolean | RobotsOptions | undefined) {
	if (!value) return false as const;
	return value === true ? {} : value;
}

function parseGen(raw?: string): boolean | string | undefined {
	if (!raw) return undefined;
	if (raw === "true" || raw === "1") return true;
	if (raw === "false" || raw === "0") return false;
	return raw;
}

function parseLinkCheck(raw?: string): LinkCheckMode | undefined {
	if (!raw) return undefined;
	if (raw === "off" || raw === "none" || raw === "false") return false;
	if (raw === "error") return "error";
	return "warn";
}

function parseDefines(raw?: string) {
	const result: Record<string, string> = {};
	if (!raw) return result;
	for (const pair of raw.split(",").filter(Boolean)) {
		const sep = pair.indexOf("=");
		if (sep === -1) continue;
		result[pair.slice(0, sep).trim()] = pair.slice(sep + 1).trim();
	}
	return result;
}

config.html = expandGlobs(config.htmlPatterns);

if (values.entry) config.entryPoints = values.entry.split(",").filter(Boolean);
if (values.external)
	config.external = values.external.split(",").filter(Boolean);
if (values.assets) config.assets = values.assets.split(",").filter(Boolean);

if (values.workflow) writeFileSync("pressure-out-dir.log", config.dir);
