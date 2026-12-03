<script lang="ts">
	import { later } from '$lib/cos';
	import Tooltip from '$lib/components/common/Tooltip.svelte';

	export let label: string;
	export let reason = later;
	export let variant: 'icon' | 'row' | 'menu' = 'menu';
</script>

{#if variant === 'icon'}
	<Tooltip content={`${label}: ${reason}`} placement="right">
		<button
			type="button"
			disabled
			aria-label={`${label}: ${reason}`}
			class="flex size-8 cursor-not-allowed items-center justify-center opacity-40"
		>
			<slot />
		</button>
	</Tooltip>
{:else}
	<button
		type="button"
		role={variant === 'menu' ? 'menuitem' : undefined}
		disabled
		aria-disabled="true"
		title={reason}
		class="flex w-full cursor-not-allowed items-center gap-2 rounded-xl px-2 text-left text-[0.8125rem] text-base-400 dark:text-base-500 {variant ===
		'menu'
			? 'h-[1.6875rem]'
			: 'py-1.5'}"
	>
		<div class="flex size-4 shrink-0 items-center justify-center"><slot /></div>
		<span class="min-w-0 flex-1 truncate">{label}</span>
		<span class="shrink-0 text-[0.625rem]">{reason}</span>
	</button>
{/if}
