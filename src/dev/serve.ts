import { FalconFrame } from "@wxn0brp/falcon-frame";
import { existsSync } from "node:fs";
import { normalizeUrl, type AssetRegistry } from "../shared/assets";
import { success } from "../shared/log";
import type { BuiltPage } from "../site/link-check";
import type { Config } from "../opts";

export interface DevServer {
	port: number;
	notify(): void;
	close(): void;
}

function pageUrls(url: string) {
	const clean = url.endsWith("/") ? url.slice(0, -1) : url;
	const urls = [
		url,
		clean,
		`${clean}/`,
	];
	urls.push(url === "/" ? "/index.html" : `${clean}.html`);
	if (url !== "/") urls.push(`${clean}/index.html`);
	return new Set(urls);
}

export async function startServer(
	config: Config,
	registry: AssetRegistry,
	getPages: () => BuiltPage[],
) {
	const app = new FalconFrame({
		loggerOpts: {
			transports: [],
		},
	});
	const reload = app.sse("/_pressure/reload", () => {});

	app.use((req, res, next) => {
		const path = new URL(req.path, "https://pressure.local").pathname;
		const page = getPages().find(page => pageUrls(page.url).has(path));
		if (!page) return next();
		res.ct("text/html; charset=utf-8");
		return res.end(page.html);
	});

	const groups = new Map<string, string[]>();
	for (const root of registry.roots) {
		const url = normalizeUrl(root.url);
		if (!existsSync(root.dir)) continue;
		const dirs = groups.get(url) ?? [];
		dirs.push(root.dir);
		groups.set(url, dirs);
	}

	const outputRoots = groups.get("/") ?? [];
	groups.delete("/");
	app.static("/", config.dir, {
		roots: outputRoots,
		notRenderHtml: true,
		errorIfDirNotFound: false,
		etag: false,
	});

	for (const [url, dirs] of groups) {
		const [main, ...extra] = dirs;
		app.static(url, main, {
			roots: extra,
			notRenderHtml: true,
			etag: false,
		});
	}

	const server = await new Promise<any>(done => {
		const instance = app.listen(config.port, () => done(instance));
	});
	success(`Dev server on http://localhost:${config.port}`);

	return {
		port: config.port,
		notify: () => reload.sendEventAll("reload", Date.now()),
		close: () => server.close(),
	} satisfies DevServer;
}
