<script lang="ts">
	import fileSaver from 'file-saver';
	import { toast } from 'svelte-sonner';
	import { validate } from 'uuid';
	import { exportMarkdown } from '$lib/cos';
	import { copyToClipboard } from '$lib/utils';
	import Dropdown from '../common/Dropdown.svelte';
	import DropdownMenu from '../common/DropdownMenu.svelte';
	import ArrowDownTray from '../icons/ArrowDownTray.svelte';

	export let id: string;
	const entries = ['Copy as Markdown', 'Save as Markdown', 'Copy ChatGPT link', 'Copy app link'] as const;
	$: saved = !!id && validate(id);

	async function choose(entry: (typeof entries)[number]) {
		try {
			let text: string;
			if (entry === 'Copy ChatGPT link' || entry === 'Copy app link') {
				const origin = entry === 'Copy ChatGPT link' ? 'https://chatgpt.com' : location.origin;
				text = `${origin}/c/${id}`;
			} else {
				const { file, name } = await exportMarkdown(id);
				if (entry === 'Save as Markdown') {
					fileSaver.saveAs(file, name);
					return;
				}
				text = await file.text();
			}
			if (await copyToClipboard(text)) toast.success('Copied');
			else toast.error('The clipboard did not accept the copy.');
		} catch (e) {
			if (e instanceof Error) toast.error(e.message);
		}
	}
</script>

<Dropdown closeOnSelect align="end" sideOffset={8}>
	<button id="chat-export-button" aria-label="Export and links" class="flex size-7 items-center justify-center rounded-lg hover:bg-base-100 dark:hover:bg-base-800">
		<ArrowDownTray />
	</button>
	<div slot="content">
		<DropdownMenu className="min-w-48">
			{#each entries as entry}
				<button disabled={!saved} title={saved ? undefined : 'Not saved yet'}
					aria-label={saved ? entry : `${entry}: Not saved yet`}
					class="block w-full rounded-lg px-3 py-1.5 text-left text-sm hover:bg-base-100 disabled:opacity-50 dark:hover:bg-base-800"
					on:click={() => choose(entry)}>{entry}</button>
			{/each}
			{#if !saved}<p class="px-3 py-1.5 text-xs text-base-500">Not saved yet</p>{/if}
		</DropdownMenu>
	</div>
</Dropdown>
