import { relative } from "node:path";
import { detail, info } from "./log";
import { listFiles } from "./glob";
import type { AssetRoot, Config } from "../opts";

export interface AssetEntry {
	url: string;
	file: string;
}

export interface AssetRegistry {
	roots: Required<AssetRoot>[];
	entries: AssetEntry[];
	known: Set<string>;
	find(url: string): AssetEntry | null;
	findFile(url: string): string | null;
}

export function assetData(registry: AssetRegistry) {
	const data: Record<string, any> = {};
	for (const entry of registry.entries) {
		const path = entry.url.replace(/^\/+/, "");
		const names = new Set([
			path,
			path.split("/").at(-1) ?? "",
		]);
		for (const name of names) {
			if (!name) continue;
			const parts = `asset ${name}`.split(".");
			let node = data;
			for (let i = 0; i < parts.length - 1; i++) {
				node[parts[i]] ??= {};
				node = node[parts[i]];
			}
			node[parts.at(-1) as string] = entry.url;
		}
	}
	return data;
}

export function expandAssetTokens(content: string, registry: AssetRegistry) {
	return content.replace(/{{\s*asset\s+([^}]+?)\s*}}/g, (_, raw: string) => {
		const name = raw.trim().replace(/^["']|["']$/g, "");
		return registry.find(name)?.url ?? normalizeUrl(name);
	});
}

export function normalizeUrl(url: string) {
	let clean = url.split(/[?#]/)[0];
	try {
		clean = decodeURIComponent(clean);
	} catch (e) {
		/* keep raw url */
	}
	return `/${clean.replace(/^\/+/, "")}`;
}

function joinUrl(prefix: string, rel: string) {
	const base = prefix.replace(/\/+$/, "");
	return normalizeUrl(`${base}/${rel}`);
}

export function buildAssetRegistry(config: Config): AssetRegistry {
	const roots: Required<AssetRoot>[] = config.assets.map(asset => {
		const root =
			typeof asset === "string"
				? {
						dir: asset,
					}
				: asset;
		return {
			dir: root.dir,
			url: root.url ?? "/",
			glob: root.glob ?? "**/*",
		};
	});

	const entries: AssetEntry[] = [];
	const known = new Set<string>();

	for (const root of roots) {
		for (const file of listFiles(root.dir, root.glob)) {
			const rel = relative(root.dir, file).replace(/\\/g, "/");
			const url = joinUrl(root.url, rel);
			entries.push({
				url,
				file,
			});
			known.add(url);
		}
	}

	info(`Asset roots registered ${roots.length}`);
	for (const root of roots) detail(` - ${root.dir} -> ${root.url}`);

	const find = (url: string) => {
		const key = normalizeUrl(url);
		const name = key.replace(/^\/+/, "");
		return (
			entries.find(entry => entry.url === key) ??
			entries.find(
				entry =>
					entry.url.endsWith(`/${name}`) || entry.file.endsWith(`/${name}`),
			) ??
			null
		);
	};
	return {
		roots,
		entries,
		known,
		find,
		findFile: (url: string) => find(url)?.file ?? null,
	};
}
