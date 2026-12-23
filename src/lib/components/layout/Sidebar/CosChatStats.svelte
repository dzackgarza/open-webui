<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { statsTime, type ChatStats } from '$lib/cos';
	import CosStatsCard from './CosStatsCard.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	let {
		title,
		stats,
		disabled = false,
		child
	}: {
		title: string;
		stats: ChatStats | null | undefined;
		disabled?: boolean;
		child: Snippet<[{ props: HTMLAttributes<HTMLElement> }]>;
	} = $props();

	const rows = $derived.by(() => {
		if (!stats) return [];
		const least = (value: string) =>
			stats.state === 'partial' ? $i18n.t('at least {{value}}', { value }) : value;
		const created = { label: 'Created', value: statsTime(stats.createdAt) };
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
						: least(statsTime(stats.lastMessage * 1000))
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
					{ time: statsTime(stats.readAt) }
				)
	);
</script>

<CosStatsCard
	data-chat-stats=""
	known={!!stats}
	{disabled}
	{rows}
	line={foot === null ? $i18n.t('Turns, tokens and last message: not read yet') : null}
	{foot}
	{child}
>
	{#snippet header()}
		<div
			data-stats-title
			dir="auto"
			class="truncate border-b border-base-50/60 px-3 py-2 text-[0.8125rem] font-normal leading-5 text-base-900 dark:border-base-800/25 dark:text-base-100"
		>
			{title}
		</div>
	{/snippet}
</CosStatsCard>
