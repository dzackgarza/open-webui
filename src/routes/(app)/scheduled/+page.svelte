<script lang="ts">
	import { getContext } from 'svelte';
	import { formatSchedule } from '$lib/utils/schedule';
	import AccountList from '$lib/components/common/AccountList.svelte';
	import AccountView from '$lib/components/layout/AccountView.svelte';
	import Plus from '$lib/components/icons/Plus.svelte';
	import Unavailable from '$lib/components/layout/Sidebar/Unavailable.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	const sections = [
		['Active', 'scheduled'],
		['Paused', 'paused'],
		['Completed', 'finished']
	] as const;
</script>

<AccountView title={$i18n.t('Scheduled')}>
	<div slot="actions">
		<Unavailable variant="row" label={$i18n.t('New task')}
			><Plus className="size-3.5" strokeWidth="2" /></Unavailable
		>
	</div>
	{#each sections as [name, filter]}
		<section class="mb-6">
			<h2 class="mb-1 px-1 text-xs text-base-400 dark:text-base-600">{$i18n.t(name)}</h2>
			<AccountList list="tasks" {filter} empty={$i18n.t('No tasks')} let:items>
				<ul>
					{#each items as task}
						<li class="flex w-full items-center gap-2 px-1 py-1 text-xs">
							<a
								class="min-w-0 flex-1 truncate text-base-800 hover:text-base-1000 dark:text-base-200 dark:hover:text-base-0"
								href={`/c/${task.chat}`}
								title={task.title}>{task.title}</a
							>
							<span class="shrink-0 text-base-600 dark:text-base-500"
								>{task.schedule.startsWith('RRULE:')
									? formatSchedule(task.schedule, $i18n)
									: task.schedule}</span
							>
						</li>
					{/each}
				</ul>
			</AccountList>
		</section>
	{/each}
</AccountView>
