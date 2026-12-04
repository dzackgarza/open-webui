<script lang="ts">
	import { later } from '$lib/cos';
	import Tooltip from '$lib/components/common/Tooltip.svelte';

	export let label: string;
	export let reason = later;
	export let variant: 'icon' | 'row' | 'menu' = 'menu';
</script>

{#if variant === 'icon'}
	<Tooltip content={`${label}: ${reason}`} placement="right" className="flex cursor-not-allowed">
		<button
			type="button"
			disabled
			aria-label={`${label}: ${reason}`}
			class="pointer-events-none flex size-8 items-center justify-center opacity-40"
		>
			<slot />
		</button>
	</Tooltip>
{:else}
	<Tooltip content={reason} placement="right" className="flex w-full cursor-not-allowed">
		<button
			type="button"
			role={variant === 'menu' ? 'menuitem' : undefined}
			disabled
			aria-disabled="true"
			aria-label={`${label}: ${reason}`}
			class="pointer-events-none flex w-full items-center gap-2 rounded-xl px-2 text-left text-[0.8125rem] text-base-400 dark:text-base-500 {variant ===
			'menu'
				? 'h-[1.6875rem]'
				: 'py-1.5'}"
		>
			<div class="flex size-4 shrink-0 items-center justify-center"><slot /></div>
			<span class="min-w-0 flex-1 truncate">{label}</span>
		</button>
	</Tooltip>
{/if}
