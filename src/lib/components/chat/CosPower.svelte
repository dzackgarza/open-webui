<script lang="ts">
	import { getContext } from 'svelte';
	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import Check from '$lib/components/icons/Check.svelte';
	import ChevronDown from '$lib/components/icons/ChevronDown.svelte';
	import ChevronLeft from '$lib/components/icons/ChevronLeft.svelte';
	import ChevronRight from '$lib/components/icons/ChevronRight.svelte';
	import Unavailable from '$lib/components/layout/Sidebar/Unavailable.svelte';
	import { choosePower, chooseVersion, models, power, powers, version } from '$lib/cos';

	const i18n = getContext<typeof import('$lib/i18n').default>('i18n');

	export let triggerClassName = '';

	let show = false;
	let listed = false;
	$: if (!show) listed = false;
	$: position = powers.findIndex(([value]) => value === $power);
	$: label = position < 0 ? 'ChatGPT' : powers[position][1];
	$: versions = $models?.items ?? [];
	$: current = versions.find(({ id }) => id === ($version ?? 'latest'));
	$: available = new Set(current?.powers.map((preset) => preset.power));

	const move = (slider: HTMLInputElement) => {
		const [value] = powers[Number(slider.value)];
		if (available.has(value)) choosePower(value);
		else slider.value = String(Math.max(position, 0));
	};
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
		{#if listed}
			<button
				type="button"
				class="flex items-center gap-1 text-xs text-base-500 dark:text-base-400"
				on:click={() => (listed = false)}
			>
				<ChevronLeft className="size-3" strokeWidth="2" />
				{$i18n.t('Model')}
			</button>
			<div class="mt-2 flex flex-col">
				{#each versions as item (item.id)}
					{#if item.powers.length}
						<button
							type="button"
							aria-pressed={item === current}
							class="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[0.8125rem] hover:bg-base-50 dark:hover:bg-base-800"
							on:click={() => {
								chooseVersion(item);
								listed = false;
							}}
						>
							<div class="flex size-4 shrink-0 items-center justify-center">
								{#if item === current}<Check className="size-3" />{/if}
							</div>
							{item.name}
						</button>
					{:else}
						<Unavailable label={item.name} variant="row" />
					{/if}
				{/each}
			</div>
		{:else}
			<label for="cos-power-slider" class="block text-xs text-base-500 dark:text-base-400"
				>{$i18n.t('Power of the next message')}</label
			>
			<input
				id="cos-power-slider"
				type="range"
				min="0"
				max={powers.length - 1}
				step="1"
				class="mt-2 w-full disabled:opacity-40"
				disabled={!available.size}
				title={available.size ? undefined : $models?.error}
				value={Math.max(position, 0)}
				aria-valuetext={position < 0 ? $i18n.t('Saved choice of the account') : $i18n.t(label)}
				on:input={(event) => move(event.currentTarget)}
			/>
			<div class="mt-1 flex justify-between text-[0.6875rem] text-base-500 dark:text-base-400">
				{#each powers as [value, name]}
					<span
						class="{value === $power
							? 'font-medium text-base-900 dark:text-base-0'
							: ''} {available.has(value) ? '' : 'opacity-40'}">{$i18n.t(name)}</span
					>
				{/each}
			</div>
			{#if versions.length}
				<button
					type="button"
					id="cos-power-version"
					class="mt-2 flex w-full items-center justify-between text-xs text-base-500 dark:text-base-400"
					on:click={() => (listed = true)}
				>
					{current?.name ?? $version}
					<ChevronRight className="size-3" strokeWidth="2" />
				</button>
			{/if}
		{/if}
	</div>
</Dropdown>
