<script lang="ts">
	import { getContext, createEventDispatcher } from 'svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');
	const dispatch = createEventDispatcher();

	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import EditPencil from '../icons/EditPencil.svelte';
	import FolderIcon from '$lib/components/icons/Folder.svelte';
	import PinIcon from '../icons/Pin.svelte';
	import SettingsIcon from '../icons/Settings.svelte';
	import ShareIcon from '../icons/Share.svelte';
	import TrashIcon from '../icons/Trash.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import Unavailable from '../Unavailable.svelte';
	import { changePin, later, openedProject } from '$lib/cos';

	export let align: 'start' | 'end' = 'start';
	export let onEdit: (() => void) | null = null;
	export let onDelete: (() => void) | null = null;
	export let onCreateSubFolder: (() => void) | null = null;
	export let onNewChat: (() => void) | null = null;
	export let onNewNote: (() => void) | null = null;
	export let onExport: (() => void) | null = null;
	export let onMarkAllRead: (() => void) | null = null;
	export let onShare: (() => void) | null = null;
	export let folderId: string | null = null;
	export let pinned = false;
	export let linked: boolean;

	export let show = false;

	$: reason = linked ? later : $i18n.t('Not a ChatGPT project');
</script>

<Dropdown
	closeOnSelect
	bind:show
	{align}
	onOpenChange={(state) => {
		if (state === false) {
			dispatch('close');
		}
	}}
>
	<Tooltip content={$i18n.t('Project actions')}>
		<button
			aria-label={$i18n.t('Project actions')}
			on:click={(e) => {
				e.stopPropagation();
				show = !show;
			}}
		>
			<slot />
		</button>
	</Tooltip>

	<div slot="content">
		<DropdownMenu className="min-w-[15rem]">
			{#if onEdit}
				<button
					type="button"
					role="menuitem"
					class="flex h-[1.6875rem] w-full items-center gap-2 rounded-xl px-2 text-[0.8125rem] select-none cursor-pointer hover:bg-base-100 dark:hover:bg-base-900"
					on:click={onEdit}
				>
					<EditPencil className="size-3.5" />
					<span>{$i18n.t('Edit')}</span>
				</button>
			{/if}
			{#if onCreateSubFolder}
				<button
					type="button"
					role="menuitem"
					class="flex h-[1.6875rem] w-full items-center gap-2 rounded-xl px-2 text-[0.8125rem] select-none cursor-pointer hover:bg-base-100 dark:hover:bg-base-900"
					on:click={onCreateSubFolder}
				>
					<FolderIcon className="size-3.5" />
					<span>{$i18n.t('New sub-project')}</span>
				</button>
			{/if}
			<Unavailable label={$i18n.t('New chat in this project')}
				><EditPencil className="size-3.5" /></Unavailable
			>
			{#if linked && folderId}
				<button
					type="button"
					role="menuitem"
					class="flex h-[1.6875rem] w-full items-center gap-2 rounded-xl px-2 text-[0.8125rem] select-none cursor-pointer hover:bg-base-100 dark:hover:bg-base-900"
					on:click={() => openedProject.set(folderId)}
				>
					<SettingsIcon className="size-3.5" />
					<span>{$i18n.t('Project settings')}</span>
				</button>
			{:else}
				<Unavailable label={$i18n.t('Project settings')} {reason}
					><SettingsIcon className="size-3.5" /></Unavailable
				>
			{/if}
			{#if folderId}
				<button
					type="button"
					role="menuitem"
					class="flex h-[1.6875rem] w-full items-center gap-2 rounded-xl px-2 text-[0.8125rem] select-none cursor-pointer hover:bg-base-100 dark:hover:bg-base-900"
					on:click={() => changePin(folderId, 'project', !pinned)}
				>
					<PinIcon className="size-3.5" />
					<span>{pinned ? $i18n.t('Unpin project') : $i18n.t('Pin project')}</span>
				</button>
			{:else}
				<Unavailable label={$i18n.t('Pin project')}><PinIcon className="size-3.5" /></Unavailable>
			{/if}
			<Unavailable label={$i18n.t('Share project')} {reason}
				><ShareIcon className="size-3.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Rename project')}
				><EditPencil className="size-3.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Project home')}><FolderIcon className="size-3.5" /></Unavailable>
			<hr class="border-base-50/30 dark:border-base-800/30 mx-1 my-0.5" />
			{#if onDelete}
				<button
					type="button"
					role="menuitem"
					class="flex h-[1.6875rem] w-full items-center gap-2 rounded-xl px-2 text-[0.8125rem] select-none cursor-pointer hover:bg-base-100 dark:hover:bg-base-900"
					on:click={onDelete}
				>
					<TrashIcon className="size-3.5" />
					<span>{$i18n.t('Delete project')}</span>
				</button>
			{:else}
				<Unavailable label={$i18n.t('Delete project')}
					><TrashIcon className="size-3.5" /></Unavailable
				>
			{/if}
		</DropdownMenu>
	</div>
</Dropdown>
