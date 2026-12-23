<script lang="ts">
	import ChatBubble from '$lib/components/icons/ChatBubble.svelte';
	import { chatMarks, mutationReason, pendingChanges, type ChatStats } from '$lib/cos';
	import { toast } from 'svelte-sonner';
	import dayjs, { getDayjsLocale } from '$lib/dayjs';
	import relativeTime from 'dayjs/plugin/relativeTime';
	import type { ChatParticipant } from '$lib/apis/folders';
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/stores';
	import { onMount, getContext, createEventDispatcher, tick } from 'svelte';
	import { readable, type Readable } from 'svelte/store';
	import CheckIcon from '$lib/components/icons/Check.svelte';
	import {
		archiveChatById,
		deleteChatById,
		toggleChatPinnedStatusById,
		updateChatById,
		updateChatFolderIdById
	} from '$lib/apis/chats';
	import {
		activeChatTabId,
		openEmbeddedChatIds,
		selectedFolder,
		chatId,
		chatTitle as _chatTitle,
		mobile,
		showSidebar,
		settings
	} from '$lib/stores';
	import { refreshSidebar, setChatTitle } from '$lib/stores/chatList';
	import { updateFolderChatLists } from '$lib/stores/folderStates';
	import { getCachedChat, pendingChatRequest, requestChat } from '$lib/stores/chatCache';

	import ChatMenu from './ChatMenu.svelte';
	import CosChatStats from './CosChatStats.svelte';
	import DeleteConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
	import PinSlashIcon from './icons/PinSlash.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import Spinner from '$lib/components/common/Spinner.svelte';
	import ChatParticipants from '$lib/components/common/ChatParticipants.svelte';
	import MoreHorizontalIcon from './icons/MoreHorizontal.svelte';

	dayjs.extend(relativeTime);

	const i18n = getContext('i18n');

	const dispatch = createEventDispatcher();
	const chatSelection = getContext<
		| {
				ids: Readable<Set<string>>;
				busy: Readable<boolean>;
				setAnchor: (id: string) => void;
				select: (id: string, shift?: boolean) => void;
		  }
		| undefined
	>('sidebar-chat-selection');
	const selectedChatIds = chatSelection?.ids ?? readable(new Set<string>());
	const selectionBusy = chatSelection?.busy ?? readable(false);
	$: selecting = $selectedChatIds.size > 0;
	$: multiSelected = $selectedChatIds.has(id);

	export let className = '';

	export let id: string;
	export let title;
	export let createdAt: number | null = null;
	export let updatedAt: number | null = null;
	export let lastReadAt: number | null = null;
	export let archived = false;
	export let stats: ChatStats | undefined = undefined;
	export let active = false;
	export let pendingApproval = false;

	export let selected = false;
	export let shiftKey = false;
	export let readonly = false;
	export let canRename = false;
	export let inProject = false;
	export let pinned = false;

	export let ownerName: string | null = null;
	export let ownerUserId: string | null = null;
	export let participants: ChatParticipant[] = [];
	export let onReadStateChange: (data: Record<string, unknown>) => void = () => {};

	function formatTimeAgo(timestamp: number): string {
		const now = Date.now();
		const diff = now - timestamp * 1000;

		const seconds = Math.floor(diff / 1000);
		const minutes = Math.floor(seconds / 60);
		const hours = Math.floor(minutes / 60);
		const days = Math.floor(hours / 24);
		const weeks = Math.floor(days / 7);
		const years = Math.floor(days / 365);

		if (years > 0) return $i18n.t('{{COUNT}}y', { COUNT: years, context: 'time_ago' });
		if (weeks > 0) return $i18n.t('{{COUNT}}w', { COUNT: weeks, context: 'time_ago' });
		if (days > 0) return $i18n.t('{{COUNT}}d', { COUNT: days, context: 'time_ago' });
		if (hours > 0) return $i18n.t('{{COUNT}}h', { COUNT: hours, context: 'time_ago' });
		if (minutes > 0) return $i18n.t('{{COUNT}}m', { COUNT: minutes, context: 'time_ago' });
		return $i18n.t('1m', { context: 'time_ago' });
	}

	let mouseOver = false;
	let focusWithin = false;
	let menuOpen = false;
	let activeProfileId: string | null = null;
	let overflowOpen = false;

	let viewedAt: number | null = null;

	$: if (id === $chatId || id === $activeChatTabId) {
		viewedAt = updatedAt ?? Date.now() / 1000;
	}

	$: effectiveReadAt = Math.max(lastReadAt ?? 0, viewedAt ?? 0) || null;
	$: mark = $chatMarks[id] ?? null;

	$: unread =
		id !== $chatId &&
		!active &&
		(effectiveReadAt === null || (updatedAt !== null && updatedAt > effectiveReadAt));
	$: showInlineActions =
		id === $chatId ||
		confirmEdit ||
		mouseOver ||
		focusWithin ||
		menuOpen ||
		selected ||
		multiSelected;
	$: current =
		!$navigating?.to?.params?.folderId &&
		($pendingChatRequest && $pendingChatRequest.id === $page.params.id
			? id === $page.params.id
			: (id === $chatId && !$selectedFolder) || id === $activeChatTabId);
	$: chatItemClass = ` w-full flex justify-between rounded-xl px-2 py-1.5 ${
		current || confirmEdit
			? ($settings?.highContrastMode ?? false)
				? 'bg-base-1000/[0.035] dark:bg-base-0/[0.06] selected'
				: 'bg-base-1000/[0.035] dark:bg-base-0/[0.045] selected'
			: selected || multiSelected
				? ($settings?.highContrastMode ?? false)
					? 'bg-base-1000/[0.035] dark:bg-base-0/[0.055] selected'
					: 'bg-base-1000/[0.035] dark:bg-base-0/[0.045] selected'
				: $mobile
					? ''
					: ' hover:bg-base-100 dark:hover:bg-base-900 group-hover:bg-base-100 dark:group-hover:bg-base-900'
	}  whitespace-nowrap text-ellipsis transition`;

	const dragChatHandler = (event: DragEvent) => {
		if (readonly || !event.dataTransfer) return;
		event.dataTransfer.setData('text/plain', JSON.stringify({ type: 'chat', id }));
		event.dataTransfer.setData('application/x-open-webui-drag', '');
		event.dataTransfer.setData('application/x-open-webui-chat', id);
	};

	const selectChatHandler = (event?: MouseEvent) => {
		if (event && chatSelection && !event.metaKey && !event.ctrlKey && !event.altKey) {
			if (event.shiftKey || selecting) {
				event.preventDefault();
				event.stopPropagation();
				if (!readonly) chatSelection.select(id, event.shiftKey);
				return;
			}
			chatSelection.setAnchor(id);
		}
		dispatch('select');

		unread = false;
		lastReadAt = Date.now() / 1000;

		if ($mobile) {
			event?.preventDefault();
			void goto(`/c/${id}`);
			showSidebar.set(false);
		}
	};

	const pressChatHandler = (event: PointerEvent) => {
		if (event.pointerType !== 'mouse' || event.button !== 0 || selecting) return;
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
		if (id === $chatId || $openEmbeddedChatIds.has(id) || getCachedChat(id)) return;
		void requestChat(id);
	};

	const renameChatFromDoubleClick = async (e: MouseEvent) => {
		if ((readonly && !canRename) || selecting || e.shiftKey || $mutationReason) return;
		e.preventDefault();
		e.stopPropagation();

		doubleClicked = true;
		renameHandler();
	};

	let confirmEdit = false;
	let menuButtonElement: HTMLButtonElement;

	let chatTitle = '';

	const editChatTitle = async (id, title) => {
		title = title?.trim();
		if (!title) {
			toast.error($i18n.t('Title cannot be an empty string.'));
		} else {
			const res = await updateChatById(localStorage.token, id, {
				title: title
			}).catch((error) => {
				toast.error(`${error}`);
				return null;
			});
			if (!res) return;
			setChatTitle(id, title);

			if (id === $chatId) {
				_chatTitle.set(title);
			}

			await refreshSidebar(localStorage.token);

			dispatch('change');
		}
	};

	const refreshAfterChange = async (folderId: string | null = null, removed = false) => {
		const restoreFocus =
			document.activeElement === document.body || itemElement?.contains(document.activeElement);
		const menus = Array.from(document.getElementsByName('sidebar-chat-menu'));
		const index = menus.indexOf(menuButtonElement);
		const neighbors = [...menus.slice(index + 1), ...menus.slice(0, index).reverse()].map(
			(button) => button.id
		);

		await refreshSidebar(localStorage.token);
		await tick();
		if (!restoreFocus || document.activeElement !== document.body) return;

		const fallback = folderId ? 'sidebar-folders-button' : 'sidebar-chats-button';
		let target = removed
			? neighbors.map((id) => document.getElementById(id)).find(Boolean)
			: document.getElementById(`sidebar-chat-menu-${id}`);
		if (!target && folderId) target = document.getElementById(`folder-${folderId}-expand-button`);
		(target ?? document.getElementById(fallback))?.focus();
	};

	let showDeleteConfirm = false;
	let deleteFiles = true;
	let deleting = false;

	const deleteChatHandler = async (id: string) => {
		if (deleting) return;
		deleting = true;
		const deleted = await deleteChatById(localStorage.token, id, deleteFiles).catch((error) => {
			toast.error(`${error}`);
			return null;
		});
		if (deleted) {
			updateFolderChatLists({ id }, undefined, true);
			if ($chatId === id) {
				await goto('/');
				chatId.set('');
			}
			await refreshAfterChange(null, true);
			toast.success($i18n.t('Chat deleted.'));
		}
		deleting = false;
	};

	const unpinHandler = async () => {
		const chat = await toggleChatPinnedStatusById(localStorage.token, id).catch((error) => {
			toast.error(`${error}`);
			return null;
		});
		if (chat) await refreshAfterChange();
	};

	let archiving = false;

	const archiveChatHandler = async (id) => {
		if (archiving) return;
		archiving = true;

		try {
			await archiveChatById(localStorage.token, id);
			updateFolderChatLists({ id }, undefined, true);

			if (!archived && $chatId === id) {
				await goto('/');
				chatId.set('');
			}

			await refreshAfterChange(null, true);
			toast.success(archived ? $i18n.t('Chat unarchived.') : $i18n.t('Chat archived.'));
		} catch (error) {
			console.error('Error archiving chat:', error);
			toast.error($i18n.t('Failed to archive chat.'));
		} finally {
			archiving = false;
		}
	};

	const moveChatHandler = async (id: string, project: string | null) => {
		try {
			await updateChatFolderIdById(localStorage.token, id, project ?? undefined);
			await refreshAfterChange(project);
			toast.success(
				project ? $i18n.t('Chat moved successfully') : $i18n.t('Chat removed from the project.')
			);
		} catch (error) {
			toast.error(`${error}`);
		}
	};

	let itemElement: HTMLDivElement;

	let doubleClicked = false;

	const onClickOutside = (event) => {
		if (!itemElement.contains(event.target)) {
			if (confirmEdit) {
				if (chatTitle !== title) {
					editChatTitle(id, chatTitle);
				}

				confirmEdit = false;
				chatTitle = '';
			}
		}
	};

	onMount(() => {
		const el = itemElement;
		if (!el) return;

		document.addEventListener('click', onClickOutside, true);

		return () => {
			document.removeEventListener('click', onClickOutside, true);
		};
	});

	const chatTitleInputKeydownHandler = async (e: KeyboardEvent) => {
		if (e.isComposing || e.keyCode === 229) {
			return;
		}

		if (e.key === 'Enter') {
			e.preventDefault();

			if (chatTitle !== title) {
				editChatTitle(id, chatTitle);
			}
		}

		if (e.key === 'Enter' || e.key === 'Escape') {
			e.preventDefault();
			confirmEdit = false;
			chatTitle = '';
			await tick();
			menuButtonElement?.focus();
		}
	};

	const renameHandler = async () => {
		chatTitle = title;
		confirmEdit = true;

		await tick();

		setTimeout(() => {
			const input = document.getElementById(`chat-title-input-${id}`);
			if (input) {
				input.focus();
				input.select();
			}
		}, 0);
	};
