import { Tokenizer, type Token, type TokenizerThis } from 'marked';
import { CITATION_MARKERS, citationToken } from './citation-extension';

const DELIMITER_LIST = [
	{ left: '$$', right: '$$', display: true },
	{ left: '$', right: '$', display: false },
	{ left: '\\pu{', right: '}', display: false },
	{ left: '\\ce{', right: '}', display: false },
	{ left: '\\(', right: '\\)', display: false },
	{ left: '\\[', right: '\\]', display: true },
	{ left: '\\begin{equation}', right: '\\end{equation}', display: true }
];

const ALLOWED_SURROUNDING_CHARS =
	'\\s。，、､;；„“‘’“”（）「」『』［］《》【】‹›«»…⋯‐‑–—:：？！～⇒\ue200\ue201?!-\\/:-@\\[-`{-~\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}';

const ALLOWED_SURROUNDING_CHARS_REGEX = new RegExp(`[${ALLOWED_SURROUNDING_CHARS}]`, 'u');

const inlinePatterns = [];
const blockPatterns = [];

function escapeRegex(string) {
	return string.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
}

function generateRegexRules(delimiters) {
	delimiters.forEach((delimiter) => {
		const { left, right, display } = delimiter;
		const escapedLeft = escapeRegex(left);
		const escapedRight = escapeRegex(right);

		const boundary =
			left.startsWith('\\(') || left.startsWith('\\[') || left.startsWith('\\begin')
				? ''
				: `(?=[${ALLOWED_SURROUNDING_CHARS}]|$)`;
		if (!display) {
			inlinePatterns.push(`${escapedLeft}((?:\\\\[^]|[^\\\\])+?)${escapedRight}${boundary}`);
		} else {
			inlinePatterns.push(
				left === '$$'
					? `${escapedLeft}(?!\\n)((?:\\\\[^]|[^\\\\])+?)(?!\\n)${escapedRight}${boundary}`
					: `${escapedLeft}((?:\\\\[^]|[^\\\\])+?)${escapedRight}${boundary}`
			);
			blockPatterns.push(`${escapedLeft}\\n((?:\\\\[^]|[^\\\\])+?)\\n${escapedRight}`);
		}
	});

	const inlineRule = new RegExp(`^(${inlinePatterns.join('|')})`, 'u');
	const blockRule = new RegExp(
		`^(${blockPatterns.join('|')})(?=[${ALLOWED_SURROUNDING_CHARS}]|$)`,
		'u'
	);

	return { inlineRule, blockRule };
}

const { inlineRule, blockRule } = generateRegexRules(DELIMITER_LIST);

const isAllowedTrailing = (src: string, i: number): boolean =>
	i >= src.length || ALLOWED_SURROUNDING_CHARS_REGEX.test(src.charAt(i));

const isBlockBoundary = (src: string, i: number): boolean =>
	/^(?:[ \t]*\r?\n|$)/.test(src.slice(i));

const findClosingDelimiter = (src: string, i: number): number => {
	const len = src.length - 1;
	while (i < len) {
		if (src[i] === '\\') {
			i += 2;
		} else if (src[i] === '$' && src[i + 1] === '$') {
			return i;
		} else {
			i++;
		}
	}
	return -1;
};

export const tokenizeDisplayMath = (
	src: string,
	type: 'inlineKatex' | 'blockKatex',
	requireBlockBoundary = false
) => {
	if (!src.startsWith('$$')) return;

	const endIndex = findClosingDelimiter(src, 2);
	if (endIndex === -1) return;

	const raw = src.slice(0, endIndex + 2);
	const text = raw.slice(2, -2);
	const afterClose = endIndex + 2;

	const validators: Array<() => boolean> = [
		() => text.trim().length > 0,
		() => isAllowedTrailing(src, afterClose),
		() => !requireBlockBoundary || isBlockBoundary(src, afterClose)
	];

	return validators.every((v) => v()) ? { type, raw, text, displayMode: true } : undefined;
};

