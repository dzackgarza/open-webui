<script lang="ts">
	import { getContext, setContext } from 'svelte';
	import { writable } from 'svelte/store';
	import { goto } from '$app/navigation';
	import { branchRequest, later } from '$lib/cos';
	import { temporaryChat } from '$lib/stores';
	import { getCitations } from '$lib/utils/citations';
	import Modal from '$lib/components/common/Modal.svelte';
	import Markdown from './Markdown.svelte';
	import ChevronLeftIcon from '$lib/components/icons/ChevronLeft.svelte';
	import ChevronRightIcon from '$lib/components/icons/ChevronRight.svelte';

	type Shown = {
		id: string;
		parentId: string | null;
		childrenIds: string[];
		content: string;
		sources: Parameters<typeof getCitations>[0];
	};

	const i18n = getContext('i18n');

	export let show = false;
	export let chatId: string;
	export let current: string;
	export let siblings: string[];
	export let messages: Record<string, Shown>;

	let index = 0;
	$: if (show) index = siblings.indexOf(current);
	$: shown = messages[siblings[index]];
	$: reply = shown?.childrenIds.map((id) => messages[id]).at(-1) ?? null;
	$: isCurrent = siblings[index] === current;

	const citations = writable<ReturnType<typeof getCitations>>([]);
	setContext('citations', citations);
	$: citations.set(getCitations(reply?.sources));
</script>

<Modal bind:show size="lg" ariaLabel={$i18n.t('Versions')}>
	<div class="flex max-h-[80vh] flex-col gap-2 p-2 text-[0.8125rem]" id="cos-versions">
		<div class="flex flex-wrap items-center gap-1">
			<button
				type="button"
				class="rounded-lg p-1 hover:bg-base-100 disabled:opacity-40 dark:hover:bg-base-800"
				aria-label={$i18n.t('Previous version')}
				disabled={index === 0}
				on:click={() => (index -= 1)}
			>
				<ChevronLeftIcon className="size-4" />
			</button>
			<span class="whitespace-nowrap font-medium tabular-nums" id="cos-version-label"
				>{isCurrent ? $i18n.t('Current version') : `${$i18n.t('Version')} ${index + 1}`}</span
			>
			<button
				type="button"
				class="rounded-lg p-1 hover:bg-base-100 disabled:opacity-40 dark:hover:bg-base-800"
				aria-label={$i18n.t('Next version')}
				disabled={index === siblings.length - 1}
				on:click={() => (index += 1)}
			>
				<ChevronRightIcon className="size-4" />
			</button>
			<span class="text-base-500 tabular-nums">{index + 1}/{siblings.length}</span>
			<div class="ml-auto flex flex-wrap items-center justify-end gap-1">
				{#if !isCurrent}
					<button
						type="button"
						class="whitespace-nowrap rounded-lg px-2 py-1 hover:bg-base-100 dark:hover:bg-base-800"
						on:click={() => (index = siblings.indexOf(current))}
						>{$i18n.t('Return to current version')}</button
					>
					{#if reply}
						{#if $temporaryChat}
							<button
								type="button"
								class="cursor-not-allowed whitespace-nowrap rounded-lg px-2 py-1 opacity-40"
								disabled
								aria-label={`${$i18n.t('Branch in new chat')}: ${later}`}
								>{$i18n.t('Branch in new chat')}</button
							>
						{:else}
							<button
								type="button"
								class="whitespace-nowrap rounded-lg px-2 py-1 hover:bg-base-100 dark:hover:bg-base-800"
								on:click={() => {
									show = false;
									branchRequest.set({ conversation: chatId, message: reply.id });
									void goto('/');
								}}>{$i18n.t('Branch in new chat')}</button
							>
						{/if}
					{/if}
				{/if}
				<button
					type="button"
					class="whitespace-nowrap rounded-lg px-2 py-1 hover:bg-base-100 dark:hover:bg-base-800"
					on:click={() => (show = false)}>{$i18n.t('Close')}</button
				>
			</div>
		</div>
		{#if shown}
			<div class="flex min-h-0 flex-col gap-3 overflow-y-auto" id="cos-version-content">
				<div class="self-end rounded-3xl bg-base-50 px-4 py-2 dark:bg-base-850">
					<Markdown
						id={`cos-version-${shown.id}`}
						{chatId}
						messageId={shown.id}
						content={shown.content}
					/>
				</div>
				{#if reply}
					<div class="markdown-prose">
						<Markdown
							id={`cos-version-${reply.id}`}
							{chatId}
							messageId={reply.id}
							content={reply.content}
							sourceIds={$citations.map(({ title }) => title)}
						/>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</Modal>
