<script lang="ts">
	// @ts-ignore

	import dayjs from 'dayjs';
	import calendar from 'dayjs/plugin/calendar';
	import localizedFormat from 'dayjs/plugin/localizedFormat';
	import { withListFocus } from '$lib/utils/listFocus';
	import { getContext, onMount, onDestroy } from 'svelte';
	import type { Writable } from 'svelte/store';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { updateFolderChatLists } from '$lib/stores/folderStates';

	import {
		archiveChatById,
		deleteChatById,
		getArchivedChatCount,
		getArchivedChatList
	} from '$lib/apis/chats';
	import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import { mutationReason } from '$lib/cos';
	import CosChatStats from '$lib/components/layout/Sidebar/CosChatStats.svelte';
	import Unavailable from '$lib/components/layout/Sidebar/Unavailable.svelte';
	import { chatId, showSettings, user, visibleControls } from '$lib/stores';
	import { refreshChatList } from '$lib/stores/chatList';
	import { formatNumber } from '$lib/utils';
	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import Loader from '$lib/components/common/Loader.svelte';
	import Spinner from '$lib/components/common/Spinner.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import ChevronDown from '$lib/components/icons/ChevronDown.svelte';
	import ChevronUp from '$lib/components/icons/ChevronUp.svelte';
	import Search from '$lib/components/icons/Search.svelte';
	import Trash from '$lib/components/icons/Trash.svelte';
	import UndoAction from '$lib/components/icons/UndoAction.svelte';
	import XMark from '$lib/components/icons/XMark.svelte';

	dayjs.extend(localizedFormat);
	dayjs.extend(calendar);

	const i18n: Writable<any> = getContext('i18n');

	let chatList: any[] | null = null;
	let chatCount: number | null = null;
	let page = 1;

	let query = '';
	let searchInput: HTMLInputElement;
	let chatListElement: HTMLDivElement;
	let orderBy = 'updated_at';
	let direction = 'desc';

	let allChatsLoaded = false;
	let chatListLoading = false;
	let searchDebounceTimeout: ReturnType<typeof setTimeout> | null = null;
	let searchController: AbortController;

	const getFilter = () => ({
		...(query ? { query } : {}),
		...(orderBy ? { order_by: orderBy } : {}),
		...(direction ? { direction } : {})
	});

	const loadChats = async () => {
		searchController?.abort();
		searchController = new AbortController();
		const { signal } = searchController;
		chatListLoading = false;
		page = 1;
		chatList = null;
		const res = await getArchivedChatList(localStorage.token, page, getFilter(), signal);
		if (signal.aborted) return;
		chatList = res;
		allChatsLoaded = (chatList ?? []).length === 0;
		const count = await getArchivedChatCount(localStorage.token);
		if (!signal.aborted) chatCount = count;
	};

	const searchHandler = () => {
		searchController?.abort();
		chatList = null;
		if (searchDebounceTimeout) {
			clearTimeout(searchDebounceTimeout);
		}

		if (query === '') {
			loadChats();
		} else {
			searchDebounceTimeout = setTimeout(loadChats, 300);
		}
	};

	const loadMoreChats = async () => {
		if (chatListLoading || !chatList || allChatsLoaded || searchController.signal.aborted) return;
		const { signal } = searchController;
		chatListLoading = true;
		page += 1;

		const newChatList = await getArchivedChatList(localStorage.token, page, getFilter(), signal);
		if (signal.aborted) return;
		allChatsLoaded = newChatList.length === 0;

		if (newChatList.length > 0) {
			chatList = [...(chatList || []), ...newChatList];
		}

		chatListLoading = false;
	};

	const setSortKey = async (key: string) => {
		if (orderBy === key) {
			direction = direction === 'asc' ? 'desc' : 'asc';
		} else {
			orderBy = key;
			direction = 'asc';
		}

		await loadChats();
	};

	const unarchiveHandler = async (id: string) => {
		const restored = await archiveChatById(localStorage.token, id).catch((error) => {
			toast.error(`${error}`);
		});
		if (!restored) return;
		updateFolderChatLists(restored, restored.folder_id);

		chatList = chatList?.filter((chat) => chat.id !== id) ?? null;
		if (chatCount !== null) chatCount -= 1;

		await refreshChatList(localStorage.token, { refreshPinned: true });
	};

	let deleting: { id: string; title: string } | null = null;
	let deleteFiles = true;
	let showDeleteConfirm = false;
	const deleteHandler = async (id: string) => {
		const deleted = await deleteChatById(localStorage.token, id, deleteFiles).catch((error) => {
			toast.error(`${error}`);
			return null;
		});
		if (!deleted) return;
		chatList = chatList?.filter((chat) => chat.id !== id) ?? null;
		if (chatCount !== null) chatCount -= 1;
		if ($chatId === id) {
			await goto('/');
			chatId.set('');
		}
		await refreshChatList(localStorage.token);
	};

	onMount(loadChats);
	onDestroy(() => {
		searchController?.abort();
		if (searchDebounceTimeout) clearTimeout(searchDebounceTimeout);
	});
