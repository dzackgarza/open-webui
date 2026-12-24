<script lang="ts" generics="Name extends keyof AccountItems">
	import { getContext, onMount } from 'svelte';
	import { local, statsTime, type AccountItems, type AccountPage } from '$lib/cos';
	import Loader from './Loader.svelte';
	import Spinner from './Spinner.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	interface $$Slots {
		default: { items: AccountItems[Name][]; usage: AccountPage<Name>['usage'] };
	}

	export let list: Name;
	export let filter: string | null = null;
	export let empty: string;

	let items: AccountItems[Name][] | null = null;
	let usage: AccountPage<Name>['usage'];
	let cursor: string | null = null;
	let failure = '';
	let loading = false;

	const read = async () => {
		if (loading) return;
		loading = true;
		const query = new URLSearchParams({ list });
		if (filter) query.set('filter', filter);
		if (cursor) query.set('cursor', cursor);
		try {
			const page: AccountPage<Name> = await local(`/api/account?${query}`);
			if (page.items) items = [...(items ?? []), ...page.items];
			usage = page.usage ?? usage;
			cursor = page.cursor;
			if (page.error)
				failure = page.at
					? `${page.error} ${$i18n.t('The list is from {{time}}.', { time: statsTime(page.at) })}`
					: page.error;
		} catch (error) {
			failure = (error as Error).message;
		} finally {
			loading = false;
		}
	};

	onMount(read);
</script>

{#if failure}
	<p class="mb-3 text-xs text-red-600 dark:text-red-400" role="alert">{failure}</p>
{/if}
{#if items?.length}
	<slot {items} {usage} />
{:else if items}
	<p class="text-xs text-base-500">{empty}</p>
{/if}
{#if !failure && (!items || cursor)}
	<Loader on:visible={read}>
		<div class="flex w-full justify-center py-2"><Spinner className="size-4" /></div>
	</Loader>
{/if}
