<script lang="ts">
	import { getContext } from 'svelte';
	import { formatFileSize } from '$lib/utils';
	import XMark from '$lib/components/icons/XMark.svelte';

	const i18n = getContext('i18n');

	export let file: { name: string; size: number; status: string; progress: number; error: string };
	export let remove: () => void;

	$: state =
		file.status === 'waiting'
			? $i18n.t('Waiting')
			: file.status === 'uploading'
				? `${$i18n.t('Uploading')} ${Math.round(file.progress * 100)}%`
				: file.status === 'error'
					? `${$i18n.t('Error')}: ${file.error}`
					: $i18n.t('Complete');
</script>

<div
	class="cos-attachment flex h-8 max-w-72 items-center gap-1.5 rounded-xl bg-base-50 px-2.5 text-[0.8125rem] dark:bg-base-850"
	data-status={file.status}
>
	<span class="max-w-[50%] shrink-0 truncate font-normal dark:text-base-100">{file.name}</span>
	<span
		class="cos-attachment-state min-w-0 truncate text-[0.6875rem] {file.status === 'error'
			? 'text-red-600 dark:text-red-400'
			: 'text-base-500'}"
		title={state}>{state} · {formatFileSize(file.size)}</span
	>
	<button
		type="button"
		class="shrink-0 rounded-md p-0.5 text-base-500 hover:bg-base-100 dark:hover:bg-base-800"
		aria-label={`${$i18n.t('Remove')} ${file.name}`}
		on:click={remove}
	>
		<XMark className="size-3.5" />
	</button>
</div>
