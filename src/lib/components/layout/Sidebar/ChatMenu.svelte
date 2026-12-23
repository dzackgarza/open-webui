<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { getContext, setContext, tick } from 'svelte';

	import fileSaver from 'file-saver';
	const { saveAs } = fileSaver;

	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import DropdownSub from '$lib/components/common/DropdownSub.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import {
		getChatById,
		getChatPinnedStatusById,
		toggleChatPinnedStatusById
	} from '$lib/apis/chats';
	import { folders, settings, user } from '$lib/stores';
	import { createMessagesList } from '$lib/utils';
	import { saveChatPdf, saveTextPdf } from '$lib/utils/pdf';
	import { getOutputText } from '$lib/components/chat/Messages/structuredOutput';
	import { getCitations, getLinkedText } from '$lib/utils/citations';
	import ArchiveBoxIcon from '$lib/components/icons/ArchiveBox.svelte';
	import DownloadIcon from './icons/Download.svelte';
	import EditPencilIcon from './icons/EditPencil.svelte';
	import FolderIcon from '$lib/components/icons/Folder.svelte';
	import LockIcon from './icons/Lock.svelte';
	import Messages from '$lib/components/chat/Messages.svelte';
	import PinIcon from './icons/Pin.svelte';
	import PinSlashIcon from './icons/PinSlash.svelte';
	import ShareIcon from './icons/Share.svelte';
	import TrashIcon from './icons/Trash.svelte';
	import Unavailable from './Unavailable.svelte';
	import { mutationReason } from '$lib/cos';

	const i18n = getContext('i18n');
	setContext('exporting', true);

	export let archiveChatHandler: Function;
	export let renameHandler: Function;
	export let deleteHandler: Function;
	export let moveChatHandler: (id: string, project: string | null) => unknown;
	export let onPinChange: (chat: { pinned: boolean }) => void;
	export let onOpen: () => void = () => {};
	export let onClose: Function;

	export let chatId = '';
	export let archived = false;
	export let inProject = false;

	$: projects = $folders as { id: string; name: string }[];

	let show = false;
	let pinned = false;

	let chat = null;
	let showFullMessages = false;

	const pinHandler = async () => {
		const chat = await toggleChatPinnedStatusById(localStorage.token, chatId).catch((error) => {
			toast.error(`${error}`);
			return null;
		});
		if (chat) onPinChange(chat);
	};

	const checkPinned = async () => {
		pinned = await getChatPinnedStatusById(localStorage.token, chatId);
	};

	const getChatAsText = async (chat) => {
		const history = chat.chat.history;
		const messages = createMessagesList(history, history.currentId);
		const chatText = messages.reduce((a, message, i, arr) => {
			const content = getLinkedText(
				getOutputText(message.output) || message.content || '',
				getCitations(message.sources)
			);
			return `${a}### ${message.role.toUpperCase()}\n${content}\n\n`;
		}, '');

		return chatText.trim();
	};

	const downloadTxt = async () => {
		const chat = await getChatById(localStorage.token, chatId);
		if (!chat) {
			return;
		}

		const chatText = await getChatAsText(chat);
		let blob = new Blob([chatText], {
			type: 'text/plain'
		});

		saveAs(blob, `chat-${chat.chat.title}.txt`);
	};

	const downloadPdf = async () => {
		chat = await getChatById(localStorage.token, chatId);
		if (!chat) {
			return;
		}

		const filename = `chat-${chat.chat.title}.pdf`;
		if (!($settings?.stylizedPdfExport ?? true)) {
			await saveTextPdf(await getChatAsText(chat), filename);
			return;
		}

		showFullMessages = true;
		await tick();
		try {
			await saveChatPdf(document.getElementById('full-messages-container')!, filename);
		} finally {
			showFullMessages = false;
		}
	};

	const downloadJSONExport = async () => {
		const chat = await getChatById(localStorage.token, chatId);

		if (chat) {
			let blob = new Blob([JSON.stringify([chat])], {
				type: 'application/json'
			});
			saveAs(blob, `chat-export-${Date.now()}.json`);
		}
	};

	$: if (show) {
		checkPinned();
	}
</script>

