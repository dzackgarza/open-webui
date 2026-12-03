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

	export let align: 'start' | 'end' = 'start';

	let show = false;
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
			<Unavailable label={$i18n.t('New chat in this project')}
				><EditPencil className="size-3.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Project settings')}
				><SettingsIcon className="size-3.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Pin project')}><PinIcon className="size-3.5" /></Unavailable>
			<Unavailable label={$i18n.t('Share project')}><ShareIcon className="size-3.5" /></Unavailable>
			<Unavailable label={$i18n.t('Rename project')}
				><EditPencil className="size-3.5" /></Unavailable
			>
			<Unavailable label={$i18n.t('Project home')}><FolderIcon className="size-3.5" /></Unavailable>
			<hr class="border-base-50/30 dark:border-base-800/30 mx-1 my-0.5" />
			<Unavailable label={$i18n.t('Delete project')}><TrashIcon className="size-3.5" /></Unavailable
			>
		</DropdownMenu>
	</div>
</Dropdown>
