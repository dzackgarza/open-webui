<script lang="ts">
	import CosChatStats from '$lib/components/layout/Sidebar/CosChatStats.svelte';
	import type { ChatStats } from '$lib/cos';

	export let chatId: string;
	export let title: string;
	export let stats: ChatStats | undefined = undefined;
	export let className = '';
	export let disabled = false;
	export let rowLink = false;
	export let onclick: (event: MouseEvent) => void = () => {};
</script>

<CosChatStats {title} {stats} {disabled}>
	{#snippet child({ props })}
		<a
			{...props}
			class={className}
			href="/c/{chatId}"
			draggable="false"
			data-row-link={rowLink ? '' : undefined}
			{onclick}
		>
			{title}
		</a>
	{/snippet}
</CosChatStats>
