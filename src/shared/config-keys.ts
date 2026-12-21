export const SECTION_KEYS = {
	build: [
		"dir",
		"entryPoints",
		"external",
		"minify",
		"split",
		"jsx",
		"singleFile",
		"define",
		"defineFile",
		"gen",
		"bannedFiles",
		"hooks",
	],
	content: [
		"html",
		"htmlPath",
		"dataDir",
		"markdown",
		"layout",
		"layouts",
		"pathFor",
		"layoutFor",
		"vars",
		"head",
	],
	dev: [
		"port",
	],
	site: [
		"siteUrl",
		"sitemap",
		"robots",
		"linkCheck",
		"ignoreLinks",
	],
} as const;

export type SectionName = keyof typeof SECTION_KEYS;

export const SECTION_NAMES = Object.keys(SECTION_KEYS) as SectionName[];
export const ROOT_KEYS: readonly string[] = [
	"assets",
];

const keyToSection = new Map<string, SectionName>();
for (const section of SECTION_NAMES) {
	for (const key of SECTION_KEYS[section]) keyToSection.set(key, section);
}

export function sectionOf(key: string): SectionName | undefined {
	return keyToSection.get(key);
}
