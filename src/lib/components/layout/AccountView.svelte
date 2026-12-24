<script lang="ts">
	import { getContext } from 'svelte';
	import { WEBUI_NAME, mobile, showSidebar } from '$lib/stores';
	import PageTitle from '$lib/components/common/PageTitle.svelte';
	import SidebarIcon from '$lib/components/icons/Sidebar.svelte';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	export let title: string;
</script>

<PageTitle title={`${title} / ${$WEBUI_NAME}`} />

<div
	class="flex h-full w-full max-w-full flex-col overflow-y-auto transition-width duration-200 ease-in-out {$showSidebar
		? 'md:max-w-[calc(100%-var(--sidebar-width))]'
		: ''}"
>
	<div class="mx-auto w-full max-w-4xl px-4 py-3">
		<div class="mb-4 flex min-h-8 items-center gap-2">
			{#if $mobile}
				<button
					type="button"
					class="flex size-7 items-center justify-center text-base-400 transition"
					aria-label={$showSidebar ? $i18n.t('Close Sidebar') : $i18n.t('Open Sidebar')}
					on:click={() => showSidebar.set(!$showSidebar)}
				>
					<SidebarIcon className="size-4" />
				</button>
			{/if}
			<h1 class="flex-1 text-sm font-medium text-base-900 dark:text-base-0">{title}</h1>
			<slot name="actions" />
		</div>
		<slot />
	</div>
</div>
