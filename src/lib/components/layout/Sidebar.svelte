<script lang="ts">
	import { toast } from 'svelte-sonner';
	import equal from 'fast-deep-equal';
	import { v4 as uuidv4 } from 'uuid';
	import Sortable from 'sortablejs';

	import { goto } from '$app/navigation';
	import type { AppLayoutContext } from '$lib/types';
	import { pageTabKey } from '$lib/components/chat/Tabs/tabs';
	import { page } from '$app/stores';
	import {
		user,
		chats,
		settings,
		chatId,
		tags,
		folders as _folders,
		showSidebar,
		showTabs,
		showSearch,
		showSettings,
		mobile,
		pinnedChats,
		pinnedNotes,
		channels,
		socket,
		onSocketRestored,
		config,
		visiblePinnedModels,
		visibleControls,
		selectedFolder,
		WEBUI_NAME,
		sidebarWidth
	} from '$lib/stores';
	import {
		allLoaded,
		loadNextChatListPage,
		refreshChatList,
		refreshFolderChatLists,
		refreshSidebar,
		registerFolderRefreshHandler,
		setAllChatsRead,
		setChatActive,
		setChatReadAt,
		chatListView,
		setChatListView
	} from '$lib/stores/chatList';
	import {
		folderStates,
		markFolderChatsDirty,
		updateFolderChatLists,
		updateFolderDetails,
		removeFolderState
	} from '$lib/stores/folderStates';
	import { onMount, getContext, setContext, tick, onDestroy } from 'svelte';
	import { writable } from 'svelte/store';

	const i18n: any = getContext('i18n');
	const appLayout = getContext<AppLayoutContext | undefined>('appLayout');

	$: canImportChats = $user?.role === 'admin' || ($user?.permissions?.chat?.import ?? true);

	import {
		getAllTags,
		toggleChatPinnedStatusById,
		getChatById,
		updateChatFolderIdById,
		importChats,
		deleteAllChats,
		archiveChatById,
		deleteChatById,
		getChatListBySearchText,
		markChatsRead
	} from '$lib/apis/chats';
	import {
		createNewFolder,
		getFolders,
		getSharedFolders,
		updateFolderParentIdById
	} from '$lib/apis/folders';
	import { createNewNote, getPinnedNoteList, toggleNotePinnedStatusById } from '$lib/apis/notes';
	import { updateUserSettings } from '$lib/apis/users';
	import { createNoteHandler } from '$lib/components/notes/utils';
	import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';

	import InboxButton from './InboxButton.svelte';
	import InboxHost from './InboxHost.svelte';
	import InboxPanel from './InboxPanel.svelte';
	let inboxHost: InboxHost;
	let inboxPanel: InboxPanel;
	$: inboxOpened =
		$config?.features?.enable_notifications &&
		!!$page.state.inbox &&
		$page.state.inboxUserId === $user?.id;
	import InboxBadge from './InboxBadge.svelte';
	import { inboxCount } from '$lib/stores/inbox';
	import SettingsIcon from '../icons/Settings.svelte';
	import ChatItem from './Sidebar/ChatItem.svelte';
	import Spinner from '../common/Spinner.svelte';
	import Loader from '../common/Loader.svelte';
	import SidebarSection from './Sidebar/Section.svelte';
	import Tooltip from '../common/Tooltip.svelte';
	import Folders from './Sidebar/Folders.svelte';
	import SharedFolderItem from './Sidebar/SharedFolderItem.svelte';
	import { getChannels, createNewChannel } from '$lib/apis/channels';
	import ChannelModal from './Sidebar/ChannelModal.svelte';
	import ChannelItem from './Sidebar/ChannelItem.svelte';
	import SearchModal from './SearchModal.svelte';
	import FolderModal from './Sidebar/Folders/FolderModal.svelte';
	import PinnedModelList from './Sidebar/PinnedModelList.svelte';
	import PinnedNoteList from './Sidebar/PinnedNoteList.svelte';
	import CalendarIcon from './Sidebar/icons/Calendar.svelte';
	import ClockIcon from './Sidebar/icons/Clock.svelte';
	import CodeIcon from './Sidebar/icons/Code.svelte';
	import EditPencilIcon from './Sidebar/icons/EditPencil.svelte';
	import NotesIcon from './Sidebar/icons/Notes.svelte';
	import SearchIcon from './Sidebar/icons/Search.svelte';
	import Sidebar from '../icons/Sidebar.svelte';
	import WorkspaceIcon from './Sidebar/icons/Workspace.svelte';
	import HotkeyHint from '../common/HotkeyHint.svelte';
	import Dropdown from '../common/Dropdown.svelte';
	import DropdownMenu from '../common/DropdownMenu.svelte';
	import CheckIcon from '../icons/Check.svelte';
	import ChevronRight from '../icons/ChevronRight.svelte';
	import DropdownSub from '../common/DropdownSub.svelte';
	import ArchiveBoxIcon from '../icons/ArchiveBox.svelte';
	import GarbageBinIcon from '../icons/GarbageBin.svelte';
	import XMarkIcon from '../icons/XMark.svelte';
	import ConfirmDialog from '../common/ConfirmDialog.svelte';
	import MoreHorizontalIcon from './Sidebar/icons/MoreHorizontal.svelte';
	import MobileSwipePanel from '../common/MobileSwipePanel.svelte';
	import Unavailable from './Sidebar/Unavailable.svelte';
	import GridIcon from '../icons/Grid.svelte';
	import CubeIcon from '../icons/Cube.svelte';
	import GlobeAltIcon from '../icons/GlobeAlt.svelte';
	import ChatBubbleDottedIcon from '../icons/ChatBubbleDotted.svelte';
	import BellIcon from '../icons/Bell.svelte';
	import CosActivity from './CosActivity.svelte';
	import OrganizeIcon from '$lib/components/icons/Folder.svelte';
	import CosSyncStatus from './CosSyncStatus.svelte';
	import SparklesIcon from './Sidebar/icons/Sparkles.svelte';
	import PhotoIcon from '../icons/Photo.svelte';
	import PlusIcon from './Sidebar/icons/Plus.svelte';
	import { activityOpen, chatMarks, keepView, local, savedView } from '$lib/cos';

	const DEFAULT_PINNED_ITEMS = ['notes', 'workspace'];

	let scrollTop = 0;

	let navElement: HTMLDivElement;
	let openSidebarButton: HTMLButtonElement;
	let closeSidebarButton: HTMLButtonElement;
	let shiftKey = false;

	let selectedChatId = null;
	const selectedChatIds = writable(new Set<string>());
	const selectionBusy = writable(false);
	let selectionAnchor: string | null = null;
	const chatSelection = {
		ids: selectedChatIds,
		busy: selectionBusy,
		setAnchor(id: string) {
			if (!$selectionBusy) selectionAnchor = id;
		},
		clear() {
			if ($selectionBusy) return;
			selectedChatIds.set(new Set());
			selectionAnchor = null;
		},
		select(id: string, shift = false) {
			if ($selectionBusy) return;
			const visible = [
				...new Set(
					Array.from(navElement?.querySelectorAll<HTMLElement>('[data-sidebar-chat-id]') ?? [])
						.filter(
							(element) =>
								element.getClientRects().length > 0 &&
								element.dataset.sidebarChatReadonly !== 'true'
						)
						.map((element) => element.dataset.sidebarChatId!)
				)
			];
			const index = visible.indexOf(id);
			if (index < 0) return;
			const next = new Set([...$selectedChatIds].filter((id) => visible.includes(id)));
			const remove = next.has(id);
			const start = selectionAnchor === null ? -1 : visible.indexOf(selectionAnchor);
			if (shift && !remove && start >= 0) {
				for (const id of visible.slice(Math.min(start, index), Math.max(start, index) + 1)) {
					next.add(id);
				}
			} else if (remove) {
				next.delete(id);
			} else {
				next.add(id);
			}
			if (!shift || start < 0) selectionAnchor = id;
			selectedChatIds.set(next);
		}
	};
	let showDeleteSelectedConfirm = false;
	let deleteSelectedIds: string[] = [];
	$: canDeleteChats = $user?.role === 'admin' || ($user?.permissions?.chat?.delete ?? true);
	setContext('sidebar-chat-selection', chatSelection);

	const applySelectedChatAction = async (action: 'archive' | 'delete', ids: string[]) => {
		if ($selectionBusy || ids.length === 0 || (action === 'delete' && !canDeleteChats)) return;
		selectionBusy.set(true);
		const succeeded = new Set<string>();
		try {
			for (const id of ids) {
				try {
					const result = await (action === 'archive' ? archiveChatById : deleteChatById)(
						localStorage.token,
						id
					);
					if (!result) throw new Error('Chat action failed');
					updateFolderChatLists({ id }, undefined, true);
					succeeded.add(id);
				} catch (error) {
					console.error(`Failed to ${action} chat:`, error);
				}
			}
			selectedChatIds.update(
				(selected) => new Set([...selected].filter((id) => !succeeded.has(id)))
			);
			if (succeeded.size > 0) {
				toast.success(
					$i18n.t(action === 'archive' ? '{{count}} chats archived.' : '{{count}} chats deleted.', {
						count: succeeded.size
					})
				);
				if (succeeded.has($chatId)) {
					await goto('/');
					chatId.set('');
				}
				await Promise.all([
					refreshSidebar(localStorage.token),
					...(action === 'delete'
						? [getAllTags(localStorage.token).then((value) => tags.set(value))]
						: [])
				]);
			}
		} catch (error) {
			toast.error(`${error}`);
		} finally {
			if (succeeded.size < ids.length) {
				toast.error(
					$i18n.t('Could not update {{count}} chats. They remain selected so you can try again.', {
						count: ids.length - succeeded.size
					})
				);
			}
			selectionBusy.set(false);
			if ($selectedChatIds.size === 0) chatSelection.clear();
		}
	};

	$: selectedChatId = $chatId || null;

	let showCreateChannel = false;

	let chatListLoading = false;
	let chatListReady = false;
	$: allChatsLoaded = $chats !== null && allLoaded;

	let showCreateFolderModal = false;

	let showPinnedModels = true;
	let showPinnedNotes = false;
	let showChannels = false;
	$: channelGroups = [
		$channels.filter((channel) => channel.type !== 'group' && channel.type !== 'dm'),
		$channels.filter((channel) => channel.type === 'group'),
		$channels.filter((channel) => channel.type === 'dm')
	].filter((group) => group.length > 0);
	let showFolders = false;
	let showSharedFolders = false;
	let showChatsMenu = false;
	let showExplore = false;
	const railViews = [
		['Space', '/space', GridIcon],
		['Scheduled', '/scheduled', ClockIcon],
		['Plugins', '/plugins', CubeIcon]
	] as const;
	$: chatListMenus = [
		{
			label: $i18n.t('Organisation'),
			key: 'organisation',
			choices: [
				{ value: 'project', label: $i18n.t('By project') },
				{ value: 'list', label: $i18n.t('In one list') }
			]
		},
		{
			label: $i18n.t('Sort'),
			key: 'sort',
			choices: [
				{ value: 'updated', label: $i18n.t('Last updated') },
				{ value: 'manual', label: $i18n.t('Manual order'), unavailable: true }
			]
		},
		{
			label: $i18n.t('Filter'),
			key: 'filter',
			choices: [
				{ value: 'all', label: $i18n.t('All') },
				{ value: 'work', label: $i18n.t('Work'), unavailable: true },
				{ value: 'chat', label: $i18n.t('Chat'), unavailable: true },
				{ value: 'project', label: $i18n.t('Project chats'), unavailable: true }
			]
		}
	] as const;

	let listState: { known: number; completeListAt: string | null } | null = null;
	const readListState = async () => {
		const { chats: counts, completeListAt } = await local('/api/account');
		listState = {
			known: counts.reduce((sum: number, row: { n: number }) => sum + row.n, 0),
			completeListAt
		};
	};
	const revealProject = () => {
		showFolders = true;
	};

	let folders: Record<string, any> = {};
	type SelectedSidebarFolder = { id: string } | null;
	let folderRegistry: Record<
		string,
		{
			setFolderItems?: (append?: boolean, refresh?: boolean) => unknown;
			setChatActive?: (chatId: string, active: boolean, pendingApproval: boolean) => boolean;
			setChatReadAt?: (chatId: string, lastReadAt: number) => boolean;
			setAllChatsRead?: () => unknown;
		}
	> = {};

	let newFolderId = null;

	let sharedFolders: any[] = [];

	let retainedFolderId: string | null = null;
	$: if ($selectedFolder?.id) {
		const id = $selectedFolder.id;
		const details = $folderStates[id]?.details;
		if (details) {
			retainedFolderId = id;
			const display = {
				name: details.name,
				meta: details.meta,
				write_access: details.write_access,
				access_grants: details.access_grants
			};
			const current = {
				name: $selectedFolder.name,
				meta: $selectedFolder.meta,
				write_access: $selectedFolder.write_access,
				access_grants: $selectedFolder.access_grants
			};
			if (!equal(display, current)) selectedFolder.set({ ...$selectedFolder, ...display });
		} else if (!$folderStates[id] && retainedFolderId === id) {
			selectedFolder.set(null);
			if ($page.url.pathname.startsWith('/folders/')) void goto('/');
		}
	} else retainedFolderId = null;

	const initSelectedFolderChats = (folder: SelectedSidebarFolder) => {
		if (!folder?.id) {
			return;
		}

		folderRegistry[folder.id]?.setFolderItems?.(false, false);
	};

	$: initSelectedFolderChats($selectedFolder as SelectedSidebarFolder);

	$: pinnedRows = [
		...$pinnedChats.map((chat) => ({ chat, project: null, at: chat.pinned_at ?? 0 })),
		...Object.values(folders)
			.filter((folder) => folder.pinned && folder.name)
			.map((project) => ({ chat: null, project, at: project.pinned_at ?? 0 }))
	].sort((a, b) => b.at - a.at);

	const initFolders = async () => {
		if ($config?.features?.enable_folders === false) {
			return;
		}

		const [folderList, sharedFolderList] = await Promise.all([
			getFolders(localStorage.token).catch((error) => {
				return [];
			}),
			getSharedFolders(localStorage.token).catch((error) => {
				return [];
			})
		]);
		_folders.set(folderList.sort((a, b) => b.updated_at - a.updated_at));

		sharedFolders = sharedFolderList;
		const folderMap: Record<string, any> = {};

		for (const folder of folderList) {
			folderMap[folder.id] = { ...(folderMap[folder.id] || {}), ...folder };

			if (newFolderId && folder.id === newFolderId) {
				folderMap[folder.id].new = true;
				newFolderId = null;
			}
		}

		for (const folder of folderList) {
			if (folder.parent_id) {
				if (!folderMap[folder.parent_id]) {
					folderMap[folder.parent_id] = {};
				}

				folderMap[folder.parent_id].childrenIds = folderMap[folder.parent_id].childrenIds
					? [...folderMap[folder.parent_id].childrenIds, folder.id]
					: [folder.id];

				folderMap[folder.parent_id].childrenIds.sort((a, b) => {
					return folderMap[b].updated_at - folderMap[a].updated_at;
				});
			}
		}

		for (const sf of sharedFolders) {
			if (folderMap[sf.id]) {
				folderMap[sf.id].showOwnerInfo = true;
				continue;
			}
			folderMap[sf.id] = { ...sf, shared: true };
		}

		for (const sf of sharedFolders) {
			if (folderMap[sf.id]?.shared && sf.parent_id && folderMap[sf.parent_id]) {
				folderMap[sf.parent_id].childrenIds = folderMap[sf.parent_id].childrenIds
					? [...new Set([...folderMap[sf.parent_id].childrenIds, sf.id])]
					: [sf.id];
			}
		}

		folders = folderMap;
	};

	const createFolder = async ({ name, parent_id }) => {
		name = name?.trim();
		if (!name) {
			toast.error($i18n.t('Folder name cannot be empty.'));
			return;
		}

		const siblings = Object.values(folders).filter((folder) => folder.parent_id === parent_id);
		if (siblings.find((folder) => folder.name.toLowerCase() === name.toLowerCase())) {
			let i = 1;
			while (
				siblings.find((folder) => folder.name.toLowerCase() === `${name} ${i}`.toLowerCase())
			) {
				i++;
			}

			name = `${name} ${i}`;
		}

		const tempId = uuidv4();
		folders = {
			...folders,
			[tempId]: {
				id: tempId,
				name: name,
				parent_id: parent_id,
				created_at: Date.now(),
				updated_at: Date.now()
			}
		};

		const res = await createNewFolder(localStorage.token, {
			name,
			parent_id
		}).catch((error) => {
			toast.error(`${error}`);
			return null;
		});

		if (res) {
			await initFolders();
			showFolders = true;
		}
	};

	$: canUseChannels =
		$config?.features?.enable_channels &&
		($user?.role === 'admin' || ($user?.permissions?.features?.channels ?? true));
	$: if (canUseChannels) initChannels();

	const initChannels = async () => {
		if (!canUseChannels) {
			return;
		}

		const res = await getChannels(localStorage.token).catch((error) => {
			return null;
		});

		if (res) {
			channels.set(res);
		}
	};

	const initChatList = async () => {
		console.log('initChatList');
		chatListReady = false;

		await Promise.all([
			(async () => {
				console.log('Init tags');
				const _tags = await getAllTags(localStorage.token);
				tags.set(_tags);
			})(),
			(async () => {
				if (
					$config?.features?.enable_notes &&
					($user?.role === 'admin' || ($user?.permissions?.features?.notes ?? true))
				) {
					console.log('Init pinned notes');
					const _pinnedNotes = await getPinnedNoteList(localStorage.token).catch(() => []);
					pinnedNotes.set(_pinnedNotes);
				}
			})(),
			(async () => {
				console.log('Init chat list');
				await refreshChatRows();
			})()
		]);
	};

	const initSidebarData = async () => {
		await initChatList();
	};

	const refreshChatRows = async () => {
		markFolderChatsDirty();
		const result = await refreshChatList(localStorage.token, { refreshPinned: true });
		if (result.accepted) {
			await initFolders();
			await Promise.all(Object.values(folderRegistry).map((folder) => folder?.setFolderItems?.()));
			chatListReady = true;
		}
	};

	const loadMoreChats = async () => {
		if (chatListLoading || allChatsLoaded || !$showSidebar) {
			return;
		}

		chatListLoading = true;

		await loadNextChatListPage(localStorage.token);

		chatListLoading = false;
	};

	const applyFolderUnreadCounts = (folderUnreadCounts: Record<string, number>) => {
		folders = Object.fromEntries(
			Object.entries(folders).map(([id, folder]) => [
				id,
				id in folderUnreadCounts ? { ...folder, unread_count: folderUnreadCounts[id] } : folder
			])
		);
		_folders.update((folderList) =>
			folderList.map((folder) =>
				folder.id in folderUnreadCounts
					? { ...folder, unread_count: folderUnreadCounts[folder.id] }
					: folder
			)
		);
	};

	const applyChatReadState = (data) => {
		if (data?.folder_unread_counts) {
			applyFolderUnreadCounts(data.folder_unread_counts);
		}

		if (data?.chat_id && typeof data?.last_read_at === 'number') {
			setChatReadAt(data.chat_id, data.last_read_at);
			for (const folder of Object.values(folderRegistry)) {
				folder?.setChatReadAt?.(data.chat_id, data.last_read_at);
			}
		}
	};

	const importChatHandler = async (items, pinned = false, folderId = null) => {
		if (!canImportChats) {
			toast.error($i18n.t('Access prohibited'));
			return;
		}

		console.log('importChatHandler', items, pinned, folderId);
		for (const item of items) {
			console.log(item);
			if (item.chat) {
				await importChats(localStorage.token, [
					{
						chat: item.chat,
						meta: item?.meta ?? {},
						pinned: pinned,
						folder_id: folderId,
						created_at: item?.created_at ?? null,
						updated_at: item?.updated_at ?? null
					}
				]);
			}
		}

		initChatList();
	};

	const inputFilesHandler = async (files) => {
		console.log(files);

		for (const file of files) {
			const reader = new FileReader();
			reader.onload = async (e) => {
				const content = e.target.result;

				try {
					const chatItems = JSON.parse(content);
					importChatHandler(chatItems);
				} catch {
					toast.error($i18n.t(`Invalid file format.`));
				}
			};

			reader.readAsText(file);
		}
	};

	const tagEventHandler = async (type, tagName, chatId) => {
		console.log(type, tagName, chatId);
		if (type === 'delete') {
			initChatList();
		} else if (type === 'add') {
			initChatList();
		}
	};

	let draggedOver = false;

	const onDragOver = (e) => {
		e.preventDefault();

		if (e.dataTransfer?.types?.includes('Files')) {
			draggedOver = true;
		} else {
			draggedOver = false;
		}
	};

	const onDragLeave = () => {
		draggedOver = false;
	};

	const onDrop = async (e) => {
		e.preventDefault();
		console.log(e);

		if (e.dataTransfer?.files) {
			const inputFiles = Array.from(e.dataTransfer?.files);

			if (inputFiles && inputFiles.length > 0) {
				console.log(inputFiles);
				inputFilesHandler(inputFiles);
			}
		}

		draggedOver = false;
	};

	const onKeyDown = (e) => {
		if (
			e.key === 'Escape' &&
			!inboxOpened &&
			$selectedChatIds.size > 0 &&
			!showDeleteSelectedConfirm
		) {
			e.preventDefault();
			chatSelection.clear();
		}
		if (e.key === 'Shift') {
			shiftKey = true;
		}
	};

	const onKeyUp = (e) => {
		if (e.key === 'Shift') {
			shiftKey = false;
		}
	};

	const onFocus = () => {};

	const onBlur = () => {
		shiftKey = false;
		selectedChatId = null;
	};

	const closeMobileSidebar = () => {
		if ($mobile) {
			showSidebar.set(false);
		}
	};

	const MIN_WIDTH = 220;
	const MAX_WIDTH = 480;
	let viewportWidth = 320;
	$: mobileWidth = Math.min(380, Math.max(0, viewportWidth - 40));

	let isResizing = false;
	let activePointerId: number | null = null;
	let activeResizer: HTMLElement | null = null;

	let startWidth = 0;
	let startClientX = 0;

	const resizeStartHandler = (e: PointerEvent) => {
		if ($mobile) return;

		e.preventDefault();
		isResizing = true;
		activePointerId = e.pointerId;
		activeResizer = e.currentTarget as HTMLElement;
		activeResizer.setPointerCapture?.(e.pointerId);

		startClientX = e.clientX;
		startWidth = $sidebarWidth ?? 245;

		document.body.style.userSelect = 'none';
	};

	const resizeEndHandler = (e?: PointerEvent) => {
		if (!isResizing) return;
		if (e && activePointerId !== null && e.pointerId !== activePointerId) return;

		isResizing = false;

		if (activePointerId !== null && activeResizer?.hasPointerCapture?.(activePointerId)) {
			activeResizer.releasePointerCapture(activePointerId);
		}
		activePointerId = null;
		activeResizer = null;

		document.body.style.userSelect = '';
		localStorage.setItem('sidebarWidth', String($sidebarWidth));
	};

	const resizeSidebarHandler = (endClientX: number) => {
		const dx = endClientX - startClientX;
		const newSidebarWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + dx));

		sidebarWidth.set(newSidebarWidth);
		document.documentElement.style.setProperty('--sidebar-width', `${newSidebarWidth}px`);
	};

	const resizeKeyHandler = (e: KeyboardEvent) => {
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

		e.preventDefault();
		const delta = e.key === 'ArrowLeft' ? -10 : 10;
		sidebarWidth.set(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, ($sidebarWidth ?? 245) + delta)));
		localStorage.setItem('sidebarWidth', String($sidebarWidth));
	};

	onDestroy(() => {
		if (isResizing) {
			document.body.style.userSelect = '';
		}
	});

	onMount(() =>
		onSocketRestored(() => {
			initChannels();
			refreshChatRows();
		})
	);

	onMount(async () => {
		try {
			const width = Number(localStorage.getItem('sidebarWidth'));
			if (!Number.isNaN(width) && width >= MIN_WIDTH && width <= MAX_WIDTH) {
				sidebarWidth.set(width);
			}
		} catch {}

		document.documentElement.style.setProperty('--sidebar-width', `${$sidebarWidth}px`);
		sidebarWidth.subscribe((w) => {
			document.documentElement.style.setProperty('--sidebar-width', `${w}px`);
		});

		let { sidebar: kept } = await savedView;
		showSidebar.set(!$mobile && kept);

		const unsubscribers = [
			mobile.subscribe((value) => {
				if ($showSidebar && value) {
					showSidebar.set(false);
				}

				if ($showSidebar && !value) {
					const navElement = document.getElementsByTagName('nav')[0];
					if (navElement) {
						navElement.style['-webkit-app-region'] = 'drag';
					}
				}
			}),
			showSidebar.subscribe(async (value) => {
				if (!$mobile && value !== kept) {
					kept = value;
					void keepView({ sidebar: value });
				}

				const navElement = document.getElementsByTagName('nav')[0];

				if (navElement) {
					if ($mobile) {
						if (!value) {
							navElement.style['-webkit-app-region'] = 'drag';
						} else {
							navElement.style['-webkit-app-region'] = 'no-drag';
						}
					} else {
						navElement.style['-webkit-app-region'] = 'drag';
					}
				}
			})
		];

		window.addEventListener('cos-list', initChatList);
		window.addEventListener('cos-list', readListState);
		window.addEventListener('cos-project', revealProject);
		window.addEventListener('keydown', onKeyDown);
		window.addEventListener('keyup', onKeyUp);

		window.addEventListener('focus', onFocus);
		window.addEventListener('blur', onBlur);

		const dropZone = document.getElementById('sidebar');
		if (dropZone) {
			dropZone.addEventListener('dragover', onDragOver);
			dropZone.addEventListener('drop', onDrop);
			dropZone.addEventListener('dragleave', onDragLeave);
		}

		const socketInstance = $socket;
		socketInstance?.on('events', chatActiveEventHandler);

		const unregisterFolderRefreshHandler = registerFolderRefreshHandler(async (folderId, chat) => {
			if (folderId === null) {
				return initFolders();
			}

			if (folderId) {
				return folderRegistry[folderId]?.setFolderItems?.();
			}

			return Promise.all(Object.values(folderRegistry).map((folder) => folder?.setFolderItems?.()));
		});

		await tick();
		await Promise.all([initSidebarData(), readListState()]);

		return () => {
			unsubscribers.forEach((unsubscriber) => unsubscriber());

			window.removeEventListener('cos-list', initChatList);
			window.removeEventListener('cos-list', readListState);
			window.removeEventListener('cos-project', revealProject);
			window.removeEventListener('keydown', onKeyDown);
			window.removeEventListener('keyup', onKeyUp);

			window.removeEventListener('focus', onFocus);
			window.removeEventListener('blur', onBlur);

			if (dropZone) {
				dropZone.removeEventListener('dragover', onDragOver);
				dropZone.removeEventListener('drop', onDrop);
				dropZone.removeEventListener('dragleave', onDragLeave);
			}

			socketInstance?.off('events', chatActiveEventHandler);

			unregisterFolderRefreshHandler();
		};
	});

	const chatActiveEventHandler = async (event: {
		chat_id: string;
		message_id: string;
		data: {
			type: string;
			data: {
				active?: boolean;
				pending_approval?: boolean;
				folder_id?: string | null;
				last_read_at?: number;
				folder_unread_counts?: Record<string, number>;
			};
		};
	}) => {
		if (event.data?.type === 'chat:active') {
			updateFolderChatLists({
				id: event.chat_id,
				active: event.data.data?.active ?? false,
				pending_approval: event.data.data?.pending_approval ?? false
			});
			const eventData = event.data.data ?? {};
			if (eventData.folder_unread_counts) {
				applyFolderUnreadCounts(eventData.folder_unread_counts);
			}
			const active = eventData.active ?? false;
			const pendingApproval = eventData.pending_approval ?? false;
			const found = setChatActive(event.chat_id, active, pendingApproval);
			let foundInFolder = false;
			for (const folder of Object.values(folderRegistry)) {
				foundInFolder =
					folder?.setChatActive?.(event.chat_id, active, pendingApproval) || foundInFolder;
			}
			if (!foundInFolder && active && eventData.folder_id) {
				await folderRegistry[eventData.folder_id]?.setFolderItems?.();
			}
			if (!found && active) {
				await refreshChatRows();
			}
		} else if (event.data?.type === 'chat:list') {
			if (typeof event.data.data?.last_read_at === 'number')
				updateFolderChatLists({ id: event.chat_id, last_read_at: event.data.data.last_read_at });
			const eventData = event.data.data ?? {};
			const folderUnreadCounts = eventData.folder_unread_counts;
			if (folderUnreadCounts) {
				applyFolderUnreadCounts(folderUnreadCounts);
			}

			if (typeof eventData.last_read_at === 'number') {
				setChatReadAt(event.chat_id, eventData.last_read_at);
				for (const folder of Object.values(folderRegistry)) {
					folder?.setChatReadAt?.(event.chat_id, eventData.last_read_at);
				}
				return;
			}

			await refreshChatRows();
			if (eventData.folder_id) {
				await folderRegistry[eventData.folder_id]?.setFolderItems?.();
			}
		}
	};

	const openSidebarPage = (href: string, label = '') => {
		const url = new URL(href, location.origin);
		if (!appLayout?.openPageTab || url.origin !== location.origin || !pageTabKey(url)) return false;
		appLayout.openPageTab({ href: url.pathname + url.search + url.hash, label });
		closeMobileSidebar();
		return true;
	};
	const sidebarLinkClickHandler = (event: MouseEvent) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
			return;
		const link = (event.target as Element)?.closest<HTMLAnchorElement>('#sidebar a[href]');
		if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
		if (link.closest('#sidebar-chat-item')?.querySelector('[role="checkbox"]')) return;
		if (link.pathname.startsWith('/c/') && link.pathname !== `/c/${$chatId}`) return;
		if (link.pathname === '/' && !link.search) return;
		if (openSidebarPage(link.href, link.getAttribute('aria-label') || link.textContent?.trim())) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
	};

	const sidebarPageDragHandler = (event: DragEvent) => {
		if (!(event.target instanceof Element) || !event.dataTransfer) return;
		const link =
			event.target.closest<HTMLAnchorElement>('#sidebar a[href]') ??
			(event.target.closest('#sidebar')
				? event.target.querySelector<HTMLAnchorElement>('a[href]')
				: null);
		if (!link) return;
		const url = new URL(link.href);
		if (
			url.origin !== location.origin ||
			!pageTabKey(url) ||
			url.pathname.startsWith('/c/') ||
			(url.pathname === '/' && !url.search)
		)
			return;
		const item = {
			type: 'page',
			href: url.pathname + url.search + url.hash,
			label: link.getAttribute('aria-label') || link.textContent?.trim() || ''
		};
		event.dataTransfer.setData('application/x-open-webui-page', JSON.stringify(item));
		event.dataTransfer.setData('application/x-open-webui-drag', '');
		event.dataTransfer.setData('text/plain', JSON.stringify(item));
		event.dataTransfer.effectAllowed = 'copyMove';
	};

	const newChatHandler = async (event?: MouseEvent) => {
		if (event && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
		event?.preventDefault();
		selectedChatId = null;
		selectedFolder.set(null);
		closeMobileSidebar();

		if (appLayout?.initNewChat) await appLayout.initNewChat({ preserveTabs: true });
		else await goto('/');
	};

	const openSettingsDialog = async () => {
		showSettings.set(true);
		if ($mobile) {
			await tick();
			showSidebar.set(false);
		}
	};

	const isWindows = /Windows/i.test(navigator.userAgent);
</script>

{#snippet projectRows(pinnedId: string | null)}
	<Folders
		bind:folderRegistry
		{folders}
		{pinnedId}
		{shiftKey}
		onFolderUnreadCounts={applyFolderUnreadCounts}
		onDelete={(folderId) => {
			for (const childId of Object.keys(folders)) {
				let parentId = childId;
				while (parentId && parentId !== folderId) parentId = folders[parentId]?.parent_id;
				if (parentId) removeFolderState(childId);
			}
			let id = $selectedFolder?.id;
			while (id && id !== folderId) id = folders[id]?.parent_id;
			if (id) selectedFolder.set(null);
			initChatList();
		}}
		on:update={() => {
			initChatList();
		}}
		on:import={(e) => {
			const { folderId, items } = e.detail;
			importChatHandler(items, false, folderId);
		}}
		on:change={async () => {
			initChatList();
		}}
	/>
{/snippet}

<ConfirmDialog
	bind:show={showDeleteSelectedConfirm}
	title={$i18n.t('Delete {{count}} chats?', { count: deleteSelectedIds.length })}
	confirmLabel={$i18n.t('Delete')}
	on:confirm={() => applySelectedChatAction('delete', deleteSelectedIds)}
/>

<ChannelModal
	bind:show={showCreateChannel}
	onSubmit={async (payload: any) => {
		let { type, name, is_private, access_grants, group_ids, user_ids } = payload ?? {};
		name = name?.trim();

		if (type === 'dm') {
			if (!user_ids || user_ids.length === 0) {
				toast.error($i18n.t('Please select at least one user for Direct Message channel.'));
				return;
			}
		} else {
			if (!name) {
				toast.error($i18n.t('Channel name cannot be empty.'));
				return;
			}
		}

		const res = await createNewChannel(localStorage.token, {
			type: type,
			name: name,
			is_private: is_private,
			access_grants: access_grants,
			group_ids: group_ids,
			user_ids: user_ids
		}).catch((error) => {
			toast.error(`${error}`);
			return null;
		});

		if (res) {
			$socket.emit('join-channels', { auth: { token: $user?.token } });
			await initChannels();
			showCreateChannel = false;
			showChannels = true;
			if (!openSidebarPage(`/channels/${res.id}`, res.name)) goto(`/channels/${res.id}`);
		}
	}}
/>

{#if $config?.features?.enable_folders && ($user?.role === 'admin' || ($user?.permissions?.features?.folders ?? true))}
	<FolderModal
		bind:show={showCreateFolderModal}
		onSubmit={async (folder) => {
			await createFolder(folder);
			showCreateFolderModal = false;
		}}
	/>
{/if}

<svelte:document on:click|capture={sidebarLinkClickHandler} />

<svelte:window
	on:dragstart|capture={sidebarPageDragHandler}
	bind:innerWidth={viewportWidth}
	on:pointermove={(e) => {
		if (!isResizing) return;
		if (activePointerId !== null && e.pointerId !== activePointerId) return;
		resizeSidebarHandler(e.clientX);
	}}
	on:pointerup={resizeEndHandler}
	on:pointercancel={resizeEndHandler}
/>

{#if $config?.features?.enable_notifications}
	{#key $user?.id}<InboxHost bind:this={inboxHost} panel={inboxPanel} />{/key}
{/if}

<MobileSwipePanel
	open={$showSidebar}
	enabled={$mobile}
	blocked={!!$showTabs}
	width={$mobile ? mobileWidth : $sidebarWidth}
	onOpenChange={(open) => showSidebar.set(open)}
	let:visible
	let:progress
	let:panelStyle
	let:backdropStyle
>
	<!-- svelte-ignore a11y-no-static-element-interactions -->

	{#if visible}
		<div
			class="fixed md:hidden z-40 top-0 right-0 left-0 bottom-0 bg-base-1000 w-full min-h-screen h-screen flex justify-center overflow-hidden overscroll-contain {progress >
			0.02
				? ''
				: 'pointer-events-none'}"
			style={backdropStyle}
			on:mousedown={() => {
				showSidebar.set(false);
			}}
		></div>
	{/if}

	<CosActivity />
	<SearchModal
		bind:show={$showSearch}
		onClose={() => {
			if ($mobile) {
				showSidebar.set(false);
			}
		}}
	/>

	<button
		id="sidebar-new-chat-button"
		class="hidden"
		on:click={() => {
			newChatHandler();
		}}
	/>

	{#if !$mobile && !$showSidebar}
		<div
			class="w-[calc(42px*var(--app-text-scale,1))] shrink-0 pt-0.5 pb-1 px-1 flex flex-col justify-between text-base-700 dark:text-base-300 hover:bg-base-50/30 dark:hover:bg-base-800/30 h-full z-10 transition-all border-e-[0.5px] border-base-50 dark:border-base-850/30"
			id="sidebar"
			role="navigation"
			aria-label={$i18n.t(inboxOpened ? 'Notifications' : 'Chat history')}
		>
			<div
				class="flex flex-col flex-1 {isWindows ? 'cursor-pointer' : 'cursor-[e-resize]'}"
				role="presentation"
				on:click={async () => {
					showSidebar.set(!$showSidebar);
					await tick();
					closeSidebarButton?.focus();
				}}
			>
				<div class="pb-0.5">
					<Tooltip
						content={$showSidebar ? $i18n.t('Close Sidebar') : $i18n.t('Open Sidebar')}
						placement="right"
					>
						<button
							bind:this={openSidebarButton}
							id="sidebar-open-button"
							class="flex size-8.5 shrink-0 items-center justify-center transition group {isWindows
								? 'cursor-pointer'
								: 'cursor-[e-resize]'}"
							aria-label={`${$i18n.t('Open Sidebar')}${$config?.features?.enable_notifications && $inboxCount ? ` · ${$i18n.t('Notifications')} (${$inboxCount})` : ''}`}
						>
							<div
								class="self-center relative flex size-[calc(30px*var(--app-text-scale,1))] items-center justify-center rounded-lg transition group-hover:bg-base-100 dark:group-hover:bg-base-900"
							>
								<!-- LICENSE covers this Open WebUI sidebar logo.
							Do not alter, remove, obscure, or replace it except as LICENSE permits:
							https://docs.openwebui.com/license. -->
								<img
									src="{WEBUI_BASE_URL}/static/favicon.png"
									class="sidebar-new-chat-icon size-5 rounded-full group-hover:hidden"
									alt=""
								/>

								<Sidebar className="size-4 hidden group-hover:flex" />
								<InboxBadge className="-top-0.5 -translate-x-0.5 text-[0.5625rem]" />
							</div>
						</button>
					</Tooltip>
				</div>

				<div class="-gap-0.5">
					<div class="">
						<Tooltip content={$i18n.t('New Chat')} placement="right">
							<a
								class=" cursor-pointer flex size-8 items-center justify-center transition group"
								href="/"
								draggable="false"
								on:click={async (e) => {
									e.stopImmediatePropagation();
									e.preventDefault();

									newChatHandler();
								}}
								aria-label={$i18n.t('New Chat')}
							>
								<div
									class="self-center flex size-[calc(30px*var(--app-text-scale,1))] items-center justify-center rounded-lg transition group-hover:bg-base-100 dark:group-hover:bg-base-900"
								>
									<EditPencilIcon className="size-4" strokeWidth="1.5" />
								</div>
							</a>
						</Tooltip>
					</div>

					<div>
						<Tooltip content={$i18n.t('Search')} placement="right">
							<button
								class=" cursor-pointer flex size-8 items-center justify-center transition group"
								on:click={(e) => {
									e.stopImmediatePropagation();
									e.preventDefault();

									showSearch.set(true);
								}}
								draggable="false"
								aria-label={$i18n.t('Search')}
							>
								<div
									class="self-center flex size-[calc(30px*var(--app-text-scale,1))] items-center justify-center rounded-lg transition group-hover:bg-base-100 dark:group-hover:bg-base-900"
								>
									<SearchIcon className="size-4" strokeWidth="1.5" />
								</div>
							</button>
						</Tooltip>
					</div>

					{#each railViews as [name, href, icon] (href)}
						<Tooltip content={$i18n.t(name)} placement="right">
							<a
								class="group flex size-8 cursor-pointer items-center justify-center transition"
								{href}
								draggable="false"
								aria-label={$i18n.t(name)}
								on:click={(event) => {
									event.stopPropagation();
									event.preventDefault();
									goto(href);
								}}
							>
								<div
									class="flex size-[calc(30px*var(--app-text-scale,1))] items-center justify-center rounded-lg transition group-hover:bg-base-100 dark:group-hover:bg-base-900"
								>
									<svelte:component this={icon} className="size-4" strokeWidth="1.5" />
								</div>
							</a>
						</Tooltip>
					{/each}
					<Dropdown closeOnSelect bind:show={showExplore}>
						<Tooltip content={$i18n.t('Explore')} placement="right">
							<button
								type="button"
								class="group flex size-8 cursor-pointer items-center justify-center transition"
								aria-label={$i18n.t('Explore')}
								on:click={(event) => {
									event.stopPropagation();
									showExplore = !showExplore;
								}}
							>
								<div
									class="flex size-[calc(30px*var(--app-text-scale,1))] items-center justify-center rounded-lg transition group-hover:bg-base-100 dark:group-hover:bg-base-900"
								>
									<SparklesIcon className="size-4" strokeWidth="1.5" />
								</div>
							</button>
						</Tooltip>
						<DropdownMenu slot="content" className="w-44">
							<button type="button" on:click={() => goto('/images')}>
								<PhotoIcon className="size-3.5" />
								<span class="flex-1 text-left">{$i18n.t('Images')}</span>
							</button>
						</DropdownMenu>
					</Dropdown>
					<Unavailable variant="icon" label={$i18n.t('Sites')}
						><GlobeAltIcon className="size-4" strokeWidth="1.5" /></Unavailable
					>
				</div>
			</div>

			<div>
				<Tooltip content={$i18n.t('Settings')} placement="right">
					<button
						id="sidebar-rail-settings-button"
						type="button"
						class="cursor-pointer flex size-8.5 items-center justify-center transition group"
						aria-label={$i18n.t('Settings')}
						on:click={openSettingsDialog}
					>
						<div
							class="self-center flex size-[calc(30px*var(--app-text-scale,1))] items-center justify-center rounded-lg transition group-hover:bg-base-100 dark:group-hover:bg-base-900"
						>
							<SettingsIcon className="size-4" strokeWidth="1.5" />
							<HotkeyHint name="openSettings" className="sr-only" />
						</div>
					</button>
				</Tooltip>
			</div>
		</div>
	{/if}

	{#if visible || !$mobile}
		<div
			bind:this={navElement}
			id={visible ? 'sidebar' : undefined}
			role="navigation"
			aria-label={$i18n.t('Chat history')}
			aria-hidden={!$showSidebar}
			inert={!$showSidebar}
			class="h-screen max-h-[100dvh] min-h-screen select-none {$mobile
				? visible
					? 'bg-base-50 dark:bg-base-950 z-50'
					: 'bg-transparent z-0 pointer-events-none'
				: `bg-base-50 dark:bg-base-950 z-50 ${$showSidebar ? '' : 'pointer-events-none'}`} shrink-0 text-base-700 dark:text-base-300 text-[0.8125rem] leading-5 fixed top-0 left-0 overflow-x-hidden
        "
			style={$mobile
				? `${panelStyle} --sidebar-width: ${mobileWidth}px;`
				: `width: ${$showSidebar ? 'var(--sidebar-width)' : '0'}; transition: width 250ms cubic-bezier(0.22, 1, 0.36, 1);`}
			data-state={$showSidebar}
		>
			<div
				class=" my-auto flex flex-col justify-between h-screen max-h-[100dvh] w-[var(--sidebar-width)] overflow-x-hidden scrollbar-hidden z-50 border-e border-base-50 dark:border-base-850/30"
			>
				<div
					class="sidebar {$mobile
						? 'px-0.75 pt-1 pb-1 -mb-2'
						: 'px-1 pt-0.5 pb-0.5'} flex shrink-0 justify-between space-x-1 text-base-600 dark:text-base-400 sticky top-0 z-10"
				>
					<a
						class="flex items-center rounded-xl size-8.5 {$mobile
							? 'h-full'
							: 'shrink-0'} justify-center hover:bg-base-100 dark:hover:bg-base-900 transition no-drag-region"
						href="/"
						draggable="false"
						aria-label={$i18n.t('New Chat')}
						on:click={newChatHandler}
					>
						<!-- LICENSE covers this Open WebUI sidebar logo.
					Do not alter, remove, obscure, or replace it except as LICENSE permits:
					https://docs.openwebui.com/license. -->
						<img
							crossorigin="anonymous"
							src="{WEBUI_BASE_URL}/static/favicon.png"
							class="sidebar-new-chat-icon size-5 rounded-full"
							alt=""
						/>
					</a>

					<a href="/" class="flex min-w-0 flex-1 px-0.5" on:click={newChatHandler}>
						<!-- LICENSE covers this Open WebUI sidebar name.
					Do not alter, remove, obscure, or replace it except as LICENSE permits:
					https://docs.openwebui.com/license. -->
						<div
							id="sidebar-webui-name"
							class=" self-center truncate font-normal text-base-700 dark:text-base-200"
						>
							{$WEBUI_NAME}
						</div>
					</a>
					<div class="flex shrink-0 items-center gap-px">
						{#if $config?.features?.enable_notifications}<InboxButton
								onClose={() => inboxHost.close()}
							/>{/if}
						<Tooltip
							content={$showSidebar ? $i18n.t('Close Sidebar') : $i18n.t('Open Sidebar')}
							placement="bottom"
						>
							<button
								bind:this={closeSidebarButton}
								class="flex size-[1.875rem] justify-center items-center rounded-lg hover:bg-base-100 dark:hover:bg-base-900 transition {isWindows
									? 'cursor-pointer'
									: 'cursor-[w-resize]'}"
								on:click={async () => {
									showSidebar.set(!$showSidebar);
									await tick();
									openSidebarButton?.focus();
								}}
								aria-label={$showSidebar ? $i18n.t('Close Sidebar') : $i18n.t('Open Sidebar')}
							>
								<div class=" self-center">
									<Sidebar className="size-4" />
								</div>
							</button>
						</Tooltip>
					</div>

					<div
						class="{!inboxOpened && scrollTop > 0
							? 'visible'
							: 'invisible'} sidebar-bg-gradient-to-b bg-linear-to-b from-base-50 dark:from-base-950 to-transparent from-50% pointer-events-none absolute inset-0 -z-10 -mb-6"
					></div>
				</div>

				{#if $config?.features?.enable_notifications}
					{#key $user?.id}
						<InboxPanel
							bind:this={inboxPanel}
							active={inboxOpened}
							onClose={() => void inboxHost.close()}
							onSelect={(item) => inboxHost.select(item)}
						/>
					{/key}
				{/if}

				<div
					class="relative flex flex-col flex-1 overflow-y-auto scrollbar-hidden space-y-1.5 {$mobile
						? 'pt-1.5'
						: ''} pb-2.5"
					style:display={inboxOpened ? 'none' : undefined}
					on:scroll={(e) => {
						if (e.target.scrollTop === 0) {
							scrollTop = 0;
						} else {
							scrollTop = e.target.scrollTop;
						}
					}}
				>
					<div class="pb-1">
						<div class="px-1 flex justify-center text-base-700 dark:text-base-300">
							<button
								id="sidebar-search-button"
								class="group grow flex items-center space-x-2 rounded-xl px-2 py-1.5 hover:bg-base-100 dark:hover:bg-base-900 transition outline-none"
								on:click={() => {
									showSearch.set(true);
								}}
								draggable="false"
								aria-label={$i18n.t('Search')}
							>
								<div class="self-center flex size-4 shrink-0 items-center justify-center">
									<SearchIcon strokeWidth="1.5" className="size-4" />
								</div>

								<div class="flex flex-1 self-center translate-y-[0.5px]">
									<div class=" self-center text-[0.8125rem] leading-5">{$i18n.t('Search')}</div>
								</div>
								<HotkeyHint name="search" className=" hover-reveal " />
							</button>
						</div>

						<div class="px-1 flex justify-center text-base-700 dark:text-base-300">
							<a
								id="sidebar-new-chat-button"
								class="group grow flex items-center space-x-2 rounded-xl px-2 py-1.5 hover:bg-base-100 dark:hover:bg-base-900 transition outline-none"
								href="/"
								draggable="false"
								on:click={newChatHandler}
								aria-label={$i18n.t('New Chat')}
							>
								<div class="self-center flex size-4 shrink-0 items-center justify-center">
									<EditPencilIcon className="size-4" strokeWidth="1.5" />
								</div>

								<div class="flex flex-1 self-center translate-y-[0.5px]">
									<div class=" self-center text-[0.8125rem] leading-5">{$i18n.t('New Chat')}</div>
								</div>

								<HotkeyHint name="newChat" className=" hover-reveal " />
							</a>
						</div>

						<div class="px-1 flex text-base-700 dark:text-base-300">
							<Unavailable variant="row" label={$i18n.t('Dot')}
								><ChatBubbleDottedIcon className="size-4" strokeWidth="1.5" /></Unavailable
							>
						</div>
						<div class="px-1 flex text-base-700 dark:text-base-300">
							<button
								id="sidebar-activity-button"
								class="group grow flex items-center space-x-2 rounded-xl px-2 py-1.5 hover:bg-base-100 dark:hover:bg-base-900 transition outline-none"
								type="button"
								on:click={() => activityOpen.set(true)}
							>
								<div class="self-center flex size-4 shrink-0 items-center justify-center">
									<BellIcon className="size-4" strokeWidth="1.5" />
								</div>
								<div class="flex flex-1 self-center translate-y-[0.5px]">
									<div class=" self-center text-[0.8125rem] leading-5">{$i18n.t('Activity')}</div>
								</div>
								{#if Object.keys($chatMarks).length > 0}
									<span
										id="sidebar-activity-count"
										class="self-center text-xs tabular-nums text-base-500 dark:text-base-400"
										>{Object.keys($chatMarks).length}</span
									>
								{/if}
							</button>
						</div>
						<div class="px-1">
							<button
								class="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-[0.8125rem] hover:bg-base-100 dark:hover:bg-base-900"
								on:click={() =>
									goto('/organize', { state: { returnTo: location.pathname + location.search } })}
							>
								<OrganizeIcon /> Organize
							</button>
						</div>
					</div>

					{#if $visiblePinnedModels.length > 0}
						<SidebarSection
							id="sidebar-models"
							bind:open={showPinnedModels}
							name={$i18n.t('Models')}
							dragAndDrop={false}
						>
							<PinnedModelList bind:selectedChatId {shiftKey} />
						</SidebarSection>
					{/if}

					{#if ($config?.features?.enable_notes ?? false) && ($user?.role === 'admin' || ($user?.permissions?.features?.notes ?? true)) && $pinnedNotes.length > 0}
						<SidebarSection
							id="sidebar-pinned-notes"
							bind:open={showPinnedNotes}
							name={$i18n.t('Notes')}
							dragAndDrop={false}
							onAdd={async () => {
								const note = await createNoteHandler('New Note');
								if (note) {
									if (!openSidebarPage(`/notes/${note.id}`, note.title)) goto(`/notes/${note.id}`);
								}
							}}
							onAddLabel={$i18n.t('New Note')}
						>
							<PinnedNoteList bind:selectedChatId />
						</SidebarSection>
					{/if}

					{#if $config?.features?.enable_channels && ($user?.role === 'admin' || ($user?.permissions?.features?.channels ?? true))}
						<SidebarSection
							id="sidebar-channels"
							bind:open={showChannels}
							name={$i18n.t('Channels')}
							dragAndDrop={false}
							onAdd={$user?.role === 'admin' || ($user?.permissions?.features?.channels ?? true)
								? async () => {
										await tick();

										setTimeout(() => {
											showCreateChannel = true;
										}, 0);
									}
								: null}
							onAddLabel={$i18n.t('Create Channel')}
						>
							{#each channelGroups as group, groupIdx}
								{#if groupIdx > 0}
									<hr class=" border-base-100/40 dark:border-base-800/10 my-1.5 w-full" />
								{/if}
								{#each group as channel (channel.id)}
									<ChannelItem
										{channel}
										onUpdate={async () => {
											await initChannels();
										}}
									/>
								{/each}
							{/each}
						</SidebarSection>
					{/if}

					{#if pinnedRows.length > 0}
						<SidebarSection
							id="sidebar-pinned"
							on:import={(e) => {
								importChatHandler(e.detail, true);
							}}
							on:drop={async (e) => {
								const { type, id, item } = e.detail;

								if (type === 'chat') {
									let chat = await getChatById(localStorage.token, id).catch((error) => {
										return null;
									});
									if (!chat && item) {
										if (!canImportChats) {
											toast.error($i18n.t('Access prohibited'));
											return;
										}

										chat = await importChats(localStorage.token, [
											{
												chat: item.chat,
												meta: item?.meta ?? {},
												pinned: false,
												folder_id: null,
												created_at: item?.created_at ?? null,
												updated_at: item?.updated_at ?? null
											}
										]);
									}

									if (chat) {
										console.log(chat);
										if (chat.folder_id) {
											const res = await updateChatFolderIdById(
												localStorage.token,
												chat.id,
												null
											).catch((error) => {
												toast.error(`${error}`);
												return null;
											});

											if (res) {
												updateFolderChatLists(res, null);
												chat = res;
											}
										}

										if (!chat.pinned) {
											const res = await toggleChatPinnedStatusById(localStorage.token, chat.id);
										}

										await initChatList();
										void refreshFolderChatLists();
									}
								}
							}}
							name={$i18n.t('Pinned')}
						>
							<div role="list">
								{#each pinnedRows as { chat, project } (project ? `pinned-project-${project.id}` : `pinned-chat-${chat.id}`)}
									{#if project}
										{@render projectRows(project.id)}
									{:else}
										<div role="listitem">
											<ChatItem
												className=""
												pinned
												id={chat.id}
												title={chat.title}
												stats={chat.stats}
												createdAt={chat.created_at}
												updatedAt={chat.updated_at}
												active={chat.active ?? false}
												pendingApproval={chat.pending_approval ?? false}
												{shiftKey}
												selected={selectedChatId === chat.id}
												on:select={() => {
													selectedChatId = chat.id;
												}}
												on:unselect={() => {
													selectedChatId = null;
												}}
												on:change={async () => {
													initChatList();
												}}
												onReadStateChange={applyChatReadState}
												on:tag={(e) => {
													const { type, name } = e.detail;
													tagEventHandler(type, name, chat.id);
												}}
											/>
										</div>
									{/if}
								{/each}
							</div>
						</SidebarSection>
					{/if}

					{#if $config?.features?.enable_folders && ($user?.role === 'admin' || ($user?.permissions?.features?.folders ?? true))}
						<SidebarSection
							id="sidebar-folders"
							bind:open={showFolders}
							name={$i18n.t('Projects')}
							dragAndDrop={false}
							on:drop={async (e) => {
								const { type, id, item } = e.detail;

								if (type === 'folder') {
									if (folders[id].parent_id === null) {
										return;
									}

									const res = await updateFolderParentIdById(localStorage.token, id, null).catch(
										(error) => {
											toast.error(`${error}`);
											return null;
										}
									);

									if (res) {
										updateFolderDetails(id, res);
										await initFolders();
									}
								}
							}}
						>
							<svelte:fragment slot="action">
								<Unavailable variant="icon" label={$i18n.t('New project')}
									><PlusIcon className="size-3.5" /></Unavailable
								>
							</svelte:fragment>
							{@render projectRows(null)}
						</SidebarSection>
					{/if}

					<SidebarSection
						id="sidebar-chats"
						name={$i18n.t('Recents')}
						dragAndDrop={false}
						on:change={async (e) => {
							selectedFolder.set(null);
						}}
						on:import={(e) => {
							importChatHandler(e.detail);
						}}
						on:drop={async (e) => {
							const { type, id, item } = e.detail;

							if (type === 'chat') {
								let chat = await getChatById(localStorage.token, id).catch((error) => {
									return null;
								});
								if (!chat && item) {
									if (!canImportChats) {
										toast.error($i18n.t('Access prohibited'));
										return;
									}

									chat = await importChats(localStorage.token, [
										{
											chat: item.chat,
											meta: item?.meta ?? {},
											pinned: false,
											folder_id: null,
											created_at: item?.created_at ?? null,
											updated_at: item?.updated_at ?? null
										}
									]);
								}

								if (chat) {
									console.log(chat);
									if (!chat.folder_id && !chat.pinned) {
										return;
									}

									if (chat.folder_id) {
										const res = await updateChatFolderIdById(
											localStorage.token,
											chat.id,
											null
										).catch((error) => {
											toast.error(`${error}`);
											return null;
										});

										folderRegistry[chat.folder_id]?.setFolderItems();

										if (res) {
											updateFolderChatLists(res, null);
											chat = res;
										}
									}

									if (chat.pinned) {
										const res = await toggleChatPinnedStatusById(localStorage.token, chat.id);
									}

									await initChatList();
									void refreshFolderChatLists();
								}
							} else if (type === 'folder') {
								if (folders[id].parent_id === null) {
									return;
								}

								const res = await updateFolderParentIdById(localStorage.token, id, null).catch(
									(error) => {
										toast.error(`${error}`);
										return null;
									}
								);

								if (res) {
									await initFolders();
								}
							}
						}}
					>
						<svelte:fragment slot="action">
							<Dropdown bind:show={showChatsMenu} align="start">
								<Tooltip content={$i18n.t('Chat sidebar options')}>
									<button
										type="button"
										class="flex items-center justify-center w-7 h-7 rounded-lg text-base-300 hover:text-base-500 dark:text-base-600 dark:hover:text-base-400 transition-colors duration-100"
										aria-label={$i18n.t('Chat sidebar options')}
									>
										<MoreHorizontalIcon className="size-3.5" strokeWidth="2" />
									</button>
								</Tooltip>

								<div slot="content">
									<DropdownMenu className="min-w-[10.625rem]">
										{#each chatListMenus as menu (menu.key)}
											{@const current = menu.choices.find(
												(choice) => choice.value === $chatListView[menu.key]
											)}
											<DropdownSub
												contentClass="select-none z-50 max-h-80 overflow-y-auto"
												maxWidth={320}
												sideOffset={6}
											>
												<button
													slot="trigger"
													type="button"
													class="flex h-[1.6875rem] w-full cursor-pointer select-none items-center gap-2 rounded-xl px-2 text-left text-[0.8125rem] outline-hidden"
												>
													<span class="min-w-0 flex-1 truncate text-left">{menu.label}</span>
													<span class="truncate text-base-500 dark:text-base-400"
														>{current?.label}</span
													>
													<ChevronRight
														className="size-3.5 shrink-0 text-base-400 rtl:rotate-180"
													/>
												</button>
												{#each menu.choices as choice (choice.value)}
													{#if 'unavailable' in choice}
														<Unavailable label={choice.label} />
													{:else}
														<button
															type="button"
															role="menuitemradio"
															aria-checked={choice.value === current?.value}
															on:click={() => {
																showChatsMenu = false;
																if (choice.value !== current?.value) {
																	setChatListView(localStorage.token, {
																		[menu.key]: choice.value
																	});
																}
															}}
														>
															<span class="flex-1 text-left">{choice.label}</span>
															{#if choice.value === current?.value}<CheckIcon
																	className="size-3! shrink-0"
																/>{/if}
														</button>
													{/if}
												{/each}
											</DropdownSub>
										{/each}
										<hr class="border-base-50/30 dark:border-base-800/30" />
										<Unavailable label={$i18n.t('Select')} />
									</DropdownMenu>
								</div>
							</Dropdown>
						</svelte:fragment>

						<div class=" flex-1 flex flex-col overflow-y-auto scrollbar-hidden">
							<div class="pt-1.5">
								{#if $chats}
									<div role="list">
										{#each $chats as chat, idx (`chat-${chat?.id ?? idx}`)}
											<div role="listitem">
												<ChatItem
													className=""
													id={chat.id}
													title={chat.title}
													stats={chat.stats}
													createdAt={chat.created_at}
													updatedAt={chat.updated_at}
													archived={chat.archived === true}
													active={chat.active ?? false}
													pendingApproval={chat.pending_approval ?? false}
													{shiftKey}
													selected={selectedChatId === chat.id}
													on:select={() => {
														selectedChatId = chat.id;
													}}
													on:unselect={() => {
														selectedChatId = null;
													}}
													on:change={async () => {
														initChatList();
													}}
													onReadStateChange={applyChatReadState}
													on:tag={(e) => {
														const { type, name } = e.detail;
														tagEventHandler(type, name, chat.id);
													}}
												/>
											</div>
										{/each}
									</div>

									{#if listState && $chats.length === 0 && $pinnedChats.length === 0}
										<div class="px-2.5 py-1 text-xs text-base-500">
											<p>{$i18n.t('The local copy has no chats.')}</p>
											<button
												type="button"
												class="mt-1 underline underline-offset-2"
												on:click={() => local('/api/sync', { scope: 'list' })}
												>{$i18n.t('Synchronize')}</button
											>
										</div>
									{:else if listState && allChatsLoaded}
										<div class="px-2.5 pt-2 pb-1 text-[0.6875rem] text-base-400 dark:text-base-500">
											{listState.completeListAt
												? $i18n.t('Every list page is read. Last list read: {{time}}.', {
														time: new Date(listState.completeListAt).toLocaleString()
													})
												: $i18n.t(
														'{{known}} chats are known; more are not yet read from ChatGPT.',
														{ known: listState.known }
													)}
										</div>
									{/if}
									{#if chatListReady && !allChatsLoaded}
										<Loader
											on:visible={(e) => {
												if (!chatListLoading) {
													loadMoreChats();
												}
											}}
										>
											<div
												class="w-full flex justify-center py-1 text-xs animate-pulse items-center gap-2"
											>
												<Spinner className=" size-4" />
												<div class=" ">{$i18n.t('Loading...')}</div>
											</div>
										</Loader>
									{/if}
								{:else}
									<div
										class="w-full flex justify-center py-1 text-xs animate-pulse items-center gap-2"
									>
										<Spinner className=" size-4" />
										<div class=" ">{$i18n.t('Loading...')}</div>
									</div>
								{/if}
							</div>
						</div>
					</SidebarSection>
				</div>

				<div class="px-1 pt-1 pb-1.5 sticky bottom-0 z-10 -mt-2 sidebar">
					{#if !inboxOpened && $selectedChatIds.size > 0}
						<div
							class="flex items-center justify-between gap-1 px-2 py-0.5 text-[0.6875rem] text-base-500 dark:text-base-400"
							aria-busy={$selectionBusy}
						>
							<span role="status"
								>{$i18n.t('{{count}} selected', { count: $selectedChatIds.size })}</span
							>
							<div class="flex items-center gap-0.5">
								{#if $visibleControls['chat.archive']}
									<Tooltip content={`${$i18n.t('Archive')}: ${$i18n.t('Not available yet')}`}>
										<button
											type="button"
											aria-label={$i18n.t('Archive selected chats')}
											disabled
											class="flex size-6 items-center justify-center rounded-md hover:bg-base-100 hover:text-base-900 dark:hover:bg-base-900 dark:hover:text-base-100 disabled:opacity-40"
										>
											<ArchiveBoxIcon className="size-3.5" strokeWidth="1.7" />
										</button>
									</Tooltip>
								{/if}
								{#if canDeleteChats}
									<Tooltip content={`${$i18n.t('Delete')}: ${$i18n.t('Not available yet')}`}>
										<button
											type="button"
											aria-label={$i18n.t('Delete selected chats')}
											disabled
											class="flex size-6 items-center justify-center rounded-md hover:bg-base-100 hover:text-base-900 dark:hover:bg-base-900 dark:hover:text-base-100 disabled:opacity-40"
										>
											<GarbageBinIcon className="size-3.5" strokeWidth="1.7" />
										</button>
									</Tooltip>
								{/if}
								<Tooltip content={$i18n.t('Clear selection')}>
									<button
										type="button"
										disabled={$selectionBusy}
										class="flex h-6 items-center justify-center rounded-md hover:text-base-900 dark:hover:text-base-100 disabled:opacity-40 text-base-500 dark:text-base-400 px-0"
										aria-label={$i18n.t('Clear selection')}
										on:click={chatSelection.clear}
									>
										<XMarkIcon className="size-3.5" strokeWidth="1.7" />
									</button>
								</Tooltip>
							</div>
						</div>
					{/if}
					<div
						class=" sidebar-bg-gradient-to-t bg-linear-to-t from-base-50 dark:from-base-950 to-transparent from-50% pointer-events-none absolute inset-0 -z-10 -mt-6"
					></div>
					<CosSyncStatus />
					<div class="flex flex-col">
						<button
							id="sidebar-settings-button"
							type="button"
							class="flex items-center gap-3 rounded-xl py-1.5 px-1.5 w-full hover:bg-base-100 dark:hover:bg-base-900 transition"
							on:click={openSettingsDialog}
						>
							<SettingsIcon className="size-4" strokeWidth="1.5" />
							<span class="flex-1 text-left">{$i18n.t('Settings')}</span>
							<HotkeyHint name="openSettings" />
						</button>
					</div>
				</div>
			</div>
		</div>

		{#if !$mobile && visible}
			<div
				class="relative flex items-center justify-center group border-r border-base-50 dark:border-base-850/30 hover:border-base-200 dark:hover:border-base-800 transition z-20 bg-transparent p-0 appearance-none"
				id="sidebar-resizer"
				on:pointerdown={resizeStartHandler}
				on:keydown={resizeKeyHandler}
				role="separator"
				tabindex="0"
				aria-label={$i18n.t('Resize panel')}
				aria-orientation="vertical"
				aria-valuenow={$sidebarWidth}
				aria-valuemin={MIN_WIDTH}
				aria-valuemax={MAX_WIDTH}
			>
				<div
					class=" absolute -left-1.5 -right-1.5 -top-0 -bottom-0 z-20 cursor-col-resize bg-transparent"
					style="touch-action: none;"
				></div>
			</div>
		{/if}
	{/if}
</MobileSwipePanel>

<style>
	@media (max-width: 767px) {
		#sidebar {
			will-change: transform;
			touch-action: pan-y;
		}
	}
</style>
