const svgNamespace = 'http://www.w3.org/2000/svg';
const xlinkNamespace = 'http://www.w3.org/1999/xlink';
const svgNames: Record<string, string> = {
	alignmentBaseline: 'alignment-baseline',
	className: 'class',
	clipPath: 'clip-path',
	clipRule: 'clip-rule',
	colorInterpolation: 'color-interpolation',
	colorInterpolationFilters: 'color-interpolation-filters',
	dominantBaseline: 'dominant-baseline',
	fillOpacity: 'fill-opacity',
	fillRule: 'fill-rule',
	floodColor: 'flood-color',
	floodOpacity: 'flood-opacity',
	fontFamily: 'font-family',
	fontSize: 'font-size',
	fontStyle: 'font-style',
	fontWeight: 'font-weight',
	letterSpacing: 'letter-spacing',
	lightingColor: 'lighting-color',
	markerEnd: 'marker-end',
	markerMid: 'marker-mid',
	markerStart: 'marker-start',
	pointerEvents: 'pointer-events',
	stopColor: 'stop-color',
	stopOpacity: 'stop-opacity',
	strokeDasharray: 'stroke-dasharray',
	strokeDashoffset: 'stroke-dashoffset',
	strokeLinecap: 'stroke-linecap',
	strokeLinejoin: 'stroke-linejoin',
	strokeMiterlimit: 'stroke-miterlimit',
	strokeOpacity: 'stroke-opacity',
	strokeWidth: 'stroke-width',
	textAnchor: 'text-anchor',
	vectorEffect: 'vector-effect',
	wordSpacing: 'word-spacing',
	xlinkHref: 'xlink:href'
};

const boxed = /^<box\b([^>]*)>\s*(<svg\b[\s\S]*?<\/svg>)\s*<\/box>[ \t]*(?:\n+|$)/;
const bare = /^(<svg\b[\s\S]*?<\/svg>)[ \t]*(?:\n+|$)/;

const parse = (source: string) => {
	const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
	return parsed.querySelector('parsererror') ? null : parsed.documentElement;
};

const copyAttributes = (target: Element, source: Element) => {
	for (const { name, value } of source.attributes) {
		if (name.startsWith('on')) continue;
		const svgName = svgNames[name] ?? name;
		if (svgName === 'xlink:href') target.setAttributeNS(xlinkNamespace, svgName, value);
		else target.setAttribute(svgName, value);
	}
};

const copyChildren = (target: Element, source: Element) => {
	for (const child of source.childNodes) {
		if (child.nodeType === Node.TEXT_NODE) {
			target.append(target.ownerDocument.createTextNode(child.textContent ?? ''));
			continue;
		}
		if (child.nodeType !== Node.ELEMENT_NODE) continue;
		const element = target.ownerDocument.createElementNS(
			svgNamespace,
			(child as Element).localName
		);
		copyAttributes(element, child as Element);
		copyChildren(element, child as Element);
		target.append(element);
	}
};

export const diagramImage = (source: string, style: CSSStyleDeclaration) => {
	const parsed = parse(source)!;
	const root = document.implementation.createHTMLDocument('').createElementNS(svgNamespace, 'svg');
	root.setAttribute('font-family', style.fontFamily || 'sans-serif');
	root.setAttribute('font-weight', style.fontWeight || 'normal');
	root.setAttribute('color', style.color);
	copyAttributes(root, parsed);
	copyChildren(root, parsed);
	return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(root))}`;
};

export const diagramWidth = (source: string) => {
	const parsed = parse(source)!;
	const width = parsed.getAttribute('width') ?? parsed.getAttribute('viewBox')?.split(/[\s,]+/)[2];
	return width && /^[\d.]+$/.test(width) ? `${width}px` : (width ?? '100%');
};

export default function () {
	return {
		extensions: [
			{
				name: 'diagram',
				level: 'block',
				start(src: string) {
					const match = /(?:^|\n)<(?:box|svg)\b/.exec(src);
					return match ? match.index + match[0].indexOf('<') : undefined;
				},
				tokenizer(src: string) {
					const box = boxed.exec(src);
					const match = box ?? bare.exec(src);
					if (!match) return;
					const svg = box ? box[2] : match[1];
					if (!parse(svg)) return;
					return {
						type: 'diagram',
						raw: match[0],
						svg,
						align: box && /\balign="center"/.test(box[1]) ? 'center' : 'start'
					};
				},
				renderer() {
					return '';
				}
			}
		]
	};
}
