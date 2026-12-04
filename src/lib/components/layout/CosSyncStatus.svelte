<script lang="ts">
	import { syncStatus } from '$lib/cos';
</script>

{#if $syncStatus}
	<div
		id="cos-sync-status"
		class="px-2 py-0.5 text-[0.6875rem] {$syncStatus.warning
			? 'text-yellow-700 dark:text-yellow-200'
			: 'text-base-500 dark:text-base-400'}"
		role="status"
		title={$syncStatus.title}
	>
		{$syncStatus.text}
	</div>
{/if}
