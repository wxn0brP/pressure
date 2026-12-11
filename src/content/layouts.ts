import { matchesGlob } from "../shared/glob";
import type { PressureContext } from "./data";
import type { Config, LayoutForMap } from "../opts";

export function inlineLayouts(content: string) {
	return [
		...content.matchAll(/<!--\s*layout\s+([^\s]+)\s*-->/g),
	].map(match => match[1]);
}

export function toArray(value: string | string[] | undefined) {
	if (!value) return [];
	return Array.isArray(value)
		? value
		: [
				value,
			];
}

export function resolveLayoutChain(
	config: Config,
	file: string,
	ctx: PressureContext,
	data: Record<string, any>,
	templateData: Record<string, any>,
) {
	const base = toArray(config.layout);
	const presets: string[] = [];

	for (const rule of config.layouts) {
		if (matchesGlob(rule.match, file)) presets.unshift(...toArray(rule.preset));
	}

	const override = ctx.layoutFor?.(file, data) ?? templateData.layout;
	const chain =
		override !== undefined
			? [
					...toArray(override),
					...base,
				]
			: [
					...presets,
					...base,
				];

	return [
		...new Set(chain),
	];
}

export function compileLayoutFor(map: LayoutForMap) {
	return (file: string) => {
		let result: string | string[] | undefined;
		for (const [pattern, layout] of Object.entries(map)) {
			if (matchesGlob(pattern, file)) result = layout;
		}
		return result;
	};
}

export function configuredLayoutFiles(config: Config) {
	return [
		...toArray(config.layout),
		...config.layouts.flatMap(rule => toArray(rule.preset)),
	];
}