</script>

<ConfirmDialog
	bind:show={showDeleteConfirm}
	title={$i18n.t('Delete chat?')}
	confirmLabel={$i18n.t('Delete')}
	on:confirm={() => {
		const id = deleting?.id;
		if (id) withListFocus(chatListElement, id, deleteHandler, searchInput);
	}}
>
	<div class="text-sm text-base-500 flex-1">
		<p class="line-clamp-3">
			{$i18n.t('This will delete')} <span class="font-normal">{deleting?.title}</span>. {$i18n.t(
				'Deletion is permanent.'
			)}
		</p>
		<label class="mt-2 flex items-center gap-2">
			<input type="checkbox" bind:checked={deleteFiles} />
			{$i18n.t('Delete files')}
		</label>
	</div>
</ConfirmDialog>

<div
	bind:this={chatListElement}
	id="tab-archived-chats"
	class="flex flex-col h-full overflow-y-auto text-sm"
>
	<div class="mb-3 flex items-center justify-between">
		<h2 class="text-sm font-medium text-base-900 dark:text-base-0">
			{$i18n.t('settings.personal.archivedChats.title')}
			{#if chatCount !== null}
				<span class="ml-2 font-normal text-base-500 dark:text-base-500">
					{formatNumber(chatCount)}
				</span>
			{/if}
		</h2>
	</div>

	<div class="flex h-7 shrink-0 items-center w-full gap-2">
		<div class="flex min-w-0 flex-1 items-center gap-2">
			<Search className="size-3.5 shrink-0 text-base-400 dark:text-base-600" />
			<input
				bind:this={searchInput}
				data-settings-search
				class="min-w-0 flex-1 bg-transparent py-0.5 text-xs text-base-700 outline-hidden placeholder:text-base-300 dark:text-base-300 dark:placeholder:text-base-700"
				bind:value={query}
				on:input={searchHandler}
				disabled
				aria-label={$i18n.t('Search Chats')}
				placeholder={$i18n.t('Archived chats are found by the Search dialog')}
				maxlength="500"
			/>
			{#if query}
				<div class="shrink-0">
					<button
						class="rounded-lg p-0.5 text-base-400 transition-colors hover:text-base-700 dark:text-base-600 dark:hover:text-base-300"
						type="button"
						aria-label={$i18n.t('Clear search')}
						on:click={() => {
							query = '';
							searchHandler();
						}}
					>
						<XMark className="size-3" strokeWidth="2" />
					</button>
				</div>
			{/if}
		</div>

		<Dropdown closeOnSelect align="end">
			<Tooltip content={$i18n.t('Actions')}>
				<button
					class="flex h-7 items-center gap-1.5 rounded-lg bg-transparent px-1.5 text-xs text-base-500 transition-colors hover:text-base-900 dark:text-base-500 dark:hover:text-base-0"
					type="button"
				>
					<span>{$i18n.t('Actions')}</span>
					<ChevronDown className="size-3" strokeWidth="2.5" />
				</button>
			</Tooltip>

			<div slot="content">
				<DropdownMenu className="min-w-[15rem] shadow-sm">
					<Unavailable label={$i18n.t('settings.personal.archivedChats.unarchiveAll.label')}
						><UndoAction className="size-3.5 shrink-0" strokeWidth="1.5" /></Unavailable
					>
				</DropdownMenu>
			</div>
		</Dropdown>
	</div>

	<div class="sr-only" aria-live="polite" aria-atomic="true">
		{#if query && chatList !== null}
			{#if chatList.length === 0}
				{$i18n.t('No results found')}
			{:else if chatList.length === 1}
				{$i18n.t('1 item')}
			{:else}
				{$i18n.t('{{count}} items', { count: chatList.length })}
			{/if}
		{/if}
	</div>

	<div class="mt-3 flex-1 min-h-24 overflow-y-auto scrollbar-hover pr-1.5">
		{#if chatList === null}
			<div class="flex min-h-20 items-center justify-center">
				<Spinner className="size-5" />
			</div>
		{:else if chatList.length === 0}
			<div
				class="flex min-h-20 items-center justify-center px-4 text-center text-xs text-base-500 dark:text-base-400"
			>
				{$i18n.t('You have no archived conversations.')}
			</div>
		{:else}
			<div role="table" aria-label={$i18n.t('settings.personal.archivedChats.title')}>
				<div class="flex items-center px-1 text-xs text-base-400 dark:text-base-600" role="row">
					<div
						class="flex flex-1"
						role="columnheader"
						aria-sort={orderBy === 'title'
							? direction === 'asc'
								? 'ascending'
								: 'descending'
							: undefined}
					>
						<button
							class="flex flex-1 items-center gap-1 py-0.5 text-left"
							type="button"
							on:click={() => setSortKey('title')}
						>
							{$i18n.t('Title')}
							{#if orderBy === 'title'}
								{#if direction === 'asc'}
									<ChevronUp className="size-2" />
								{:else}
									<ChevronDown className="size-2" />
								{/if}
							{/if}
						</button>
					</div>
					<div
						class="hidden w-24 sm:flex"
						role="columnheader"
						aria-sort={orderBy === 'updated_at'
							? direction === 'asc'
								? 'ascending'
								: 'descending'
							: undefined}
					>
						<button
							class="flex w-full items-center justify-end gap-1 py-0.5 text-right"
							type="button"
							on:click={() => setSortKey('updated_at')}
						>
							{$i18n.t('Updated at')}
							{#if orderBy === 'updated_at'}
								{#if direction === 'asc'}
									<ChevronUp className="size-2" />
								{:else}
									<ChevronDown className="size-2" />
								{/if}
							{/if}
						</button>
					</div>
					<div role="columnheader" aria-label={$i18n.t('Actions')}></div>
				</div>

				<div role="rowgroup">
					{#each chatList as chat (chat.id)}
						<div class="flex w-full justify-between gap-2 px-1 py-1 text-xs" role="row">
							<div class="mr-auto min-w-0 max-w-xl flex-1 self-center" role="cell">
								<CosChatStats title={chat.title} stats={chat.stats}>
									{#snippet child({ props })}
										<a
											class="block truncate text-base-800 hover:text-base-1000 dark:text-base-200 dark:hover:text-base-0"
											href={`/c/${chat.id}`}
											title={chat?.title}
											{...props}
											on:click={(event) => {
												event.preventDefault();
												showSettings.set(false);
												goto(`/c/${chat.id}`);
											}}
										>
											{chat?.title}
										</a>
									{/snippet}
								</CosChatStats>
							</div>
							<div
								class="hidden w-24 shrink-0 self-center justify-end text-base-600 dark:text-base-500 sm:flex"
								role="cell"
							>
								{$i18n.t(
									dayjs(chat?.updated_at * 1000)
										.locale($i18n.language)
										.calendar(null, {
											sameDay: '[Today]',
											nextDay: '[Tomorrow]',
											nextWeek: 'dddd',
											lastDay: '[Yesterday]',
											lastWeek: '[Last] dddd',
											sameElse: 'L'
										})
								)}
							</div>
							<div
								class="flex shrink-0 items-center justify-end text-base-500 dark:text-base-500"
								role="cell"
							>
								{#if $visibleControls['chat.archive']}
									<Tooltip
										content={$mutationReason
											? `${$i18n.t('Unarchive Chat')}: ${$mutationReason}`
											: $i18n.t('Unarchive Chat')}
									>
										<button
											class="rounded-lg p-1 text-base-400 transition-colors hover:text-base-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-base-600 dark:hover:text-base-300"
											type="button"
											disabled={!!$mutationReason}
											data-focus-row={chat.id}
											aria-label={$i18n.t('Unarchive Chat')}
											on:click={() => {
												withListFocus(chatListElement, chat.id, unarchiveHandler, searchInput);
											}}
										>
											<UndoAction className="size-3.5" strokeWidth="1.5" />
										</button>
									</Tooltip>
								{/if}
								{#if $user?.role === 'admin' || ($user?.permissions?.chat?.delete ?? true)}
									<Tooltip
										content={$mutationReason
											? `${$i18n.t('Delete Chat')}: ${$mutationReason}`
											: $i18n.t('Delete Chat')}
									>
										<button
											disabled={!!$mutationReason}
											on:click={() => {
												deleting = { id: chat.id, title: chat.title };
												deleteFiles = true;
												showDeleteConfirm = true;
											}}
											class="rounded-lg p-1 text-base-400 transition-colors hover:text-base-700 dark:text-base-600 dark:hover:text-base-300"
											type="button"
											data-focus-row={$visibleControls['chat.archive'] ? undefined : chat.id}
											aria-label={$i18n.t('Delete Chat')}
										>
											<Trash className="size-3.5" strokeWidth="1.5" />
										</button>
									</Tooltip>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</div>

			{#if !allChatsLoaded}
				<Loader
					on:visible={() => {
						if (!chatListLoading) {
							loadMoreChats();
						}
					}}
				>
					<div class="flex w-full items-center justify-center gap-2 py-1 text-xs animate-pulse">
						<Spinner className="size-4" />
						<div>{$i18n.t('Loading...')}</div>
					</div>
				</Loader>
			{/if}
		{/if}
	</div>
</div>