function lheadingTokenizer(this: TokenizerThis & Tokenizer, src: string) {
	const cap = this.rules.block.lheading.exec(src);
	const displayIndex = cap?.[1]?.search(/\n {0,3}(?:\\\[|\$\$)/) ?? -1;
	if (!cap || displayIndex === -1) return false;

	const raw = cap[1].slice(0, displayIndex + 1);
	const text = raw.slice(0, -1);
	return {
		type: 'paragraph',
		raw,
		text,
		tokens: this.lexer.inline(text)
	};
}

const maskFormulas = (src: string, maskedSrc: string) => {
	const offset = maskedSrc.length - src.length;
	let masked = maskedSrc;
	for (let i = 0; i < src.length; ) {
		const start = katexStart(src.slice(i), false);
		if (start === undefined) break;
		const token = katexTokenizer(src.slice(i + start), [], false);
		if (!token) {
			i += start + 1;
			continue;
		}
		const from = offset + i + start;
		masked =
			masked.slice(0, from) + 'a'.repeat(token.raw.length) + masked.slice(from + token.raw.length);
		i += start + token.raw.length;
	}
	return masked;
};

function emStrongTokenizer(this: Tokenizer, src: string, maskedSrc: string, prevChar: string) {
	if (!/^[*_]/.test(src)) return;
	return Tokenizer.prototype.emStrong.call(
		this,
		src,
		maskFormulas(src, maskedSrc).replace(CITATION_MARKERS, (marker) => '.'.repeat(marker.length)),
		prevChar.replace('\ue201', '.')
	);
}

const maskedPipe = '\uF8FE';

const mapFormulas = (src: string, map: (raw: string) => string) => {
	let mapped = '';
	let i = 0;
	while (i < src.length) {
		const start = katexStart(src.slice(i), false);
		if (start === undefined) break;
		const token = katexTokenizer(src.slice(i + start), [], false);
		if (!token) {
			mapped += src.slice(i, i + start + 1);
			i += start + 1;
			continue;
		}
		mapped += src.slice(i, i + start) + map(token.raw);
		i += start + token.raw.length;
	}
	return mapped + src.slice(i);
};

const mapHead = (src: string, end: RegExp, map: (raw: string) => string) => {
	const index = src.search(end);
	const head = index === -1 ? src : src.slice(0, index);
	return mapFormulas(head, map) + src.slice(head.length);
};

function tableTokenizer(this: TokenizerThis & Tokenizer, src: string) {
	if (!/^[^\n]*\|/.test(src)) return false;
	const token = Tokenizer.prototype.table.call(
		this,
		mapHead(src, /\n[ \t]*\n/, (raw) => raw.replaceAll('|', maskedPipe))
	);
	if (!token) return token;
	token.raw = src.slice(0, token.raw.length);
	for (const cell of [...token.header, ...token.rows.flat()]) {
		if (!cell.text.includes(maskedPipe)) continue;
		cell.text = cell.text.replaceAll(maskedPipe, '|');
		cell.tokens = this.lexer.inline(cell.text);
	}
	return token;
}

const placeholder = /\uF8FD(\d+)\uF8FD/g;

function listTokenizer(this: TokenizerThis & Tokenizer, src: string) {
	if (!/^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/.test(src)) return false;
	const formulas: string[] = [];
	const masked = mapHead(src, /\n[ \t]*\n(?![ \t]|[*+-][ \t]|\d{1,9}[.)][ \t])/, (raw) => {
		if (!raw.includes('\n')) return raw;
		formulas.push(raw);
		return `\uF8FD${formulas.length - 1}\uF8FD`;
	});
	if (formulas.length === 0) return false;
	const token = Tokenizer.prototype.list.call(this, masked);
	if (!token) return token;
	const restore = (text: string, lines: (formula: string) => string) =>
		text.replace(placeholder, (_, index) => lines(formulas[Number(index)]));
	token.raw = restore(token.raw, (formula) => formula);
	for (const item of token.items) {
		if (!placeholder.test(item.raw)) continue;
		item.raw = restore(item.raw, (formula) => formula);
		item.text = restore(item.text.replace(/(^|\n)[ \t]+(?=\uF8FD)/g, '$1'), (formula) =>
			formula.replace(/\n[ \t]+/g, '\n')
		);
		this.lexer.state.top = false;
		item.tokens = this.lexer.blockTokens(item.text, []);
	}
	return token;
}

