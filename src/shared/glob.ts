import { existsSync, readdirSync } from "fs";
import { join, relative } from "path";
import picomatch from "picomatch";

export function expandGlobs(patterns: string[]) {
	const result: string[] = [];

	for (const pattern of patterns) {
		if (!pattern.includes("*") && !pattern.includes("?")) {
			result.push(pattern);
			continue;
		}

		const parts = pattern.split("/");
		let baseDir = ".";
		for (let i = 0; i < parts.length; i++) {
			if (parts[i].includes("*") || parts[i].includes("?")) break;
			baseDir = parts.slice(0, i + 1).join("/");
		}

		if (!existsSync(baseDir)) continue;

		const matcher = picomatch(pattern);
		const entries = readdirSync(baseDir, {
			recursive: true,
			withFileTypes: true,
		});

		for (const entry of entries) {
			if (!entry.isFile()) continue;
			const fullPath = join(entry.parentPath, entry.name).replace(/\\/g, "/");
			if (matcher(fullPath)) result.push(fullPath);
		}
	}

	return result;
}

export function matchesGlob(pattern: string, file: string) {
	return picomatch(pattern)(file.replace(/\\/g, "/"));
}

export function listFiles(dir: string, pattern = "**/*") {
	if (!existsSync(dir)) return [];

	const matcher = picomatch(pattern);
	const entries = readdirSync(dir, {
		recursive: true,
		withFileTypes: true,
	});

	const result: string[] = [];
	for (const entry of entries) {
		if (!entry.isFile()) continue;
		const fullPath = join(entry.parentPath, entry.name).replace(/\\/g, "/");
		const rel = relative(dir, fullPath).replace(/\\/g, "/");
		if (matcher(rel)) result.push(fullPath);
	}
	return result;
}
