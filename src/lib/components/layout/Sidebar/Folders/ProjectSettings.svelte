<script lang="ts">
	import { getContext, onMount } from 'svelte';
	import { toast } from 'svelte-sonner';

	import Modal from '$lib/components/common/Modal.svelte';
	import Spinner from '$lib/components/common/Spinner.svelte';
	import XMark from '$lib/components/icons/XMark.svelte';
	import TrashIcon from '../icons/Trash.svelte';
	import { formatFileSize } from '$lib/utils';
	import {
		addProjectFile,
		changeProject,
		local,
		openedProject,
		statsTime,
		type ProjectSettings
	} from '$lib/cos';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	export let id: string;
	let show = true;

	const scopes = { global: 'Default memory', project_v2: 'Project-only memory' };
	const action =
		'flex h-7 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-base-900 px-2.5 text-xs font-normal text-base-0 transition hover:bg-base-1000 disabled:opacity-60 dark:bg-base-100 dark:text-base-900 dark:hover:bg-base-0 disabled:cursor-not-allowed';

	let settings: ProjectSettings | null = null;
	let instructions = '';
	let memoryScope: string | null = null;
	let failure = '';
	let working = false;
	let picker: HTMLInputElement;

	$: changes = {
		...(instructions === (settings?.instructions ?? '') ? {} : { instructions }),
		...(memoryScope === settings?.memoryScope ? {} : { memoryScope })
	};

	const read = async () => {
		settings = await local(`/api/project/settings?id=${encodeURIComponent(id)}`);
		instructions = settings?.instructions ?? '';
		memoryScope = settings?.memoryScope ?? null;
		failure = settings?.error ?? '';
		if (settings?.error && settings.at)
			failure = `${settings.error} ${$i18n.t('The settings are from {{time}}.', { time: statsTime(settings.at) })}`;
	};
	const attempt = async (step: () => Promise<void>) => {
		if (working) return;
		working = true;
		try {
			await step();
		} catch (error) {
			toast.error((error as Error).message);
		} finally {
			working = false;
		}
	};
	const save = () =>
		attempt(async () => {
			await changeProject({ kind: 'projectSettings', id, ...changes });
			show = false;
		});
	const files = (change: () => Promise<void>) =>
		attempt(async () => {
			await change();
			const typed = { instructions, memoryScope };
			await read();
			({ instructions, memoryScope } = typed);
		});
	const add = () => {
		const file = picker.files?.[0];
		picker.value = '';
		if (file) files(() => addProjectFile(id, file));
	};

	onMount(() => attempt(read));
	$: if (!show) openedProject.set(null);
</script>

<Modal ariaLabel={$i18n.t('Project settings')} size="md" bind:show>
	<div class="px-4 pt-3 pb-4 text-sm dark:text-base-200">
		<div class="mb-2 flex justify-between dark:text-base-300">
			<h2>{$i18n.t('Project settings')}</h2>
			<button aria-label={$i18n.t('Close')} on:click={() => (show = false)}>
				<XMark className="size-4" />
			</button>
		</div>
		{#if failure}
			<p class="mb-3 text-xs text-red-600 dark:text-red-400" role="alert">{failure}</p>
		{/if}
		{#if settings?.at}
			<form on:submit|preventDefault={save}>
				<label for="project-instructions" class="mb-1 block text-xs text-base-500"
					>{$i18n.t('Instructions')}</label
				>
				<textarea
					id="project-instructions"
					class="mb-3 w-full rounded-lg border border-base-100 bg-transparent p-2 text-sm outline-hidden dark:border-base-800"
					rows="6"
					bind:value={instructions}
				></textarea>
				<fieldset class="mb-3">
					<legend class="mb-1 text-xs text-base-500">{$i18n.t('Memory')}</legend>
					{#each Object.entries(scopes) as [value, label]}
						<label class="flex items-center gap-2 py-0.5">
							<input type="radio" name="project-memory" {value} bind:group={memoryScope} />
							{$i18n.t(label)}
						</label>
					{/each}
				</fieldset>
				<h3 class="mb-1 text-xs text-base-500">{$i18n.t('Files')}</h3>
				<ul class="mb-2">
					{#each settings.files ?? [] as file (file.id)}
						<li class="flex items-center gap-2 py-0.5">
							<span class="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
							<span class="text-xs tabular-nums text-base-500">{formatFileSize(file.size)}</span>
							<button
								type="button"
								aria-label={$i18n.t('Remove {{name}}', { name: file.name })}
								disabled={working}
								on:click={() =>
									files(() => changeProject({ kind: 'projectFileRemove', id, file: file.id }))}
							>
								<TrashIcon className="size-3.5" />
							</button>
						</li>
					{/each}
				</ul>
				<input
					bind:this={picker}
					type="file"
					class="hidden"
					aria-label={$i18n.t('Project file')}
					on:change={add}
				/>
				<div class="flex items-center justify-between">
					<button
						type="button"
						class="text-xs underline disabled:opacity-60"
						disabled={working}
						on:click={() => picker.click()}>{$i18n.t('Add file')}</button
					>
					<button
						type="submit"
						class={action}
						disabled={working || Object.keys(changes).length === 0}
					>
						{$i18n.t('Save')}
						{#if working}<Spinner className="size-3" />{/if}
					</button>
				</div>
			</form>
		{:else if working}
			<div class="flex justify-center py-6"><Spinner className="size-4" /></div>
		{/if}
	</div>
</Modal>
