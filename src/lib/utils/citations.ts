import { decodeString, isValidHttpUrl } from '$lib/utils';
import { CITATION_MARKERS } from '$lib/utils/marked/citation-extension';

const getDocumentId = (source: any, index: number): string =>
	source?.metadata?.[index]?.source ?? source?.source?.id ?? 'N/A';

const getSavedNumber = (source: any, index: number): number | null => {
	const number = source?.citation_ids?.[index];
	return Number.isInteger(number) && number > 0 ? number : null;
};

export const getCitations = (sources: any[] | null | undefined) => {
	const citations: any[] = [];

	for (const source of sources ?? []) {
		if (!source || Object.keys(source).length === 0) {
			continue;
		}

		(source.document ?? []).forEach((document: string, index: number) => {
			const metadata = source.metadata?.[index];
			const distance = source.distances?.[index];
			const id = getDocumentId(source, index);

			const existing = citations.find((citation) => citation.id === id);
			if (existing) {
				existing.document.push(document);
				existing.metadata.push(metadata);
				existing.distances.push(distance);
				return;
			}

			const isUrl = id.startsWith('http://') || id.startsWith('https://');
			let _source = source.source;
			if (metadata?.name) {
				_source = { ..._source, name: metadata.name };
			}
			if (isUrl) {
				_source = { ..._source, name: metadata?.external ? _source?.name : id, url: id };
			}

			citations.push({
				id,
				number: getSavedNumber(source, index) ?? citations.length + 1,
				title: metadata?.name || (isUrl ? id : (source.source?.name ?? id)),
				source: _source,
				document: [document],
				metadata: metadata ? [metadata] : [],
				distances: [distance]
			});
		});
	}

	return citations;
};

const PASSAGE_PREVIEW_LIMIT = 400;

const getPassagePreview = (passage: string, isHtml: boolean): string => {
	let text = passage ?? '';
	if (isHtml) {
		const body = new DOMParser().parseFromString(text, 'text/html').body;
		body.querySelectorAll('script, style').forEach((element) => element.remove());
		text = body.textContent ?? '';
	}

	return text
		.trim()
		.slice(0, PASSAGE_PREVIEW_LIMIT)
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^\s*(?:#{1,6}|>)\s+/gm, '')
		.replace(/\*\*(.+?)\*\*/g, '$1')
		.replace(/\s+/g, ' ');
};

export const getCitationPreview = (citation: any) => {
	const { document, metadata, distances } = citation;
	const isRanked =
		distances.length === document.length &&
		distances.every((distance: any) => typeof distance === 'number');
	const index = isRanked ? distances.indexOf(Math.max(...distances)) : 0;
	const passageMetadata = metadata[index];

	const name = decodeString(citation.title);
	const url = isValidHttpUrl(citation.source?.url) ? citation.source.url : null;

	return {
		title: url
			? passageMetadata?.title || (isValidHttpUrl(name) ? new URL(url).hostname : name)
			: name,
		url,
		page: Number.isInteger(passageMetadata?.page) ? passageMetadata.page + 1 : null,
		passage: getPassagePreview(document[index], !!passageMetadata?.html)
	};
};

type LinkedCitation = { number: number; metadata: { site: string; url: string | null }[] };

export const getLinkedText = (content: string, citations: LinkedCitation[]) =>
	content.replace(
		CITATION_MARKERS,
		(_, positions: string) =>
			`(${positions
				.split('\ue202')
				.slice(1)
				.map((position) => {
					const { site, url } = citations.find(({ number }) => number === Number(position))!
						.metadata[0];
					return url === null
						? site
						: `[${site.replace(/[\\[\]]/g, '\\$&')}](${url.replace(/\(/g, '%28').replace(/\)/g, '%29')})`;
				})
				.join(', ')})`
	);
