<script lang="ts" module>
	const library = () => import('@lucide/svelte');
	const find = async (name: string) => {
		const key = name.replace(/(?:^|-)([a-z\d])/g, (_, first: string) => first.toUpperCase());
		const icon = Object.entries(await library()).find(([exported]) => exported === key)?.[1];
		return typeof icon === 'function' ? icon : null;
	};
</script>

<script lang="ts">
	import type { Json } from '$lib/utils/marked/component-extension';

	type Props = { name: string; size?: Json };

	let { name, size = 'md' }: Props = $props();

	const sizes = new Map<Json, number>([
		['xs', 12],
		['sm', 14],
		['md', 16],
		['lg', 18],
		['xl', 20],
		['2xl', 24],
		['3xl', 32]
	]);
	const pixels = $derived(typeof size === 'number' ? size : (sizes.get(size) ?? 16));
</script>

{#await find(name)}
	<span class="inline-block" style:width="{pixels}px" style:height="{pixels}px"></span>
{:then Icon}
	{#if Icon}<Icon size={pixels} class="inline-block shrink-0" aria-hidden="true" />{/if}
{/await}
