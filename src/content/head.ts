function escapeHtml(value: any) {
	return String(value)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

export function buildHead(data: Record<string, any>) {
	const tags: string[] = [];

	if (data.title) tags.push(`<title>${escapeHtml(data.title)}</title>`);
	if (data.description)
		tags.push(
			`<meta name="description" content="${escapeHtml(data.description)}">`,
		);
	if (data.canonical)
		tags.push(`<link rel="canonical" href="${escapeHtml(data.canonical)}">`);

	const og = data.og ?? {};
	for (const [key, value] of Object.entries(og)) {
		if (value === undefined || value === null) continue;
		tags.push(
			`<meta property="og:${escapeHtml(key)}" content="${escapeHtml(value)}">`,
		);
	}

	return tags.join("\n		");
}
