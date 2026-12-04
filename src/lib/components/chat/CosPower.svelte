<script lang="ts">
	import { getContext } from 'svelte';
	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import ChevronDown from '$lib/components/icons/ChevronDown.svelte';
	import { choosePower, power, powers } from '$lib/cos';

	const i18n = getContext('i18n');

	export let triggerClassName = '';

	let show = false;
	$: position = powers.findIndex(([value]) => value === $power);
	$: label = position < 0 ? 'ChatGPT' : powers[position][1];
</script>

<Dropdown bind:show side="top" align="end">
	<button
		type="button"
		id="model-selector-model-button"
		class="flex {triggerClassName}"
		aria-label={$i18n.t('Select ChatGPT model')}
		title={$i18n.t('Select ChatGPT model')}
	>
		<span id="cos-power-label">{$i18n.t(label)}</span>
		<ChevronDown className="size-3" strokeWidth="2" />
	</button>

	<div
		slot="content"
		id="cos-power"
		class="w-64 rounded-2xl border border-base-100 bg-white p-3 text-sm shadow-lg dark:border-base-800 dark:bg-base-850 dark:text-base-100"
	>
		<label for="cos-power-slider" class="block text-xs text-base-500 dark:text-base-400"
			>{$i18n.t('Power of the next message')}</label
		>
		<input
			id="cos-power-slider"
			type="range"
			min="0"
			max={powers.length - 1}
			step="1"
			class="mt-2 w-full"
			value={Math.max(position, 0)}
			aria-valuetext={position < 0 ? $i18n.t('Saved choice of the account') : $i18n.t(label)}
			on:input={(event) => choosePower(powers[Number(event.currentTarget.value)][0])}
		/>
		<div class="mt-1 flex justify-between text-[0.6875rem] text-base-500 dark:text-base-400">
			{#each powers as [value, name]}
				<span class={value === $power ? 'font-medium text-base-900 dark:text-base-0' : ''}
					>{$i18n.t(name)}</span
				>
			{/each}
		</div>
	</div>
</Dropdown>
