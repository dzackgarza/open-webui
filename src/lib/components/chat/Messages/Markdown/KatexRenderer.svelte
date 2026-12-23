<script lang="ts" context="module">
	import { mathjax } from 'mathjax-full/js/mathjax.js';
	import { TeX } from 'mathjax-full/js/input/tex.js';
	import { SVG } from 'mathjax-full/js/output/svg.js';
	import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
	import type { LiteElement } from 'mathjax-full/js/adaptors/lite/Element.js';
	import type { LiteText } from 'mathjax-full/js/adaptors/lite/Text.js';
	import type { LiteDocument } from 'mathjax-full/js/adaptors/lite/Document.js';
	import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';
	import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';

	const adaptor = liteAdaptor();
	RegisterHTMLHandler(adaptor);
	const svg = new SVG<LiteElement, LiteText, LiteDocument>({ fontCache: 'none' });
	const page = mathjax.document('', {
		InputJax: new TeX({ packages: AllPackages }),
		OutputJax: svg
	});
	const style = document.createElement('style');
	style.textContent = `${adaptor.textContent(svg.styleSheet(page))} mjx-container > svg { display: inline; }`;
	document.head.append(style);
</script>

<script lang="ts">
	import { getContext } from 'svelte';
	import type { Tokens } from 'marked';
	import { copyToClipboard } from '$lib/utils';
	import { toast } from 'svelte-sonner';
	import SourceToken from './SourceToken.svelte';

	const i18n = getContext('i18n');

	export let content: string;
	export let displayMode: boolean = false;
	export let citation: Tokens.Generic | undefined = undefined;

	$: renderedHTML = adaptor.outerHTML(page.convert(content, { display: displayMode }));
</script>

<svelte:element
	this={displayMode ? 'div' : 'span'}
	class="cursor-pointer"
	on:click={() => {
		copyToClipboard(content);
		toast.success($i18n.t('Copied to clipboard'));
	}}
>
	{@html renderedHTML}
</svelte:element>{#if citation}<SourceToken token={citation} />{/if}
