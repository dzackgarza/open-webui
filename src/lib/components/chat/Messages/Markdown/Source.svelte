<script lang="ts">
	import { getCitationPreview } from '$lib/utils/citations';

	export let citation: any;

	$: preview = getCitationPreview(citation);
	$: ({ site, date } = citation.metadata[0]);
</script>

<div class="flex h-full w-full flex-col px-3.5 py-2.5 text-left text-xs">
	{#if preview.url}
		<a
			href={preview.url}
			target="_blank"
			rel="noopener noreferrer"
			class="max-w-full break-words text-[0.8125rem] leading-5 text-base-900 hover:underline dark:text-base-100"
			>{preview.title}</a
		>
	{:else}
		<div class="max-w-full break-words text-[0.8125rem] leading-5 text-base-900 dark:text-base-100">
			{preview.title}
		</div>
	{/if}
	<div class="max-w-full truncate text-base-500 dark:text-base-400">
		{date ? `${site} · ${date}` : site}
	</div>
	{#if preview.passage}
		<div class="mt-1 break-words line-clamp-3 text-base-600 dark:text-base-300">
			{preview.passage}
		</div>
	{/if}
</div>
