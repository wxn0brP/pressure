import esbuild from "esbuild";
import stylePlugin from "esbuild-style-plugin";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { Config } from "../opts";
import { info, success } from "../shared/log";
import { resolveDefines } from "./define";

export async function buildCode(config: Config) {
	const { entryPoints, dir, external, singleFile, minify, split, jsx } = config;
	if (!entryPoints.length) return info("No entryPoints found");

	const define = await resolveDefines(config);

	const buildOptions: esbuild.BuildOptions = {
		entryPoints,
		outdir: dir,
		format: "esm",
		target: "es2022",
		bundle: true,
		sourcemap: true,
		external,
		splitting: !singleFile && (split ?? true),
		minify,
		metafile: true,
		define: define && Object.keys(define).length ? define : undefined,
		plugins: [
			stylePlugin({
				renderOptions: {
					sassOptions: {
						silenceDeprecations: [
							"legacy-js-api",
						],
						style: "compressed",
					},
				},
			}),
		],
	};

	if (jsx) {
		const shimPath = join(
			dirname(fileURLToPath(import.meta.url)),
			"..",
			"..",
			"vhtml-shim.js",
		);
		buildOptions.jsxFactory = "h";
		buildOptions.jsxFragment = "Fragment";
		buildOptions.inject = [
			shimPath,
		];
	}

	const result = await esbuild.build(buildOptions);

	success("entryPoints built", entryPoints);
	return result.metafile;
}
