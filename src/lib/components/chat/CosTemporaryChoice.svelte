<script lang="ts">
	import { getContext } from 'svelte';
	import { temporaryPersonalization } from '$lib/cos';

	const i18n: any = getContext('i18n');
	const choices = [
		{ id: 'personalized', label: 'Personalized' },
		{ id: 'unpersonalized', label: 'Unpersonalized' }
	] as const;
</script>

<div class="flex w-fit items-center gap-1 rounded-full bg-base-50 p-1 dark:bg-base-850" role="group" aria-label={$i18n.t('Temporary chat personalization')}>
	{#each choices as choice}
		<button
			type="button"
			id="cos-temporary-{choice.id}"
			class="min-h-11 rounded-full px-3 text-xs transition {$temporaryPersonalization === choice.id
				? 'bg-base-0 text-base-800 shadow-sm dark:bg-base-800 dark:text-base-100'
				: 'text-base-500 hover:text-base-700 dark:hover:text-base-300'}"
			aria-label={$i18n.t(choice.label)}
			aria-pressed={$temporaryPersonalization === choice.id}
			on:click={() => temporaryPersonalization.set(choice.id)}
		>
			{$i18n.t(choice.label)}
		</button>
	{/each}
</div>
