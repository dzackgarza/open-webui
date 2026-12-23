<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { statsTime, type ProjectStats } from '$lib/cos';
	import FolderIcon from '$lib/components/icons/Folder.svelte';
	import CosStatsCard from './CosStatsCard.svelte';

	type RowProps = HTMLAttributes<HTMLElement>;

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	let {
		name,
		stats,
		disabled = false,
		child: renderRow
	}: {
		name: string;
		stats: ProjectStats | undefined;
		disabled?: boolean;
		child: Snippet<[{ props: RowProps; focus: RowProps }]>;
	} = $props();

	const rows = $derived.by(() => {
		if (!stats?.chats) return [];
		const least = (value: string) =>
			stats.read < stats.chats || stats.partial > 0
				? $i18n.t('at least {{value}}', { value })
				: value;
		const chats = { label: 'Chats', value: stats.chats.toLocaleString() };
		const read = { label: 'Read', value: stats.read.toLocaleString() };
		const first = {
			label: 'First chat',
			value: stats.firstChat === null ? $i18n.t('not known') : statsTime(stats.firstChat)
		};
		if (!stats.read) return [chats, read, first];
		return [
			chats,
			...(stats.read < stats.chats ? [read] : []),
			{ label: 'Turns', value: least(stats.turns.toLocaleString()) },
			{ label: 'Tokens', value: least(stats.tokens.toLocaleString()) },
			first,
			{
				label: 'Last message',
				value:
					stats.lastMessage === null
						? $i18n.t('not known')
						: least(statsTime(stats.lastMessage * 1000))
			}
		];
	});
	const line = $derived(
		!stats?.chats
			? $i18n.t('No chats')
			: !stats.read
				? $i18n.t('Turns, tokens and last message: not read yet')
				: null
	);
</script>

<CosStatsCard
	data-project-stats=""
	known={!!stats}
	{disabled}
	{rows}
	{line}
	foot={$i18n.t('Counts cover the chats that this copy holds, sub-projects included.')}
>
	{#snippet child({ props: { onfocus, onblur, ...props } })}
		{@render renderRow({ props, focus: { onfocus, onblur } })}
	{/snippet}
	{#snippet header()}
		<div
			class="flex items-center gap-2 border-b border-base-50/60 px-3 py-2 text-[0.8125rem] font-normal leading-5 text-base-900 dark:border-base-800/25 dark:text-base-100"
		>
			<FolderIcon className="size-3.5 shrink-0 text-base-500 dark:text-base-400" strokeWidth="2" />
			<div data-stats-title dir="auto" class="min-w-0 break-words">{name}</div>
		</div>
	{/snippet}
</CosStatsCard>
