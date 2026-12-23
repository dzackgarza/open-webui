<script lang="ts">
	import { tick } from 'svelte';
	import { theme } from '$lib/stores';
	import type { ChartContent } from '$lib/utils/marked/component-extension';

	let { chart }: { chart: ChartContent } = $props();

	const colors = ['#0072B2', '#E69F00', '#009E73', '#D55E00', '#CC79A7', '#56B4E9'];
	const suffixes = $derived([...new Set(chart.series.map(({ valueSuffix }) => valueSuffix))]);
	const label = $derived(
		[chart.title, chart.description, ...chart.series.map((series) => series.label)]
			.filter((part) => part !== null)
			.join('. ')
	);

	let canvas = $state<HTMLCanvasElement>();

	$effect(() => {
		const target = canvas;
		if (!$theme || !target) return;
		const { chartType, xKey, yAxisMin, series, data } = chart;
		const suffix = suffixes.length === 1 ? suffixes[0] : '';
		let stopped = false;
		let stop = () => {};
		const draw = async () => {
			const [{ Chart }] = await Promise.all([import('chart.js/auto'), tick()]);
			if (stopped) return;
			const { color, borderTopColor } = getComputedStyle(target);
			const drawn = new Chart(target, {
				type: chartType,
				data: {
					labels: data.map((row) => String(row[xKey])),
					datasets: series.map(({ dataKey, label }, index) => ({
						label,
						data: data.map((row) => {
							const value = row[dataKey];
							return typeof value === 'number' ? value : null;
						}),
						borderColor: colors[index % colors.length],
						backgroundColor: colors[index % colors.length],
						borderWidth: chartType === 'line' ? 2 : 0,
						pointRadius: data.length > 30 ? 0 : 2
					}))
				},
				options: {
					animation: false,
					maintainAspectRatio: false,
					interaction: { mode: 'index', intersect: false },
					scales: {
						x: { ticks: { color, maxRotation: 0, autoSkipPadding: 12 }, grid: { display: false } },
						y: {
							...(yAxisMin === null ? {} : { min: yAxisMin }),
							ticks: { color, callback: (value) => `${value}${suffix}` },
							grid: { color: borderTopColor }
						}
					},
					plugins: {
						legend: { display: false },
						tooltip: {
							callbacks: {
								label: ({ dataset, datasetIndex, formattedValue }) =>
									`${dataset.label}: ${formattedValue}${series[datasetIndex].valueSuffix}`
							}
						}
					}
				}
			});
			stop = () => drawn.destroy();
		};
		void draw();
		return () => {
			stopped = true;
			stop();
		};
	});
</script>

<figure class="!my-2 w-full min-w-0">
	{#if chart.title}
		<div class="text-sm font-medium">{chart.title}</div>
	{/if}
	{#if chart.description}
		<div class="text-xs text-base-500 dark:text-base-400">{chart.description}</div>
	{/if}
	<div class="relative mt-2 h-56 w-full" role="img" aria-label={label}>
		<canvas
			bind:this={canvas}
			class="border-base-100 text-base-500 dark:border-base-800 dark:text-base-400"
		></canvas>
	</div>
	<ul class="!my-1 flex list-none flex-wrap gap-x-4 gap-y-1 !ps-0 text-xs">
		{#each chart.series as series, index (index)}
			<li class="!my-0 flex items-center gap-1.5 !ps-0">
				<span class="size-2 rounded-full" style:background-color={colors[index % colors.length]}
				></span>
				{series.label}
			</li>
		{/each}
	</ul>
</figure>
