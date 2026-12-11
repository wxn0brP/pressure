import { resolve } from "node:path";

let epoch = 0;

export function nextImportEpoch() {
	epoch++;
}

export function importFresh<T = any>(file: string): Promise<T> {
	const absolute = resolve(file).replace(/\\/g, "/");
	return import(`${absolute}?pressure=${epoch}`) as Promise<T>;
}
