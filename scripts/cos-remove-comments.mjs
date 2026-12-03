import fs from 'node:fs';
import { parse } from 'svelte/compiler';

const files = process.argv.slice(2);
if (files.length === 0 || files.some((file) => !file.endsWith('.svelte'))) {
	console.error('Use: node scripts/cos-remove-comments.mjs FILE.svelte...');
	console.error(
		'Removes the comments of each file. Keeps the LICENSE notices and the svelte-ignore, @ts-, eslint- and prettier-ignore directives.'
	);
	process.exit(2);
}

const directive = /^\s*(svelte-ignore|@ts-|eslint-|prettier-ignore)/;
const notice = /^\s*LICENSE covers/;

function comments(text) {
	const root = parse(text, { modern: true });
	const found = root.comments.map(({ start, end, type, value }) => ({ start, end, value, line: type === 'Line' }));
	const walk = (node) => {
		if (Array.isArray(node)) return node.forEach(walk);
		if (!node || typeof node !== 'object') return;
		if (node.type === 'Comment' && typeof node.data === 'string')
			found.push({ start: node.start, end: node.end, value: node.data, line: false });
		Object.values(node).forEach(walk);
	};
	walk(root.fragment);
	if (root.css) {
		const { start, end } = root.css.content;
		for (const match of text.slice(start, end).matchAll(/\/\*[\s\S]*?\*\//g))
			found.push({
				start: start + match.index,
				end: start + match.index + match[0].length,
				value: match[0].slice(2, -2),
				line: false
			});
	}
	return found.sort((a, b) => a.start - b.start);
}

const code = (text) =>
	comments(text)
		.reduceRight((rest, { start, end }) => rest.slice(0, start) + rest.slice(end), text)
		.replace(/\s+/g, '');

for (const file of files) {
	const text = fs.readFileSync(file, 'utf8');
	let result = text;
	let inNotice = false;
	let previousEnd = 0;
	const removed = comments(text).filter(({ start, end, value, line }) => {
		const follows = inNotice && line && text.slice(previousEnd, start).trim() === '';
		inNotice = notice.test(value) || follows;
		previousEnd = end;
		return !inNotice && !directive.test(value);
	});
	for (const { start, end } of removed.reverse()) {
		const lineStart = result.lastIndexOf('\n', start - 1) + 1;
		const lineEnd = result.indexOf('\n', end);
		const before = result.slice(lineStart, start);
		const alone = before.trim() === '' && result.slice(end, lineEnd).trim() === '';
		result = alone
			? result.slice(0, lineStart) + result.slice(lineEnd + 1)
			: result.slice(0, start - (before.length - before.trimEnd().length)) + result.slice(end);
	}
	if (code(result) !== code(text)) throw new Error(`${file}: the code would change. The file is not written.`);
	fs.writeFileSync(file, result);
	console.log(`${file}: ${removed.length} comments removed`);
}
