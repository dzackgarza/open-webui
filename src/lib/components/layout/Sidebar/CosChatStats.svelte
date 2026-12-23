<script lang="ts">
	import { getContext, onDestroy, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { LinkPreview } from 'bits-ui';
	import type { ChatStats } from '$lib/cos';
	import { cardClosed, cardOpened } from '$lib/cosHoverCard';
	import { settings } from '$lib/stores';

	type RowProps = HTMLAttributes<HTMLElement>;

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	let {
		title,
		stats,
		disabled = false,
		child: renderRow
	}: {
		title: string;
		stats: ChatStats | null | undefined;
		disabled?: boolean;
		child: Snippet<[{ props: RowProps }]>;
	} = $props();

	const offset = 12;
	const margin = 12;
	const widthRem = 20;

	let open = $state(false);
	let side = $state<'right' | 'bottom'>('right');
	let row = $state<HTMLElement | null>(null);

	const available = $derived(!!stats && ($settings?.chatHoverPreview ?? true));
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

	const time = (at: string | number) =>
		new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

	const rows = $derived.by(() => {
		if (!stats) return [];
		const least = (value: string) =>
			stats.state === 'partial' ? $i18n.t('at least {{value}}', { value }) : value;
		const created = { label: 'Created', value: time(stats.createdAt) };
		if (stats.turns === null || stats.tokens === null) return [created];
		return [
			{ label: 'Turns', value: least(stats.turns.toLocaleString()) },
			{
				label: 'Tokens',
				value: least(stats.tokens.toLocaleString()),
				hint: 'o200k_base tokens of the text of this branch'
			},
			created,
			{
				label: 'Last message',
				value:
					stats.lastMessage === null
						? $i18n.t('not known')
						: least(time(stats.lastMessage * 1000))
			}
		];
	});
	const foot = $derived(
		!stats || stats.turns === null || stats.readAt === null
			? null
			: $i18n.t(
					stats.state === 'partial'
						? 'Partly loaded. Counted from the copy read at {{time}}'
						: 'Counted from the copy read at {{time}}',
					{ time: time(stats.readAt) }
				)
	);
</script>

<LinkPreview.Root openDelay={300} closeDelay={0} bind:open={() => open, change}>
	<LinkPreview.Trigger bind:ref={row}>
		{#snippet child({ props })}
			{@render renderRow({ props: rowProps(props) })}
		{/snippet}
	</LinkPreview.Trigger>
	<LinkPreview.Portal>
		<LinkPreview.Content
			data-chat-stats=""
			class="z-[10000] w-[20rem] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl bg-base-0 text-xs text-base-700 shadow-[0_16px_40px_-28px_rgba(0,0,0,0.55)] ring-1 ring-base-1000/5 dark:bg-base-850 dark:text-base-200 dark:ring-base-0/10"
			{side}
			align="start"
			sideOffset={offset}
			collisionPadding={margin}
		>
			<div
				data-stats-title
				dir="auto"
				class="truncate border-b border-base-50/60 px-3 py-2 text-[0.8125rem] font-normal leading-5 text-base-900 dark:border-base-800/25 dark:text-base-100"
			>
				{title}
			</div>
			<dl class="flex flex-col gap-1 px-3 py-2">
				{#each rows as { label, value, hint } (label)}
					<div class="flex items-baseline justify-between gap-3">
						<dt class="text-base-500 dark:text-base-400">{$i18n.t(label)}</dt>
						<dd class="text-right tabular-nums" title={hint ? $i18n.t(hint) : undefined}>{value}</dd>
					</div>
				{/each}
			</dl>
			{#if stats && foot === null}
				<p data-stats-line class="px-3 pb-2">
					{$i18n.t('Turns, tokens and last message: not read yet')}
				</p>
			{:else if foot !== null}
				<p data-stats-foot class="px-3 pb-2 text-base-500 dark:text-base-400">{foot}</p>
			{/if}
		</LinkPreview.Content>
	</LinkPreview.Portal>
</LinkPreview.Root>
