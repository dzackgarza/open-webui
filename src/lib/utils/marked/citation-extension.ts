import { Tokenizer, type Tokens } from 'marked';

export const CITATION_MARKERS = /\ue200cite((?:\ue202\d+)+)\ue201/g;

export const citationToken = (positions: string[]) => ({
	type: 'citation',
	raw: `\ue200cite\ue202${positions.join('\ue202')}\ue201`,
	ids: positions.map(Number)
});

export function citationExtension() {
	return {
		name: 'citation',
		level: 'inline' as const,

		start(src: string) {
			return src.indexOf('\ue200');
		},

		tokenizer(src: string) {
			const match = /^\ue200cite((?:\ue202\d+)+)\ue201/.exec(src);
			if (!match) return;

			return citationToken(match[1].split('\ue202').slice(1));
		},

		renderer(token: Tokens.Generic) {
			return token.raw;
		}
	};
}

function urlTokenizer(this: Tokenizer, src: string) {
	const end = src.indexOf('\ue200');
	return end === -1 ? false : Tokenizer.prototype.url.call(this, src.slice(0, end));
}

export default function () {
	return {
		tokenizer: { url: urlTokenizer },
		extensions: [citationExtension()]
	};
}
