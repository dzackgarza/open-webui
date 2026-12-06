<script lang="ts">
	import { getContext, tick } from 'svelte';
	import type { Writable } from 'svelte/store';
	import type { i18n as I18n } from 'i18next';

	import Spinner from '$lib/components/common/Spinner.svelte';
	import Modal from '$lib/components/common/Modal.svelte';
	import AccessButton from '$lib/components/common/AccessButton.svelte';
	import FolderShareModal from './FolderShareModal.svelte';
	import EmojiPicker from '$lib/components/common/EmojiPicker.svelte';
	import Emoji from '$lib/components/common/Emoji.svelte';
	import FolderIcon from '$lib/components/icons/Folder.svelte';
	import XMark from '../icons/XMark.svelte';

	import { toast } from 'svelte-sonner';
	import { user } from '$lib/stores';
	import Textarea from '$lib/components/common/Textarea.svelte';
	import { getFolderById } from '$lib/apis/folders';

	const i18n = getContext<Writable<I18n>>('i18n');

	export let show = false;
	export let onSubmit: Function = (e) => {};
	export let folderId = null;
	export let parentId = null;
	export let edit = false;

	let folder = null;
	let name = '';
	let meta: { background_image_url: string | null; icon: string; [key: string]: unknown } = {
		background_image_url: null,
		icon: ''
	};
	let data = { description: '' };
	let loading = false;
	let showAccessModal = false;

	const submitHandler = async () => {
		loading = true;
		await onSubmit({
			name,
			meta,
			data: { description: data.description.trim() },
			parent_id: edit ? undefined : parentId
		});
		show = false;
		loading = false;
	};

	const init = async () => {
		folder = null;
		if (folderId) {
			folder = await getFolderById(localStorage.token, folderId).catch((error) => {
				toast.error(`${error}`);
				return null;
			});
			if (!folder) return;
			name = folder.name;
			meta = {
				background_image_url: null,
				icon: '',
				...folder.meta
			};
			data = { description: folder.data?.description ?? '' };
		}
		focusInput();
	};

	const focusInput = async () => {
		await tick();
		const input = document.getElementById('folder-name') as HTMLInputElement;
		if (input) {
			input.focus();
			input.select();
		}
	};

	$: if (show) init();
	$: if (!show) showAccessModal = false;
	$: if (!show && !edit) {
		name = '';
		meta = { background_image_url: null, icon: '' };
		data = { description: '' };
	}
</script>

<Modal ariaLabel={edit ? $i18n.t('Edit Folder') : $i18n.t('Create Folder')} size="md" bind:show>
	<div>
		<div class=" flex justify-between dark:text-base-300 px-4 pt-3 pb-1">
			<div class=" text-sm self-center">
				{edit ? $i18n.t('Edit Folder') : $i18n.t('Create Folder')}
			</div>
			<div class="flex items-center gap-1">
				{#if edit && folder && ($user?.role === 'admin' || (folder.user_id === $user?.id && $user?.permissions?.sharing?.folders))}
					<AccessButton disabled={loading} on:click={() => (showAccessModal = true)} />
				{/if}
				<button
					aria-label={$i18n.t('Close')}
					class="self-center rounded-lg py-1 text-base-500 transition hover:text-base-700 dark:text-base-400 dark:hover:text-base-200 px-0"
					on:click={() => (show = false)}
				>
					<XMark className={'size-4'} />
				</button>
			</div>
		</div>

		<div class="flex flex-col md:flex-row w-full px-4 pb-4 md:space-x-4 dark:text-base-200">
			<div class=" flex flex-col w-full sm:flex-row sm:justify-center sm:space-x-6">
				<form class="flex flex-col w-full" on:submit|preventDefault={submitHandler}>
					<div class="flex flex-col w-full mt-1">
						<label for="folder-name" class="block mb-1 text-xs text-base-500">
							{$i18n.t('Folder Name')}
						</label>
						<div class="flex items-center gap-2">
							<EmojiPicker
								side="bottom"
								selected={meta.icon || null}
								onSubmit={(icon: string | null) => {
									meta = { ...meta, icon: icon ?? '' };
								}}
							>
								<button
									type="button"
									class="flex size-7 shrink-0 items-center justify-center rounded-full text-base-500 hover:bg-base-50/40 dark:text-base-400 dark:hover:bg-base-800/40"
									aria-label={$i18n.t('Change folder icon')}
									title={$i18n.t('Change folder icon')}
									disabled={loading}
								>
									{#if meta.icon}
										<Emoji shortCode={meta.icon} className="size-4" />
									{:else}
										<FolderIcon className="size-4" />
									{/if}
								</button>
							</EmojiPicker>
							<input
								id="folder-name"
								class="min-w-0 flex-1 text-sm bg-transparent placeholder:text-base-300 dark:placeholder:text-base-700 outline-hidden"
								type="text"
								bind:value={name}
								placeholder={$i18n.t('Enter folder name')}
								autocomplete="off"
							/>
						</div>
					</div>

					<div class="my-2">
						<label for="folder-description" class="mb-1 block text-xs text-base-500">
							{$i18n.t('Description')}
						</label>
						<Textarea
							id="folder-description"
							ariaLabel={$i18n.t('Description')}
							className="w-full text-sm bg-transparent placeholder:text-base-300 dark:placeholder:text-base-700 outline-hidden"
							placeholder={$i18n.t('Enter description')}
							maxSize={200}
							bind:value={data.description}
						/>
					</div>

					<input
						id="folder-background-image-input"
						type="file"
						hidden
						accept="image/*"
						on:change={(e) => {
							const inputFiles = e.target.files;
							const reader = new FileReader();
							reader.onload = (event) => {
								meta.background_image_url = `${event.target.result}`;
							};
							if (
								inputFiles &&
								inputFiles.length > 0 &&
								['image/gif', 'image/webp', 'image/jpeg', 'image/png'].includes(inputFiles[0]['type'])
							) {
								reader.readAsDataURL(inputFiles[0]);
							} else {
								e.target.value = '';
							}
						}}
					/>

					<div class="flex justify-between w-full mt-1 items-center">
						<div id="folder-background-image-label" class="text-xs text-base-500">
							{$i18n.t('Folder Background Image')}
						</div>
						<button
							aria-labelledby="folder-background-image-label folder-background-image-state"
							class="p-1 px-3 text-xs flex rounded-sm transition"
							on:click={() => {
								if (meta?.background_image_url !== null) {
									meta.background_image_url = null;
								} else {
									document.getElementById('folder-background-image-input')?.click();
								}
							}}
							type="button"
						>
							<span class="ml-2 self-center" id="folder-background-image-state">
								{(meta?.background_image_url ?? null) === null
									? $i18n.t('Upload')
									: $i18n.t('Reset')}
							</span>
						</button>
					</div>

					<div class="flex justify-end pt-3 text-sm font-normal gap-1.5">
						<button
							class="flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-base-900 px-2.5 text-xs font-normal text-base-0 transition hover:bg-base-1000 disabled:opacity-60 dark:bg-base-100 dark:text-base-900 dark:hover:bg-base-0 disabled:cursor-not-allowed"
							type="submit"
							disabled={loading}
						>
							{$i18n.t('Save')}
							{#if loading}
								<div class="shrink-0"><Spinner className="size-3" /></div>
							{/if}
						</button>
					</div>
				</form>
			</div>
		</div>
	</div>
</Modal>

{#if show && edit && folder && ($user?.role === 'admin' || folder.user_id === $user?.id)}
	<FolderShareModal bind:show={showAccessModal} {folder} />
{/if}
