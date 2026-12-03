<script lang="ts">
	import { getContext } from 'svelte';
	import { activityOpen, banner, link } from '$lib/cos';
	import Modal from '$lib/components/common/Modal.svelte';
	import XMark from '$lib/components/icons/XMark.svelte';

	const i18n = getContext('i18n');
</script>

<Modal bind:show={$activityOpen} size="sm" ariaLabel={$i18n.t('Activity')}>
	<div class="flex flex-col gap-2 p-2 text-[0.8125rem]" id="cos-activity">
		<div class="flex items-center justify-between">
			<h2 class="font-medium text-base-900 dark:text-base-0">{$i18n.t('Activity')}</h2>
			<button
				type="button"
				class="rounded-lg p-1 text-base-500 hover:bg-base-100 dark:hover:bg-base-800"
				aria-label={$i18n.t('Close')}
				on:click={() => activityOpen.set(false)}
			>
				<XMark className="size-4" />
			</button>
		</div>
		{#if $link === 'lost' && $banner}
			<div class="text-xs text-yellow-700 dark:text-yellow-200" role="alert">
				{$banner.name}: {$banner.text}
			</div>
		{/if}
		<p class="text-base-500 dark:text-base-400">
			{$i18n.t('No chat is running, waits for input or is unread.')}
		</p>
	</div>
</Modal>
