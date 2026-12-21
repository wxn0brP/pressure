import { styleText } from "node:util";

const prefix = styleText(
	[
		"bold",
		"cyan",
	],
	"[PRESSURE]",
);

export function info(message: string, ...args: unknown[]) {
	console.log(prefix, message, ...args);
}

export function success(message: string, ...args: unknown[]) {
	console.log(prefix, styleText("green", message), ...args);
}

export function warn(message: string, ...args: unknown[]) {
	console.warn(prefix, styleText("yellow", message), ...args);
}

export function error(message: string, ...args: unknown[]) {
	console.error(prefix, styleText("red", message), ...args);
}

export function detail(message: string) {
	console.log(styleText("gray", message));
}
