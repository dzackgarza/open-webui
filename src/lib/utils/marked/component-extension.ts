import type { Lexer, Parser, Token, Tokens, TokenizerThis } from 'marked';

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type Attributes = Record<string, Json>;
export type ComponentToken = {
	type: 'component';
	raw: string;
	name: string;
	attributes: Attributes;
	text: string;
	tokens: Token[];
	phrase: boolean;
	inline: boolean;
	script: boolean;
};
export type ChartContent = {
	chartType: 'line' | 'bar';
	title: string | null;
	description: string | null;
	xKey: string;
	yAxisMin: number | null;
	series: { dataKey: string; label: string; valueSuffix: string }[];
	data: Record<string, Json>[];
};

type Tag = {
	name: string;
	attributes: Attributes;
	script: boolean;
	closed: boolean;
	end: number;
};
type Part = Tag & { text: string };

const inlineNames = ['Link', 'Entity', 'Cite', 'MemoryCite'];
const smallNames = ['badge', 'icon', 'button', 'checkbox', 'pressable', 'spacer'];
const literalNames = ['CodeBlock', 'WritingBlock'];
const emptyNames = [
	'spacer',
	'divider',
	'icon',
	'image',
	'checkbox',
	'Cite',
	'MemoryCite',
	'Chart',
	'AsyncImage',
	'DisplayAutomation'
];
const labelNames = ['title', 'caption', 'badge', 'button', 'checkbox', 'Link', 'Entity'];
const passageNames = ['text', 'list-item', 'table-cell', 'pressable', 'popover-trigger'];
const blockNames = [
	...['box', 'row', 'col', 'grid', 'grid-item', 'card', 'text', 'title', 'caption', 'divider'],
	...['table', 'table-row', 'table-cell', 'list', 'list-item', 'math', 'blockquote', 'image'],
	...['popover', 'popover-trigger', 'popover-content', 'Chart', 'AsyncImage', 'DisplayAutomation'],
	...literalNames,
	...smallNames
];
const named = (names: string[]) => `<(${names.join('|')})(?=[\\s/>])`;

const openingTag = new RegExp(named([...blockNames, ...inlineNames]), 'y');
const anyTag = /<([A-Za-z][\w-]*)(?=[\s/>])/y;
const inlineStart = new RegExp(named([...blockNames, ...inlineNames]));
const blockStart = new RegExp(`\\n[ \\t]*${named(blockNames)}`);
const closingTag = /<\/([A-Za-z][\w-]*)\s*>/y;
const tagEnd = /\s*(\/?)>/y;
const attributeName = /\s*([A-Za-z_][\w:-]*)(\s*=\s*)?/y;
const quotedValue = /"([^"]*)"|'([^']*)'/y;
const numberValue = /-?\d+(?:\.\d+)?(?=[\s/>])/y;
const scriptString = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`[^`]*`/y;
const opaque = new RegExp(
	[
		/^[ \t]*(`{3,}|~{3,})[^\n]*\n(?:[\s\S]*?\n)?[ \t]*\1[ \t]*$/,
		/[^\\`$<{\n]+/,
		/(`+)(?!`)(?:(?!\n[ \t]*\n)[\s\S])*?(?<!`)\2(?!`)/,
		/`+/,
		/\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$(?!\s)(?:\\.|[^$\\\n])+\$/,
		/\\[\s\S]/,
		/<svg\b[\s\S]*?<\/svg>/
	]
		.map(({ source }) => source)
		.join('|'),
	'my'
);

const match = (pattern: RegExp, src: string, at: number) => {
	pattern.lastIndex = at;
	return pattern.exec(src);
};

const braceEnd = (src: string, at: number) => {
	let depth = 0;
	for (let i = at; i < src.length; i += 1) {
		if (match(scriptString, src, i)) i = scriptString.lastIndex - 1;
		else if (src[i] === '{') depth += 1;
		else if (src[i] === '}') {
			depth -= 1;
			if (depth === 0) return i + 1;
		}
	}
	return -1;
};

