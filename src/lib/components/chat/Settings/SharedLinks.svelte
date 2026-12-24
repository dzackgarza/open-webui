<script lang="ts">
	import { getContext } from 'svelte';
	import { goto } from '$app/navigation';
	import { showSettings } from '$lib/stores';
	import { statsTime } from '$lib/cos';
	import AccountList from '$lib/components/common/AccountList.svelte';
	import Trash from '$lib/components/icons/Trash.svelte';
	import Unavailable from '$lib/components/layout/Sidebar/Unavailable.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');
</script>

<div id="tab-cos_shared" class="flex h-full flex-col text-sm">
	<div class="mb-4 flex items-center justify-between gap-2">
		<h2 class="text-sm font-medium text-base-900 dark:text-base-0">{$i18n.t('Shared links')}</h2>
		<div>
			<Unavailable variant="row" label={$i18n.t('Delete all shared links')}
				><Trash className="size-3.5" strokeWidth="1.5" /></Unavailable
			>
		</div>
	</div>

	<div class="min-h-0 flex-1 overflow-y-auto scrollbar-hover pr-1.5">
		<AccountList list="links" empty={$i18n.t('No shared links')} let:items>
			<div role="table" aria-label={$i18n.t('Shared links')}>
				<div
					class="flex items-center gap-2 px-1 text-xs text-base-400 dark:text-base-600"
					role="row"
				>
					<div class="flex-1" role="columnheader">{$i18n.t('Name')}</div>
					<div class="w-12 shrink-0" role="columnheader">{$i18n.t('Type')}</div>
					<div class="w-36 shrink-0 text-right" role="columnheader">{$i18n.t('Date shared')}</div>
					<div class="w-8 shrink-0" role="columnheader" aria-label={$i18n.t('Actions')}></div>
				</div>
				<div role="rowgroup">
					{#each items as link}
						<div class="flex w-full items-center gap-2 px-1 py-1 text-xs" role="row">
							<div class="min-w-0 flex-1" role="cell">
								<a
									class="block truncate text-base-800 hover:text-base-1000 dark:text-base-200 dark:hover:text-base-0"
									href={`/c/${link.chat}`}
									title={link.title}
									on:click={(event) => {
										event.preventDefault();
										showSettings.set(false);
										goto(`/c/${link.chat}`);
									}}>{link.title}</a
								>
							</div>
							<div class="w-12 shrink-0 text-base-600 dark:text-base-500" role="cell">
								{$i18n.t('Chat')}
							</div>
							<div
								class="w-36 shrink-0 text-right tabular-nums text-base-600 dark:text-base-500"
								role="cell"
							>
								{statsTime(link.createdAt)}
							</div>
							<div class="w-8 shrink-0" role="cell">
								<Unavailable variant="icon" label={$i18n.t('Delete shared link')}
									><Trash className="size-3.5" strokeWidth="1.5" /></Unavailable
								>
							</div>
						</div>
					{/each}
				</div>
			</div>
		</AccountList>
	</div>
</div>
