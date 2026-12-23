<script lang="ts">
	import { getContext, onDestroy, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { LinkPreview } from 'bits-ui';
	import { cardClosed, cardOpened } from '$lib/cosHoverCard';
	import { settings } from '$lib/stores';

	type RowProps = HTMLAttributes<HTMLElement>;

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	let {
		known,
		disabled,
		header,
		rows,
		line,
		foot,
		child: renderRow,
		...attributes
	}: {
		known: boolean;
		disabled: boolean;
		header: Snippet;
		rows: { label: string; value: string; hint?: string }[];
		line: string | null;
		foot: string | null;
		child: Snippet<[{ props: RowProps }]>;
		'data-chat-stats'?: '';
		'data-project-stats'?: '';
	} = $props();

	const offset = 12;
	const margin = 12;
	const widthRem = 20;

	let open = $state(false);
	let side = $state<'right' | 'bottom'>('right');
	let row = $state<HTMLElement | null>(null);

	const available = $derived(known && ($settings?.chatHoverPreview ?? true));
	const off = $derived(!available || disabled);

	const close = () => {
		open = false;
		cardClosed(close);
	};
	const change = (next: boolean) => {
		if (!next) return close();
		if (off || !row) return;
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		side =
			row.getBoundingClientRect().right + offset + widthRem * rem + margin <= window.innerWidth
				? 'right'
				: 'bottom';
		cardOpened(close);
		open = true;
	};

	$effect(() => {
		if (off) close();
	});
	onDestroy(close);

	const rowProps = ({
		id,
		role,
		'aria-haspopup': haspopup,
		'aria-expanded': expanded,
		'aria-controls': controls,
		...props
	}: RowProps): RowProps => ({
		...props,
		'data-sveltekit-preload-data': 'off',
		...(available ? { title: undefined } : {})
	});
</script>

<LinkPreview.Root openDelay={300} closeDelay={0} bind:open={() => open, change}>
	<LinkPreview.Trigger bind:ref={row}>
		{#snippet child({ props })}
			{@render renderRow({ props: rowProps(props) })}
		{/snippet}
	</LinkPreview.Trigger>
	<LinkPreview.Portal>
		<LinkPreview.Content
			{...attributes}
			class="z-[10000] w-[20rem] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl bg-base-0 text-xs text-base-700 shadow-[0_16px_40px_-28px_rgba(0,0,0,0.55)] ring-1 ring-base-1000/5 dark:bg-base-850 dark:text-base-200 dark:ring-base-0/10"
			{side}
			align="start"
			sideOffset={offset}
			collisionPadding={margin}
		>
			{@render header()}
			{#if rows.length}
				<dl class="flex flex-col gap-1 px-3 py-2">
					{#each rows as { label, value, hint } (label)}
						<div class="flex items-baseline justify-between gap-3">
							<dt class="text-base-500 dark:text-base-400">{$i18n.t(label)}</dt>
							<dd class="text-right tabular-nums" title={hint ? $i18n.t(hint) : undefined}>
								{value}
							</dd>
						</div>
					{/each}
				</dl>
			{/if}
			{#if line !== null}
				<p data-stats-line class="px-3 pb-2 {rows.length ? '' : 'pt-2'}">{line}</p>
			{/if}
			{#if foot !== null}
				<p data-stats-foot class="px-3 pb-2 text-base-500 dark:text-base-400">{foot}</p>
			{/if}
		</LinkPreview.Content>
	</LinkPreview.Portal>
</LinkPreview.Root>