const evaluate = (source: string): Json | undefined => {
	const tex = /^\s*String\.raw`([^`]*)`\s*$/.exec(source);
	if (tex) return tex[1];
	try {
		return JSON.parse(source);
	} catch {
		return undefined;
	}
};

const readTag = (src: string, at: number, names: RegExp): Tag | null => {
	const opening = match(names, src, at);
	if (!opening) return null;
	const attributes: Attributes = {};
	let script = false;
	let i = names.lastIndex;
	while (i < src.length) {
		const end = match(tagEnd, src, i);
		if (end) {
			const closed = end[1] === '/';
			return { name: opening[1], attributes, script, closed, end: tagEnd.lastIndex };
		}
		const attribute = match(attributeName, src, i);
		if (!attribute) return null;
		i = attributeName.lastIndex;
		if (!attribute[2]) {
			attributes[attribute[1]] = true;
			continue;
		}
		const quoted = match(quotedValue, src, i);
		const number = match(numberValue, src, i);
		if (quoted) {
			attributes[attribute[1]] = quoted[1] ?? quoted[2];
			i = quotedValue.lastIndex;
		} else if (number) {
			attributes[attribute[1]] = Number(number[0]);
			i = numberValue.lastIndex;
		} else {
			const close = src[i] === '{' ? braceEnd(src, i) : -1;
			if (close === -1) return null;
			const value = evaluate(src.slice(i + 1, close - 1));
			if (value === undefined) script = true;
			else attributes[attribute[1]] = value;
			i = close;
		}
	}
	return null;
};

const readContent = (src: string, { name, end }: Tag) => {
	if (literalNames.includes(name)) {
		const close = src.indexOf(`</${name}>`, end);
		if (close === -1) return null;
		return { text: src.slice(end, close), script: false, end: close + name.length + 3 };
	}
	const open: string[] = [];
	let text = '';
	let from = end;
	let script = false;
	let i = end;
	while (i < src.length) {
		if (match(opaque, src, i)) {
			i = opaque.lastIndex;
			continue;
		}
		const closing = match(closingTag, src, i);
		if (closing) {
			const level = open.lastIndexOf(closing[1]);
			if (level === -1 && closing[1] === name)
				return { text: text + src.slice(from, i), script, end: closingTag.lastIndex };
			if (level !== -1) open.length = level;
			i = closingTag.lastIndex;
			continue;
		}
		const tag = readTag(src, i, anyTag);
		if (tag) {
			const close = literalNames.includes(tag.name) ? src.indexOf(`</${tag.name}>`, tag.end) : -1;
			if (!tag.closed && close === -1 && !emptyNames.includes(tag.name)) open.push(tag.name);
			i = tag.closed || close === -1 ? tag.end : close + tag.name.length + 3;
			continue;
		}
		const close = src[i] === '{' ? braceEnd(src, i) : -1;
		if (close === -1) {
			i += 1;
			continue;
		}
		if (open.length === 0) {
			const value = evaluate(src.slice(i + 1, close - 1));
			if (typeof value === 'string' || typeof value === 'number') {
				text += src.slice(from, i) + value;
				from = close;
			} else script = true;
		}
		i = close;
	}
	return null;
};

const read = (src: string): Part | null => {
	const tag = readTag(src, 0, openingTag);
	if (!tag) return null;
	if (tag.closed) return { ...tag, text: '' };
	const content = readContent(src, tag);
	if (!content) return emptyNames.includes(tag.name) ? { ...tag, text: '' } : null;
	return { ...tag, ...content, script: tag.script || content.script };
};

const dedent = (text: string) => {
	const [first, ...rest] = text.split('\n');
	const indents = rest
		.filter((line) => line.trim() !== '')
		.map((line) => line.length - line.trimStart().length);
	const common = indents.length > 0 ? Math.min(...indents) : 0;
	return [first, ...rest.map((line) => line.slice(common))].join('\n');
};

export const isRecord = (value: Json | undefined): value is { [key: string]: Json } =>
	typeof value === 'object' && value !== null && !Array.isArray(value);
export const textOf = (value: Json | undefined) => (typeof value === 'string' ? value : null);

export const chartContent = (content: Json | undefined): ChartContent | null => {
	if (!isRecord(content)) return null;
	const { chartType, meta, xKey, yAxisMin, series, data } = content;
	if (chartType !== 'line' && chartType !== 'bar') return null;
	if (typeof xKey !== 'string' || !Array.isArray(series) || !Array.isArray(data)) return null;
	const head = isRecord(meta) ? meta : {};
	return {
		chartType,
		title: textOf(head.title),
		description: textOf(head.description),
		xKey,
		yAxisMin: typeof yAxisMin === 'number' ? yAxisMin : null,
		series: series.filter(isRecord).map(({ dataKey, label, valueSuffix }) => ({
			dataKey: String(dataKey),
			label: textOf(label) ?? String(dataKey),
			valueSuffix: textOf(valueSuffix) ?? ''
		})),
		data: data.filter(isRecord)
	};
};

const isBlock = ({ name, attributes, end }: Part, src: string) => {
	if (inlineNames.includes(name) || attributes.inline === true) return false;
	if (name === 'math') return attributes.block === true;
	return !smallNames.includes(name) || /^[ \t]*(?:\n|$)/.test(src.slice(end));
};

const contentTokens = (lexer: Lexer, part: Part, text: string, inline: boolean) => {
	const { state } = lexer;
	if (inline) {
		const inLink = state.inLink;
		state.inLink = inLink || part.name === 'Link';
		const tokens = lexer.inlineTokens(text, []);
		state.inLink = inLink;
		return { tokens, phrase: true };
	}
	if (labelNames.includes(part.name)) return { tokens: lexer.inline(text), phrase: true };
	const top = state.top;
	state.top = true;
	const tokens = lexer.blockTokens(text, []).filter(({ type }) => type !== 'space');
	state.top = top;
	const [only] = tokens;
	if (passageNames.includes(part.name) && tokens.length === 1 && only.type === 'paragraph')
		return { tokens: (only as Tokens.Paragraph).tokens, phrase: true };
	return { tokens, phrase: false };
};

const componentToken = (lexer: Lexer, part: Part, raw: string, inline: boolean): ComponentToken => {
	const { name, attributes } = part;
	const token = { type: 'component' as const, raw, name, attributes, inline };
	const script = part.script || (name === 'Chart' && !chartContent(attributes.content));
	if (script) return { ...token, text: raw.trim(), tokens: [], phrase: false, script };
	const content = dedent(part.text);
	if (name === 'CodeBlock') {
		const text = content.replace(/^(?:[ \t]*\n)+|\s+$/g, '');
		return { ...token, text, tokens: [], phrase: false, script };
	}
	if (name === 'math') {
		const text = textOf(attributes.value) ?? content.trim();
		return { ...token, text, tokens: [], phrase: false, script };
	}
	const labelled = name === 'button' || name === 'checkbox' ? textOf(attributes.label) : null;
	const text = content.trim() || (labelled ?? '');
	return { ...token, text, ...contentTokens(lexer, part, text, inline), script };
};

const escaped = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function html(src: string) {
	const tag = /^ {0,3}(?=<)/.exec(src);
	return tag && read(src.slice(tag[0].length)) ? undefined : false;
}

export default function () {
	return {
		tokenizer: { html },
		extensions: [
			{
				name: 'component',
				level: 'block' as const,

				start(src: string) {
					const index = src.search(blockStart);
					return index === -1 ? undefined : index + 1;
				},

				tokenizer(this: TokenizerThis, src: string) {
					const indent = /^[ \t]*(?=<)/.exec(src)?.[0].length;
					if (indent === undefined) return;
					const tag = src.slice(indent);
					const part = read(tag);
					if (!part || !isBlock(part, tag)) return;
					const rest = /^[ \t]*(?:\n+|$)/.exec(tag.slice(part.end))?.[0].length ?? 0;
					return componentToken(this.lexer, part, src.slice(0, indent + part.end + rest), false);
				},

				renderer(this: { parser: Parser }, token: Tokens.Generic) {
					const { name, script, text, tokens, phrase, inline } = token as ComponentToken;
					if (script || name === 'math') return escaped(text);
					if (name === 'CodeBlock') return `<pre><code>${escaped(text)}</code></pre>\n`;
					if (!phrase) return this.parser.parse(tokens);
					const content = this.parser.parseInline(tokens);
					return inline ? content : `<p>${content}</p>\n`;
				}
			},
			{
				name: 'component',
				level: 'inline' as const,

				start(src: string) {
					const index = src.search(inlineStart);
					return index === -1 ? undefined : index;
				},

				tokenizer(this: TokenizerThis, src: string) {
					const part = read(src);
					return part ? componentToken(this.lexer, part, src.slice(0, part.end), true) : undefined;
				}
			}
		]
	};
}
