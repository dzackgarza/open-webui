<script lang="ts">
	import { getContext, tick } from 'svelte';
	import type { Writable } from 'svelte/store';
	import type { i18n as I18n } from 'i18next';

	import Spinner from '$lib/components/common/Spinner.svelte';
	import Modal from '$lib/components/common/Modal.svelte';
	import XMark from '../icons/XMark.svelte';

	import { toast } from 'svelte-sonner';
	import { getFolderById } from '$lib/apis/folders';

	const i18n = getContext<Writable<I18n>>('i18n');

	export let show = false;
	export let onSubmit: Function = (e) => {};
	export let folderId = null;
	export let parentId = null;
	export let edit = false;

	let name = '';
	let loading = false;

	const submitHandler = async () => {
		loading = true;
		await onSubmit({
			name,
			parent_id: edit ? undefined : parentId
		});
		show = false;
		loading = false;
	};

	const init = async () => {
		if (folderId) {
			const folder = await getFolderById(localStorage.token, folderId).catch((error) => {
				toast.error(`${error}`);
				return null;
			});
			if (!folder) return;
			name = folder.name;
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
	$: if (!show && !edit) name = '';
</script>

<Modal ariaLabel={edit ? $i18n.t('Edit Folder') : $i18n.t('Create Folder')} size="md" bind:show>
	<div>
		<div class=" flex justify-between dark:text-base-300 px-4 pt-3 pb-1">
			<div class=" text-sm self-center">
				{edit ? $i18n.t('Edit Folder') : $i18n.t('Create Folder')}
			</div>
			<button
				aria-label={$i18n.t('Close')}
				class="self-center rounded-lg py-1 text-base-500 transition hover:text-base-700 dark:text-base-400 dark:hover:text-base-200 px-0"
				on:click={() => (show = false)}
			>
				<XMark className={'size-4'} />
			</button>
		</div>

		<div class="flex flex-col md:flex-row w-full px-4 pb-4 md:space-x-4 dark:text-base-200">
			<div class=" flex flex-col w-full sm:flex-row sm:justify-center sm:space-x-6">
				<form class="flex flex-col w-full" on:submit|preventDefault={submitHandler}>
					<div class="flex flex-col w-full mt-1">
						<label for="folder-name" class="block mb-1 text-xs text-base-500">
							{$i18n.t('Folder Name')}
						</label>
						<input
							id="folder-name"
							class="w-full text-sm bg-transparent placeholder:text-base-300 dark:placeholder:text-base-700 outline-hidden"
							type="text"
							bind:value={name}
							placeholder={$i18n.t('Enter folder name')}
							autocomplete="off"
						/>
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