</script>

{#snippet chatItemContent()}
	<ChatBubble className="-ml-px mr-2.5 size-3.5 shrink-0" strokeWidth="2" />
	{#if pendingApproval || active || unread || mark || $pendingChanges.has(id)}
		<div class="shrink-0 self-center pr-2">
			<div class="size-3 flex items-center justify-center">
				{#if pendingApproval}
					<div
						class="size-1.5 bg-yellow-500 rounded-full"
						role="status"
						aria-label={$i18n.t('Waiting for approval')}
						title={$i18n.t('Waiting for approval')}
					></div>
				{:else if mark?.needsInput}
					<div
						class="size-1.5 bg-yellow-500 rounded-full"
						role="status"
						aria-label={$i18n.t('Needs input')}
						title={$i18n.t('Needs input')}
					></div>
				{:else if active || mark?.running}
					<div role="status" aria-label={$i18n.t('Running')} title={$i18n.t('Running')}>
						<Spinner className="size-3" />
					</div>
				{:else if $pendingChanges.has(id)}
					<div
						class="size-2 rounded-full border border-base-400 border-dashed"
						role="status"
						aria-label={$i18n.t('Pending change')}
						title={$i18n.t('Pending change')}
					></div>
				{:else}
					<div
						class="size-1.5 bg-sky-500 rounded-full"
						role="status"
						aria-label={$i18n.t('Unread')}
						title={$i18n.t('Unread')}
					></div>
				{/if}
			</div>
		</div>
	{/if}

	<div class="flex self-center flex-1 w-full min-w-0">
		<div
			dir="auto"
			class="text-left self-center overflow-hidden w-full h-5 truncate {unread
				? 'font-normal text-base-800 dark:text-base-200'
				: ''} {($mobile || showInlineActions) && (!readonly || canRename) && !selecting
				? 'pr-12'
				: ''}"
		>
			{title}
		</div>
	</div>

	{#if updatedAt ?? createdAt}
		<span class="sr-only">
			{dayjs(((updatedAt ?? createdAt) as number) * 1000)
				.locale(getDayjsLocale($i18n.language))
				.fromNow()}
		</span>
	{/if}

	{#if (updatedAt ?? createdAt) && !showInlineActions && !($mobile && (!readonly || canRename))}
		<div
			class="shrink-0 self-center text-[0.625rem] text-base-400 dark:text-base-500 pl-2"
			aria-hidden="true"
		>
			{formatTimeAgo((updatedAt ?? createdAt) as number)}
		</div>
	{/if}
{/snippet}

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
	id="sidebar-chat-group"
	data-sidebar-chat-id={id}
	data-sidebar-chat-readonly={readonly}
	draggable={!readonly}
	on:dragstart={dragChatHandler}
	bind:this={itemElement}
	class=" w-full {className} relative group"
	on:mouseenter={() => {
		mouseOver = true;
	}}
	on:mouseleave={() => {
		mouseOver = false;
	}}
	on:focusin={() => {
		focusWithin = true;
	}}
	on:focusout={() => {
		focusWithin = false;
	}}
>
	{#if confirmEdit}
		<div
			id="sidebar-chat-item"
			class=" w-full flex justify-between rounded-xl px-2 py-1.5 {id === $chatId || confirmEdit
				? ($settings?.highContrastMode ?? false)
					? 'bg-base-1000/[0.035] dark:bg-base-0/[0.06] selected'
					: 'bg-base-1000/[0.035] dark:bg-base-0/[0.045] selected'
				: selected || multiSelected
					? ($settings?.highContrastMode ?? false)
						? 'bg-base-1000/[0.035] dark:bg-base-0/[0.055] selected'
						: 'bg-base-1000/[0.035] dark:bg-base-0/[0.045] selected'
					: 'hover:bg-base-100 dark:hover:bg-base-900 group-hover:bg-base-100 dark:group-hover:bg-base-900'}  whitespace-nowrap text-ellipsis relative transition"
		>
			<input
				aria-label={$i18n.t('Rename')}
				id="chat-title-input-{id}"
				bind:value={chatTitle}
				class=" bg-transparent w-full outline-hidden mr-10"
				on:keydown={chatTitleInputKeydownHandler}
				on:blur={async (e) => {
					if (doubleClicked) {
						e.preventDefault();
						e.stopPropagation();

						await tick();
						setTimeout(() => {
							const input = document.getElementById(`chat-title-input-${id}`);
							if (input) input.focus();
						}, 0);

						doubleClicked = false;
						return;
					}
				}}
			/>
		</div>
	{:else}
		<div id="sidebar-chat-item" class={chatItemClass}>
			{#if selecting}
				<button
					type="button"
					role="checkbox"
					aria-checked={multiSelected}
					disabled={readonly || $selectionBusy}
					aria-label={$i18n.t('Select {{name}}', { name: title })}
					class="mr-2 flex size-3.5 shrink-0 self-center items-center justify-center rounded border disabled:opacity-40 {multiSelected
						? 'border-base-900 bg-base-900 text-base-0 dark:border-base-200 dark:bg-base-200 dark:text-base-900'
						: 'border-base-300 dark:border-base-600'}"
					on:click|stopPropagation={(event) => chatSelection?.select(id, event.shiftKey)}
				>
					{#if multiSelected}<CheckIcon className="size-2.5" strokeWidth="2" />{/if}
				</button>
			{/if}
			{#if ownerUserId || participants.length > 1}
				<div class="flex items-center self-center shrink-0 mr-2">
					<ChatParticipants
						{participants}
						owner={ownerUserId ? { id: ownerUserId, name: ownerName } : null}
						avatarClass="size-3.5"
						bind:activeProfileId
						bind:overflowOpen
					/>
				</div>
			{/if}
			<CosChatStats {title} {stats} disabled={selecting || menuOpen}>
				{#snippet child({ props })}
					<a
						{...props}
						class="flex min-w-0 flex-1 items-center"
						href="/c/{id}"
						aria-label={chatTitle || title}
						aria-current={id === $chatId ? 'page' : undefined}
						on:pointerdown={pressChatHandler}
						on:click={selectChatHandler}
						on:dblclick={renameChatFromDoubleClick}
						draggable={!readonly}
					>
						{@render chatItemContent()}
					</a>
				{/snippet}
			</CosChatStats>
		</div>
	{/if}

	{#if (!readonly || (canRename && !confirmEdit)) && !selecting}
		<div
			id="sidebar-chat-item-menu"
			class="{$mobile
				? 'selected'
				: showInlineActions
					? 'selected'
					: 'hover-reveal'} absolute {className === 'pr-2'
				? 'right-[0.5rem]'
				: 'right-1'} inset-y-0 mr-1.5 flex items-center"
		>
			{#if !confirmEdit}
				<div class="flex self-center z-10 items-end">
					{#if pinned && !$mutationReason}
						<Tooltip content={$i18n.t('Unpin chat')}>
							<button
								type="button"
								id="sidebar-chat-unpin-{id}"
								aria-label={$i18n.t('Unpin chat')}
								class="flex size-5 items-center justify-center self-center dark:hover:text-base-0 transition m-0"
								on:click={unpinHandler}
							>
								<PinSlashIcon className="size-3.5" strokeWidth="1.5" />
							</button>
						</Tooltip>
					{/if}
					<ChatMenu
						{archived}
						{inProject}
						chatId={id}
						archiveChatHandler={() => {
							archiveChatHandler(id);
						}}
						{renameHandler}
						{moveChatHandler}
						deleteHandler={() => {
							showDeleteConfirm = true;
							deleteFiles = true;
						}}
						onPinChange={() => refreshAfterChange()}
						onOpen={() => {
							menuOpen = true;
							dispatch('select');
						}}
						onClose={() => {
							menuOpen = false;
							dispatch('unselect');
						}}
					>
						<button
							type="button"
							bind:this={menuButtonElement}
							id="sidebar-chat-menu-{id}"
							name="sidebar-chat-menu"
							aria-label={$i18n.t('Chat actions')}
							class="flex {($settings?.highContrastMode ?? false)
								? 'size-6'
								: 'size-5'} items-center justify-center self-center dark:hover:text-base-0 transition m-0"
						>
							<MoreHorizontalIcon className="size-3.5" strokeWidth="2" />
						</button>
					</ChatMenu>
				</div>
			{/if}
		</div>
	{/if}
</div>

<DeleteConfirmDialog
	bind:show={showDeleteConfirm}
	title={$i18n.t('Delete chat?')}
	confirmLabel={$i18n.t('Delete')}
	on:confirm={() => {
		deleteChatHandler(id);
	}}
>
	<div id="cos-delete-dialog-{id}" class="text-sm text-base-500 flex-1">
		<p class="line-clamp-3">
			{$i18n.t('This will delete')} <span class="font-normal">{title}</span>. {$i18n.t(
				'Deletion is permanent.'
			)}
		</p>
		<label class="mt-2 flex items-center gap-2">
			<input type="checkbox" bind:checked={deleteFiles} />
			{$i18n.t('Delete files')}
		</label>
	</div>
</DeleteConfirmDialog>
