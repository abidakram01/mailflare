#!/usr/bin/env node
/**
 * Applies the BoomlyMail brand to the downloaded plugins. `extensions/` is gitignored and
 * refreshed by scripts/fetch-plugins.mjs, so this runs as part of `db:bundle`, after the
 * plugins are fetched and before they are resolved into the build.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const extensionsDir = join(root, "extensions");
const brands = [
	// Internal X-Mailflare-* header names stay unchanged so the relay and existing mail keep working.
	[/(?<!X-)Mailflare(?!Mail)/g, "BoomlyMail"],
	[/Boomly(?!Mail)/g, "BoomlyMail"],
];
const textExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".html", ".css", ".txt"]);

function brandFile(path) {
	const name = basename(path);
	if (/^LICENSE(\.|$)/i.test(name)) return false;
	if (!textExtensions.has(extname(name).toLowerCase())) return false;
	let text;
	try {
		text = readFileSync(path, "utf8");
	} catch {
		return false;
	}
	let next = text;
	for (const [pattern, replacement] of brands) next = next.replace(pattern, replacement);
	if (next === text) return false;
	writeFileSync(path, next);
	return true;
}

function brandDirectory(directory) {
	let changed = 0;
	for (const entry of readdirSync(directory, { withFileTypes: true })) {
		if (entry.name === "node_modules" || entry.name === ".git" || entry.name === ".guard" || entry.name.startsWith(".download@")) continue;
		const path = join(directory, entry.name);
		if (entry.isSymbolicLink()) continue;
		if (entry.isDirectory()) changed += brandDirectory(path);
		else if (entry.isFile() && brandFile(path)) changed += 1;
	}
	return changed;
}

let total = 0;
try {
	for (const entry of readdirSync(extensionsDir, { withFileTypes: true })) {
		if (!entry.isDirectory() || entry.isSymbolicLink() || entry.name.startsWith(".download@")) continue;
		total += brandDirectory(join(extensionsDir, entry.name));
	}
} catch (error) {
	if (error?.code !== "ENOENT") throw error;
}
if (total) console.log(`Branded ${total} plugin file${total === 1 ? "" : "s"} as BoomlyMail`);
