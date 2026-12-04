<script lang="ts">
	import { listFreshness } from '$lib/cos';
</script>

{#if $listFreshness}
	<div
		id="cos-list-check"
		class="px-2 py-0.5 text-[0.6875rem] {$listFreshness.stale
			? 'text-yellow-700 dark:text-yellow-200'
			: 'text-base-500 dark:text-base-400'}"
		role="status"
		title={$listFreshness.title}
	>
		{$listFreshness.text}
	</div>
{/if}
