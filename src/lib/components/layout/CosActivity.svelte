<script lang="ts">
	import ChatBubble from '$lib/components/icons/ChatBubble.svelte';
	import { toast } from 'svelte-sonner';
	import { getContext } from 'svelte';
	import { goto } from '$app/navigation';
	import {
		activityOpen,
		banner,
		blocked,
		chatMarks,
		later,
		link,
		local,
		retryOf,
		unread,
		type ChatStats
	} from '$lib/cos';
	import CosChatStats from '$lib/components/layout/Sidebar/CosChatStats.svelte';
	import Modal from '$lib/components/common/Modal.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import XMark from '$lib/components/icons/XMark.svelte';
	import ArrowPath from '$lib/components/icons/ArrowPath.svelte';

	const i18n = getContext('i18n');

	let titles: Record<string, string> = {};
	let projectOf: Record<string, string | null> = {};
	let statsOf: Record<string, ChatStats | null> = {};
	const asked = new Set<string>();
	let projects: Promise<Record<string, string>> | null = null;
	$: rows = Object.entries($chatMarks).sort(([, a], [, b]) => b.at - a.at);
	const load = (open: boolean, ids: string[]) => {
		if (!open) {
			asked.clear();
			return;
		}
		projects ??= local('/api/projects').then(
			({ items }: { items: { id: string; name: string }[] }) =>
				Object.fromEntries(items.map(({ id, name }) => [id, name]))
		);
		for (const id of ids)
			if (!asked.has(id)) {
				asked.add(id);
				void local(`/api/status?id=${id}`)
					.then(async (chat) => {
						titles = { ...titles, [id]: chat.title };
						statsOf = { ...statsOf, [id]: chat };
						projectOf = {
							...projectOf,
							[id]: chat.projectId ? (await projects)![chat.projectId] : null
						};
					})
					.catch(() => {
						titles = { ...titles, [id]: $i18n.t('New Chat') };
						statsOf = { ...statsOf, [id]: null };
					});
			}
	};
	$: load(
		$activityOpen,
		rows.map(([id]) => id)
	);
	const shown = (mark: { running: boolean; needsInput: boolean; unread: boolean }) =>
		[
			mark.running ? 'Running' : null,
			mark.needsInput ? 'Needs input' : null,
			mark.unread ? 'Unread' : null
		]
			.filter((name): name is string => name !== null)
			.map((name) => $i18n.t(name))
			.join(', ');
	const hhmm = (at: number) =>
		at ? new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
</script>

<Modal bind:show={$activityOpen} size="sm" ariaLabel={$i18n.t('Activity')}>
	<div class="flex flex-col gap-2 p-2 text-[0.8125rem]" id="cos-activity">
		<div class="flex items-center justify-between">
			<h2 class="font-medium text-base-900 dark:text-base-0">{$i18n.t('Activity')}</h2>
			<div class="flex items-center gap-1">
				{#if $unread.size > 0}
					<button
						type="button"
						class="rounded-lg px-1.5 py-0.5 text-base-600 hover:bg-base-100 dark:text-base-300 dark:hover:bg-base-800"
						on:click={() => unread.set(new Map())}
					>
						{$i18n.t('Mark all as read')}
					</button>
				{/if}
				<button
					type="button"
					class="rounded-lg p-1 text-base-500 hover:bg-base-100 dark:hover:bg-base-800"
					aria-label={$i18n.t('Close')}
					on:click={() => activityOpen.set(false)}
				>
					<XMark className="size-4" />
				</button>
			</div>
		</div>
		{#if $link === 'lost' && $banner}
			<div class="text-xs text-yellow-700 dark:text-yellow-200" role="alert">
				{$banner.name}: {$banner.text}
			</div>
		{/if}
		{#if rows.length === 0}
			<p class="text-base-500 dark:text-base-400">
				{$i18n.t('No chat is running, waits for input or is unread.')}
			</p>
		{:else}
			<ul class="flex flex-col">
				{#each rows as [id, mark] (id)}
					<li class="flex items-center gap-2 rounded-lg hover:bg-base-50 dark:hover:bg-base-850">
						<CosChatStats title={titles[id] ?? ''} stats={statsOf[id]}>
							{#snippet child({ props })}
								<a
									{...props}
									class="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5"
									href="/c/{id}"
									id="cos-activity-{id}"
									on:click|preventDefault={() => {
										activityOpen.set(false);
										void goto(`/c/${id}`);
									}}
								>
									<ChatBubble className="size-3.5 shrink-0" strokeWidth="2" />
									<span class="min-w-0 flex-1 truncate text-base-800 dark:text-base-100"
										>{titles[id] ?? ''}</span
									>
									{#if projectOf[id]}
										<span class="shrink-0 truncate text-xs text-base-500 dark:text-base-400"
											>{projectOf[id]}</span
										>
									{/if}
									<span class="shrink-0 text-base-500 dark:text-base-400">{shown(mark)}</span>
									<span class="shrink-0 tabular-nums text-xs text-base-400 dark:text-base-500"
										>{hhmm(mark.at)}</span
									>
								</a>
							{/snippet}
						</CosChatStats>
						{#if mark.needsInput}
							{@const retry = retryOf(mark.failed ?? undefined)}
							{@const reason = retry ? $blocked : later}
							<Tooltip
								content={reason ? `${$i18n.t('Retry')}: ${reason}` : $i18n.t('Retry')}
								placement="bottom"
							>
								<button
									type="button"
									disabled={!!reason}
									aria-label={reason ? `${$i18n.t('Retry')}: ${reason}` : $i18n.t('Retry')}
									on:click={() => retry?.().catch((failure) => toast.error(`${failure}`))}
									class="cos-retry-button inline-flex size-7 shrink-0 items-center justify-center rounded-lg p-1.5 {reason
										? 'opacity-40 cursor-not-allowed'
										: 'hover:bg-base-100 dark:hover:bg-base-800'}"
								>
									<ArrowPath className="size-4" strokeWidth="1.5" />
								</button>
							</Tooltip>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</Modal>
