import { normalizeUrl } from "../shared/assets";
import { matchesGlob } from "../shared/glob";
import { warn } from "../shared/log";
import type { Config } from "../opts";

export interface BuiltPage {
	source: string;
	output: string;
	url: string;
	html: string;
	data: Record<string, any>;
}

function candidates(url: string) {
	const result = [
		url,
		url.endsWith("/") ? url : `${url}/`,
	];
	if (url.endsWith(".html")) result.push(url.slice(0, -5));
	return result;
}

export function checkLinks(
	pages: BuiltPage[],
	config: Config,
	known: Set<string>,
) {
	if (config.linkCheck === false) return 0;

	const warnings: string[] = [];
	for (const page of pages) {
		const refs = page.html.matchAll(/(?:href|src)="([^"]+)"/g);
		for (const match of refs) {
			const ref = match[1];
			if (
				!ref ||
				ref.startsWith("#") ||
				/^(?:[a-z]+:|\/\/|data:|mailto:|tel:)/i.test(ref)
			)
				continue;
			if (config.ignoreLinks.some(pattern => matchesGlob(pattern, ref)))
				continue;

			let url: string;
			try {
				const resolved = new URL(ref, `https://pressure.local${page.url}`);
				url = normalizeUrl(resolved.pathname);
			} catch (e) {
				warnings.push(`${page.source}: ${ref}`);
				continue;
			}
			if (candidates(url).some(candidate => known.has(candidate))) continue;
			warnings.push(`${page.source}: ${ref}`);
		}
	}

	for (const warning of warnings) {
		const message = `Broken local link ${warning}`;
		if (config.linkCheck === "error") throw new Error(`[PRESSURE] ${message}`);
		warn(message);
	}
	return warnings.length;
}
