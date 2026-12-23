<script lang="ts">
	import { tick } from 'svelte';
	import type { Chart as Drawing } from 'chart.js';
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

	const shaded =
		(top: string, bottom: string) =>
		({ chart: { ctx, chartArea } }: { chart: Pick<Drawing, 'ctx' | 'chartArea'> }) => {
			if (!chartArea) return bottom;
			const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
			gradient.addColorStop(0, top);
			gradient.addColorStop(1, bottom);
			return gradient;
		};
	const mixed = (color: string, other: string) => `color-mix(in srgb, ${color}, ${other} 15%)`;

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
			const { color, borderTopColor, fontFamily } = getComputedStyle(target);
			const font = { family: fontFamily, size: 14 };
			const drawn = new Chart(target, {
				type: chartType,
				data: {
					labels: data.map((row) => String(row[xKey])),
					datasets: series.map(({ dataKey, label }, index) => {
						const hue = colors[index % colors.length];
						const bar = chartType === 'bar';
						return {
							label,
							data: data.map((row) => {
								const value = row[dataKey];
								return typeof value === 'number' ? value : null;
							}),
							borderColor: hue,
							backgroundColor: bar ? shaded(mixed(hue, 'white'), hue) : hue,
							hoverBackgroundColor: bar ? shaded(hue, mixed(hue, 'black')) : hue,
							borderWidth: bar ? 0 : 2,
							pointRadius: data.length > 30 ? 0 : 2
						};
					})
				},
				options: {
					animation: false,
					maintainAspectRatio: false,
					interaction: { mode: 'index', intersect: false },
					datasets: {
						bar: {
							categoryPercentage: 0.8,
							barPercentage: 0.95,
							maxBarThickness: 120,
							borderRadius: 8,
							borderSkipped: false
						}
					},
					scales: {
						x: {
							ticks: { color, font, maxRotation: 0, autoSkipPadding: 12, padding: 8 },
							grid: { display: false },
							border: { display: false }
						},
						y: {
							...(yAxisMin === null ? {} : { min: yAxisMin }),
							ticks: {
								color: '#666666',
								font,
								maxTicksLimit: 5,
								padding: 8,
								callback: (value) => `${value}${suffix}`
							},
							grid: { color: borderTopColor, drawTicks: false },
							border: { display: false, dash: [3, 3] }
						}
					},
					plugins: {
						legend: { display: false },
						tooltip: {
							cornerRadius: 8,
							padding: 8,
							caretSize: 0,
							usePointStyle: true,
							boxWidth: 8,
							boxHeight: 8,
							boxPadding: 4,
							callbacks: {
								label: ({ dataset, datasetIndex, formattedValue }) =>
									`${dataset.label} ${formattedValue}${series[datasetIndex].valueSuffix}`,
								labelColor: ({ datasetIndex }) => {
									const hue = colors[datasetIndex % colors.length];
									return { borderColor: hue, backgroundColor: hue };
								},
								labelPointStyle: () => ({ pointStyle: 'circle', rotation: 0 })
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
		<div class="font-bold">{chart.title}</div>
	{/if}
	{#if chart.description}
		<div class="text-xs text-base-500 dark:text-base-400">{chart.description}</div>
	{/if}
	<div class="relative mt-2 h-[324px] w-full" role="img" aria-label={label}>
		<canvas
			bind:this={canvas}
			class="border-black/5 text-base-900 dark:border-white/5 dark:text-base-100"
		></canvas>
	</div>
	{#if chart.series.length > 1}
		<ul class="!my-1 flex list-none flex-wrap gap-x-4 gap-y-1 !ps-0 text-xs">
			{#each chart.series as series, index (index)}
				<li class="!my-0 flex items-center gap-1.5 !ps-0">
					<span class="size-2 rounded-full" style:background-color={colors[index % colors.length]}
					></span>
					{series.label}
				</li>
			{/each}
		</ul>
	{/if}
</figure>