function headingTokenizer(this: TokenizerThis & Tokenizer, src: string) {
	const mark = /^ {0,3}(#{1,6})[^\S\n]+(?=\\\[|\$\$)/.exec(src);
	if (!mark) return false;
	const formula = katexTokenizer(src.slice(mark[0].length), [], false);
	if (!formula || !formula.raw.includes('\n')) return false;
	const end = /^[^\S\n]*(?:\n|$)/.exec(src.slice(mark[0].length + formula.raw.length));
	if (!end) return false;
	return {
		type: 'heading',
		raw: src.slice(0, mark[0].length + formula.raw.length + end[0].length),
		depth: mark[1].length,
		text: formula.raw,
		tokens: this.lexer.inline(formula.raw)
	};
}

export default function (options = {}) {
	return {
		tokenizer: {
			lheading: lheadingTokenizer,
			emStrong: emStrongTokenizer,
			table: tableTokenizer,
			list: listTokenizer,
			heading: headingTokenizer
		},
		extensions: [inlineKatex(options), blockKatex(options)]
	};
}

const atLineStart = (src: string, i: number) => {
	let j = i - 1;
	while (j >= 0 && (src[j] === ' ' || src[j] === '\t')) j -= 1;
	return j < 0 || src[j] === '\n';
};

function katexStart(src, displayMode: boolean) {
	for (let i = 0; i < src.length; i++) {
		const ch = src.charCodeAt(i);
		if (displayMode && (ch === 36 || ch === 92) && !atLineStart(src, i)) continue;

		if (ch === 36) {
			if (displayMode && src.charAt(i + 1) !== '$') {
				continue;
			}
			if (i === 0 || ALLOWED_SURROUNDING_CHARS_REGEX.test(src.charAt(i - 1))) {
				return i;
			}
		} else if (ch === 92) {
			const next = src.charAt(i + 1);
			if (displayMode) {
				if (next !== '[' && next !== 'b') continue;
			} else {
				if (next !== '(' && next !== '[' && next !== 'c' && next !== 'p') continue;
				if (next === '(' || next === '[') return i;
			}
			if (i === 0 || ALLOWED_SURROUNDING_CHARS_REGEX.test(src.charAt(i - 1))) {
				return i;
			}
		}
	}
}

function katexTokenizer(src: string, tokens: Token[], displayMode: boolean) {
	const formula = formulaToken(src, displayMode);
	if (!formula?.text) return formula;
	const positions = [...formula.text.matchAll(CITATION_MARKERS)].flatMap((match) =>
		match[1].split('\ue202').slice(1)
	);
	if (positions.length === 0) return formula;
	const text = formula.text.replace(CITATION_MARKERS, '');
	if (!text.trim()) return;
	return { ...formula, text, citation: citationToken([...new Set(positions)]) };
}

function formulaToken(src: string, displayMode: boolean) {
	if (src.startsWith('$$')) {
		const displayToken = tokenizeDisplayMath(
			src,
			displayMode ? 'blockKatex' : 'inlineKatex',
			displayMode
		);
		if (displayToken) {
			return displayToken;
		}
	}

	const ruleReg = displayMode ? blockRule : inlineRule;
	const type = displayMode ? 'blockKatex' : 'inlineKatex';

	const match = src.match(ruleReg);

	if (match) {
		const text = match
			.slice(2)
			.filter((item) => item)
			.find((item) => item.trim());

		return {
			type,
			raw: match[0],
			text: text,
			displayMode: displayMode || /^\\(?:\[|begin\{equation\})/.test(match[0])
		};
	}
}

function inlineKatex(options) {
	return {
		name: 'inlineKatex',
		level: 'inline',
		start(src) {
			return katexStart(src, false);
		},
		tokenizer(src, tokens) {
			return katexTokenizer(src, tokens, false);
		},
		renderer(token) {
			return `${token?.text ?? ''}`;
		}
	};
}

function blockKatex(options) {
	return {
		name: 'blockKatex',
		level: 'block',
		start(src) {
			return katexStart(src, true);
		},
		tokenizer(src, tokens) {
			return katexTokenizer(src, tokens, true);
		},
		renderer(token) {
			return `${token?.text ?? ''}`;
		}
	};
}
