<script lang="ts">
	import { getContext } from 'svelte';
	import AccountList from '$lib/components/common/AccountList.svelte';
	import AccountView from '$lib/components/layout/AccountView.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');
</script>

<AccountView title={$i18n.t('Plugins')}>
	<AccountList list="plugins" empty={$i18n.t('No plugins')} let:items>
		<ul>
			{#each items as plugin}
				<li class="flex w-full items-center gap-2 px-1 py-1 text-xs">
					<div class="min-w-0 flex-1">
						<div class="truncate text-base-800 dark:text-base-200">{plugin.name}</div>
						<div class="truncate text-base-500" title={plugin.description}>
							{plugin.description}
						</div>
					</div>
					{#if !plugin.enabled}
						<span class="shrink-0 text-base-500">{$i18n.t('Disabled')}</span>
					{/if}
					<span class="max-w-40 shrink-0 truncate text-base-600 dark:text-base-500"
						>{plugin.developer}</span
					>
				</li>
			{/each}
		</ul>
	</AccountList>
</AccountView>
