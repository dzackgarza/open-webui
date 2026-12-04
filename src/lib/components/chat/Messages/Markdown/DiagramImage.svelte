<script lang="ts">
	import { tick } from 'svelte';
	import { theme } from '$lib/stores';
	import { diagramImage, diagramWidth } from '$lib/utils/marked/diagram-extension';

	export let svg: Element;
	export let align: string;

	let box: HTMLDivElement;
	let src = '';

	const draw = async () => {
		await tick();
		src = diagramImage(svg, getComputedStyle(box));
	};

	$: if (box && $theme && svg) draw();
</script>

<div bind:this={box} class="my-2 flex {align === 'center' ? 'justify-center' : 'justify-start'}">
	{#if src}
		<img {src} alt="Diagram" class="max-w-full" style:width={diagramWidth(svg)} />
	{/if}
</div>