{#if chat && showFullMessages}
	<div class="hidden w-full h-full flex-col">
		<div id="full-messages-container">
			<Messages
				className="h-full flex pt-4 pb-8 w-full"
				chatId={`chat-preview-${chat?.id ?? ''}`}
				user={$user}
				readOnly={true}
				history={chat.chat.history}
				messages={chat.chat.messages}
				autoScroll={true}
				sendMessage={() => {}}
				continueResponse={() => {}}
				regenerateResponse={() => {}}
				messagesCount={null}
				editCodeBlock={false}
			/>
		</div>
	</div>
{/if}

<Dropdown
	closeOnSelect
	bind:show
	onOpenChange={(state) => {
		if (state) {
			onOpen();
		} else {
			onClose();
		}
	}}
>
	<Tooltip content={$i18n.t('Chat actions')}>
		<slot />
	</Tooltip>

	<div slot="content">
		<DropdownMenu className="select-none min-w-[12.5rem] transition">
			{#if $mutationReason}
				<Unavailable label={pinned ? $i18n.t('Unpin') : $i18n.t('Pin')} reason={$mutationReason}>
					{#if pinned}<PinSlashIcon className="size-3.5" strokeWidth="1.5" />{:else}<PinIcon
							className="size-3.5"
							strokeWidth="1.5"
						/>{/if}
				</Unavailable>
			{:else}
				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					on:click={() => {
						pinHandler();
					}}
				>
					{#if pinned}
						<PinSlashIcon className="size-3.5" strokeWidth="1.5" />
						<div class="flex items-center">{$i18n.t('Unpin')}</div>
					{:else}
						<PinIcon className="size-3.5" strokeWidth="1.5" />
						<div class="flex items-center">{$i18n.t('Pin')}</div>
					{/if}
				</button>
			{/if}

			{#if $mutationReason}
				<Unavailable label={$i18n.t('Rename')} reason={$mutationReason}
					><EditPencilIcon className="size-3.5" strokeWidth="1.5" /></Unavailable
				>
			{:else}
				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					on:click={() => {
						renameHandler();
					}}
				>
					<EditPencilIcon className="size-3.5" strokeWidth="1.5" />
					<div class="flex items-center">{$i18n.t('Rename')}</div>
				</button>
			{/if}

			<Unavailable label={$i18n.t('Share')}
				><ShareIcon className="size-3.5" strokeWidth="1.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Lock')}><LockIcon className="size-3.5" /></Unavailable>
			{#if $mutationReason}
				<Unavailable label={$i18n.t('Move to project')} reason={$mutationReason}
					><FolderIcon className="size-3.5" /></Unavailable
				>
				{#if inProject}
					<Unavailable label={$i18n.t('Remove from project')} reason={$mutationReason}
						><FolderIcon className="size-3.5" /></Unavailable
					>
				{/if}
			{:else}
				<DropdownSub contentClass="select-none z-50">
					<button
						role="menuitem"
						slot="trigger"
						draggable="false"
						class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					>
						<FolderIcon className="size-3.5" />
						<div class="flex items-center">{$i18n.t('Move to project')}</div>
					</button>
					{#each projects as project (project.id)}
						<button
							role="menuitem"
							draggable="false"
							class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
							on:click={() => {
								show = false;
								moveChatHandler(chatId, project.id);
							}}
						>
							<FolderIcon className="size-3.5 shrink-0" />
							<div class="truncate">{project.name}</div>
						</button>
					{/each}
				</DropdownSub>
				{#if inProject}
					<button
						role="menuitem"
						draggable="false"
						class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
						on:click={() => {
							show = false;
							moveChatHandler(chatId, null);
						}}
					>
						<FolderIcon className="size-3.5" />
						<div class="flex items-center">{$i18n.t('Remove from project')}</div>
					</button>
				{/if}
			{/if}

			<DropdownSub contentClass="select-none z-50">
				<button
					role="menuitem"
					slot="trigger"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
				>
					<DownloadIcon className="size-3.5" strokeWidth="1.5" />
					<div class="flex items-center">{$i18n.t('Download')}</div>
				</button>

				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					on:click={() => {
						downloadJSONExport();
					}}
				>
					<div class="flex items-center line-clamp-1">{$i18n.t('Export chat (.json)')}</div>
				</button>

				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					on:click={() => {
						downloadTxt();
					}}
				>
					<div class="flex items-center line-clamp-1">{$i18n.t('Plain text (.txt)')}</div>
				</button>

				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 select-none w-full"
					on:click={() => {
						toast.promise(downloadPdf(), {
							loading: $i18n.t('Preparing download...'),
							error: $i18n.t('Download failed')
						});
					}}
				>
					<div class="flex items-center line-clamp-1">{$i18n.t('PDF document (.pdf)')}</div>
				</button>
			</DropdownSub>

			<hr class="border-base-50/30 dark:border-base-800/30 mx-1 my-0.5" />

			{#if $mutationReason}
				<Unavailable
					label={archived ? $i18n.t('Unarchive') : $i18n.t('Archive')}
					reason={$mutationReason}
					><ArchiveBoxIcon className="size-3.5" strokeWidth="1.7" /></Unavailable
				>
			{:else}
				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					on:click={() => {
						archiveChatHandler();
					}}
				>
					<ArchiveBoxIcon className="size-3.5" strokeWidth="1.7" />
					<div class="flex items-center">
						{archived ? $i18n.t('Unarchive') : $i18n.t('Archive')}
					</div>
				</button>
			{/if}

			{#if $mutationReason}
				<Unavailable label={$i18n.t('Delete')} reason={$mutationReason}
					><TrashIcon className="size-3.5" strokeWidth="1.5" /></Unavailable
				>
			{:else}
				<button
					role="menuitem"
					draggable="false"
					class="flex h-[1.6875rem] gap-2 items-center rounded-xl px-2 text-[0.8125rem] cursor-pointer hover:bg-base-100 dark:hover:bg-base-900 w-full"
					on:click={() => {
						deleteHandler();
					}}
				>
					<TrashIcon className="size-3.5" strokeWidth="1.5" />
					<div class="flex items-center">{$i18n.t('Delete')}</div>
				</button>
			{/if}
		</DropdownMenu>
	</div>
</Dropdown>
