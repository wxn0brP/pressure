import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT_KEYS, SECTION_NAMES, sectionOf } from "./shared/config-keys";
import { detail, error, info, success, warn } from "./shared/log";

type AnyRecord = Record<string, any>;

export interface MigrateResult {
	config: AnyRecord;
	moved: string[];
	conflicts: string[];
	unknown: string[];
}

function isPlainObject(value: unknown): value is AnyRecord {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function migrateConfig(raw: AnyRecord): MigrateResult {
	const config: AnyRecord = {};
	const moved: string[] = [];
	const conflicts: string[] = [];
	const unknown: string[] = [];

	for (const section of SECTION_NAMES) {
		const value = raw[section];
		if (value === undefined) {
			config[section] = {};
			continue;
		}
		if (!isPlainObject(value)) {
			config[section] = value;
			unknown.push(`${section} (expected an object, left as is)`);
		} else
			config[section] = {
				...value,
			};
	}

	for (const key of Object.keys(raw)) {
		const section = sectionOf(key);
		if (!section) continue;
		if (!isPlainObject(config[section])) {
			unknown.push(`${key} (cannot move into a non-object ${section})`);
			continue;
		}
		if (key in config[section]) {
			conflicts.push(`${section}.${key}`);
			continue;
		}
		config[section][key] = raw[key];
		moved.push(`${key} -> ${section}.${key}`);
	}

	for (const key of Object.keys(raw)) {
		if (sectionOf(key) || (SECTION_NAMES as string[]).includes(key)) continue;
		config[key] = raw[key];
		if (!ROOT_KEYS.includes(key)) unknown.push(key);
	}

	for (const section of SECTION_NAMES)
		if (isPlainObject(config[section]) && !Object.keys(config[section]).length)
			delete config[section];

	const ordered: AnyRecord = {};
	for (const section of SECTION_NAMES)
		if (section in config) ordered[section] = config[section];
	for (const key of Object.keys(config))
		if (!(key in ordered)) ordered[key] = config[key];

	return {
		config: ordered,
		moved,
		conflicts,
		unknown,
	};
}

function detectIndent(source: string): string {
	const match = source.match(/\n([ \t]+)\S/);
	if (!match) return "\t";
	return match[1].startsWith("\t") ? "\t" : " ".repeat(match[1].length);
}

function printHelp() {
	console.log(
		`
Usage: pressure migrate [file] [options]

Rewrite a pressure.json that uses flat keys into the sectioned schema.

Arguments:
    [file]                 Config file (default pressure.json)

Options:
    -f, --config-file      Config file to migrate
    -o, --out              Write the result to a different file
    --stdout               Print the result instead of writing it
    -h, --help             Show this help message
`.trim(),
	);
}

export async function runMigrate(args: string[]) {
	let configFile = "pressure.json";
	let out: string | undefined;
	let toStdout = false;

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];
		if (arg === "-h" || arg === "--help") {
			printHelp();
			return;
		}
		if (arg === "--stdout") {
			toStdout = true;
			continue;
		}
		if (
			arg === "-f" ||
			arg === "--config-file" ||
			arg === "-o" ||
			arg === "--out"
		) {
			const value = args[++i];
			if (!value) {
				error(`Missing value for ${arg}`);
				process.exitCode = 1;
				return;
			}
			if (arg === "-f" || arg === "--config-file") configFile = value;
			else out = value;
			continue;
		}
		if (!arg.startsWith("-")) {
			configFile = arg;
			continue;
		}
		error(`Unknown option: ${arg}`);
		process.exitCode = 1;
		return;
	}

	const file = resolve(configFile);
	if (!existsSync(file)) {
		error(`Config file not found: ${configFile}`);
		process.exitCode = 1;
		return;
	}

	const source = readFileSync(file, "utf-8");
	let raw: AnyRecord;
	try {
		raw = JSON.parse(source);
	} catch (cause) {
		error(`Invalid JSON in ${configFile}: ${(cause as Error).message}`);
		process.exitCode = 1;
		return;
	}
	if (!isPlainObject(raw)) {
		error(`Config must be a JSON object: ${configFile}`);
		process.exitCode = 1;
		return;
	}

	const { config, moved, conflicts, unknown } = migrateConfig(raw);
	const output = `${JSON.stringify(config, null, detectIndent(source))}\n`;

	if (!toStdout) {
		for (const entry of moved) detail(`moved ${entry}`);
		for (const entry of conflicts) warn(`kept ${entry} from the section`);
		for (const entry of unknown) warn(`left ${entry} at the root`);
		if (!moved.length && !conflicts.length && !unknown.length)
			info("Config already uses the new schema");
	}

	if (toStdout) console.log(output);
	else {
		const target = out ? resolve(out) : file;
		writeFileSync(target, output);
		success(`Migrated ${configFile}${target === file ? "" : ` -> ${out}`}`);
	}
}
