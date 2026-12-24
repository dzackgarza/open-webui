<script lang="ts">
	import fileSaver from 'file-saver';
	import { toast } from 'svelte-sonner';

	import { readAttachment, storeAttachment, type ShownFile } from '$lib/cos';
	import FileItem from './FileItem.svelte';
	import Image from './Image.svelte';

	export let file: ShownFile;
	export let href: string | null = null;

	let stored = file.stored;
	let loading = false;
	let picture: string | null = null;
	const image =
		href !== null || /^image\/(png|jpeg|gif|webp|avif|bmp|svg\+xml)$/.test(file.mimeType ?? '');

	const show = async (id: string) => {
		const bytes = await readAttachment(id);
		if (!image) return fileSaver.saveAs(bytes, file.name);
		const reader = new FileReader();
		reader.onload = () => (picture = reader.result as string);
		reader.readAsDataURL(new Blob([bytes], { type: file.mimeType ?? '' }));
	};
	const attempt = async (action: (id: string) => Promise<void>) => {
		if (!file.id || loading) return;
		loading = true;
		try {
			await action(file.id);
		} catch (error) {
			toast.error(`${file.name}: ${(error as Error).message}`);
		} finally {
			loading = false;
		}
	};
	const open = () =>
		attempt(async (id) => {
			if (!stored) await storeAttachment(id);
			stored = true;
			await show(id);
		});
	if (image && stored) attempt(show);
</script>

{#if picture && href}
	<a {href} title={file.name}
		><img src={picture} alt={file.name} class="aspect-square w-full rounded-lg object-cover" /></a
	>
{:else if picture}
	<Image src={picture} alt={file.name} imageClassName="max-h-96 rounded-lg" />
{:else}
	<div class="cos-file">
		<FileItem
			name={file.name}
			type={file.mimeType ?? (href ? 'image' : 'file')}
			size={file.size ?? 0}
			{loading}
			on:click={open}
		/>
	</div>
{/if}
