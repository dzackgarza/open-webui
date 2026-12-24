<script lang="ts">
	import { getContext } from 'svelte';
	import { statsTime } from '$lib/cos';
	import { formatFileSize } from '$lib/utils';
	import AccountList from '$lib/components/common/AccountList.svelte';
	import AccountView from '$lib/components/layout/AccountView.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');
</script>

<AccountView title={$i18n.t('Space')}>
	<AccountList list="files" empty={$i18n.t('No files')} let:items let:usage>
		{#if usage}
			<p class="mb-3 text-xs tabular-nums text-base-600 dark:text-base-400">
				{$i18n.t('{{used}} of {{allowed}} used', {
					used: formatFileSize(usage.usedBytes),
					allowed: formatFileSize(usage.allowedBytes)
				})}
			</p>
		{/if}
		<div role="table" aria-label={$i18n.t('Files')}>
			<div class="flex items-center gap-2 px-1 text-xs text-base-400 dark:text-base-600" role="row">
				<div class="flex-1" role="columnheader">{$i18n.t('Name')}</div>
				<div class="w-20 shrink-0 text-right" role="columnheader">{$i18n.t('Size')}</div>
				<div class="w-36 shrink-0 text-right" role="columnheader">{$i18n.t('Updated at')}</div>
			</div>
			<div role="rowgroup">
				{#each items as file}
					<div class="flex w-full items-center gap-2 px-1 py-1 text-xs" role="row">
						<div class="min-w-0 flex-1" role="cell">
							{#if file.chat}
								<a
									class="block truncate text-base-800 hover:text-base-1000 dark:text-base-200 dark:hover:text-base-0"
									href={`/c/${file.chat}`}
									title={file.name}>{file.name}</a
								>
							{:else}
								<span class="block truncate text-base-800 dark:text-base-200" title={file.name}
									>{file.name}</span
								>
							{/if}
						</div>
						<div
							class="w-20 shrink-0 text-right tabular-nums text-base-600 dark:text-base-500"
							role="cell"
						>
							{formatFileSize(file.size)}
						</div>
						<div
							class="w-36 shrink-0 text-right tabular-nums text-base-600 dark:text-base-500"
							role="cell"
						>
							{file.updatedAt ? statsTime(file.updatedAt) : ''}
						</div>
					</div>
				{/each}
			</div>
		</div>
	</AccountList>
</AccountView>
