<script lang="ts">
	import { getContext } from 'svelte';
	import type { Token } from 'marked';
	import { toast } from 'svelte-sonner';
	import { settings } from '$lib/stores';
	import { runComponent } from '$lib/cos';
	import { safeLinkUrl } from '$lib/utils';
	import { safeImageUrl } from '$lib/utils/safeImageUrl';
	import {
		chartContent,
		isRecord,
		textOf,
		type ComponentToken,
		type Json
	} from '$lib/utils/marked/component-extension';
	import CodeBlock from '$lib/components/chat/Messages/CodeBlock.svelte';
	import Collapsible from '$lib/components/common/Collapsible.svelte';
	import Photo from '$lib/components/icons/Photo.svelte';
	import ComponentChart from './ComponentChart.svelte';
	import ComponentIcon from './ComponentIcon.svelte';
	import ComponentLink from './ComponentLink.svelte';
	import KatexRenderer from './KatexRenderer.svelte';
	import MarkdownInlineTokens from './MarkdownInlineTokens.svelte';
	import MarkdownTokens from './MarkdownTokens.svelte';

	type Props = {
		id: string;
		token: ComponentToken;
		done?: boolean;
		sourceIds?: string[];
		onSourceClick?: (id: string) => void;
	};

	let { id, token, done = true, sourceIds = [], onSourceClick = () => {} }: Props = $props();

	const markdown = getContext<{ messageId: string }>('markdown');

	const textColors: Record<string, string> = {
		default: 'text-base-900 dark:text-base-100',
		secondary: 'text-base-500 dark:text-base-400',
		tertiary: 'text-base-400 dark:text-base-500',
		success: 'text-green-700 dark:text-green-400',
		warning: 'text-amber-700 dark:text-amber-400',
		danger: 'text-red-700 dark:text-red-400'
	};
	const badgeColors: Record<string, string> = {
		success: 'bg-green-500/20 text-green-700 dark:text-green-200',
		warning: 'bg-amber-500/20 text-amber-700 dark:text-amber-200',
		danger: 'bg-red-500/20 text-red-700 dark:text-red-200',
		secondary: 'bg-base-500/20 text-base-700 dark:text-base-200'
	};
	const surfaces: Record<string, string> = {
		surface: 'bg-base-0 dark:bg-base-900',
		'surface-secondary': 'bg-base-50 dark:bg-base-850',
		'surface-tertiary': 'bg-base-100 dark:bg-base-800',
		'surface-elevated': 'bg-base-0 dark:bg-base-850',
		border: 'bg-base-200 dark:bg-base-700',
		success: 'bg-green-500/10',
		warning: 'bg-amber-500/10',
		danger: 'bg-red-500/10'
	};
	const borders: Record<string, string> = {
		default: 'border-base-200 dark:border-base-700',
		border: 'border-base-200 dark:border-base-700',
		subtle: 'border-base-100 dark:border-base-800',
		success: 'border-green-500/40',
		warning: 'border-amber-500/40',
		danger: 'border-red-500/40'
	};
	const radii: Record<string, string> = {
		sm: '0.25rem',
		md: '0.375rem',
		lg: '0.5rem',
		xl: '0.75rem',
		'2xl': '1rem',
		'3xl': '1.5rem',
		full: '9999px'
	};
	const textSizes: Record<string, string> = {
		'2xs': '0.625rem',
		xs: '0.75rem',
		sm: '0.875rem',
		lg: '1.125rem',
		xl: '1.25rem',
		'2xl': '1.5rem',
		'3xl': '1.875rem'
	};
	const weights: Record<string, string> = {
		normal: '400',
		medium: '500',
		semibold: '600',
		bold: '700'
	};
	const titles: Record<string, { tag: string; size: string }> = {
		sm: { tag: 'h4', size: '!text-sm' },
		md: { tag: 'h3', size: '!text-base' },
		lg: { tag: 'h2', size: '!text-lg' },
		xl: { tag: 'h1', size: '!text-xl' },
		'2xl': { tag: 'h1', size: '!text-2xl' }
	};

	const css = (value: Json | undefined) =>
		typeof value === 'number' ? `${value}px` : (textOf(value) ?? undefined);
	const steps = (value: Json | undefined) =>
		typeof value === 'number' ? `${value * 0.25}rem` : (textOf(value) ?? undefined);
	const plain = (value: Json | undefined) =>
		typeof value === 'number' || typeof value === 'string' ? String(value) : undefined;
	const named = (names: Record<string, string>, value: string | null) =>
		value !== null && value in names ? names[value] : undefined;
	const declarations = (properties: Record<string, string | undefined>) =>
		Object.entries(properties)
			.filter(([, value]) => value !== undefined)
			.map(([property, value]) => `${property}: ${value}`)
			.join('; ');

	const name = $derived(token.name);
	const props = $derived(token.attributes);
	const result = $derived(isRecord(props.state) ? props.state : null);
	const color = $derived(textOf(props.color));
	const colorClass = $derived(named(textColors, color) ?? '');
	const customColor = $derived(color !== null && !(color in textColors) ? color : undefined);

	const radius = $derived(named(radii, textOf(props.radius)) ?? css(props.radius));
	const soft = $derived(name === 'card' && props.variant === 'soft');
	const background = $derived(
		textOf(props.background) ??
			(name !== 'card' ? null : soft ? 'surface-tertiary' : 'surface-elevated')
	);
	const border = $derived(
		props.border === true || (name === 'card' && !soft && props.border === undefined)
			? 'default'
			: textOf(props.border)
	);
	const surface = $derived(
		[
			named(surfaces, background) ?? '',
			border === null ? '' : `border ${named(borders, border) ?? ''}`
		].join(' ')
	);
	const surfaceStyle = $derived({
		'background-color': background !== null && !(background in surfaces) ? background : undefined,
		'border-color': border !== null && !(border in borders) ? border : undefined,
		'border-radius': radius ?? (name === 'card' ? radii.xl : undefined),
		padding: steps(props.padding) ?? (name !== 'card' ? undefined : soft ? '0.75rem' : '1rem'),
		overflow: props.clip === true ? 'hidden' : undefined,
		flex: props.flex === true ? '1' : plain(props.flex),
		width: css(props.width) ?? css(props.size),
		height: css(props.height) ?? css(props.size),
		'min-width': css(props.minWidth),
		'max-width': css(props.maxWidth),
		'min-height': css(props.minHeight),
		'max-height': css(props.maxHeight)
	});
	const spaced = (value: Json | undefined) =>
		textOf(value)?.replace(/^(between|around|evenly)$/, 'space-$1');
	const layoutStyle = $derived(
		declarations({
			...surfaceStyle,
			gap: steps(props.gap),
			'align-items': plain(props.align),
			'justify-content': spaced(props.justify),
			'flex-wrap': props.wrap === true ? 'wrap' : plain(props.wrap)
		})
	);
	const horizontal = $derived(name === 'row' || props.direction === 'row');
	const gridStyle = $derived(
		declarations({
			...surfaceStyle,
			'grid-template-columns':
				typeof props.columns === 'number'
					? `repeat(${props.columns}, minmax(0, 1fr))`
					: plain(props.columns),
			gap: steps(props.gap) ?? '1rem 0.75rem',
			'align-items': plain(props.align),
			'justify-content': spaced(props.justify)
		})
	);
	const size = $derived(textOf(props.size) ?? 'md');
	const textStyle = $derived(
		declarations({
			color: customColor,
			'font-size':
				name === 'title' ? undefined : (named(textSizes, textOf(props.size)) ?? css(props.size)),
			'font-weight': named(weights, textOf(props.weight)) ?? plain(props.weight),
			'text-align': plain(props.textAlign),
			'font-variant-numeric': props.tabularNums === true ? 'tabular-nums' : undefined,
			'white-space': props.preserveWhitespace === true ? 'pre-wrap' : undefined
		})
	);
	const heading = $derived(size in titles ? titles[size] : titles.md);
	const url = $derived(textOf(result?.url) ?? textOf(props.url) ?? '');
	const linkUrl = $derived(textOf(props.url) ?? url);
	const chart = $derived(name === 'Chart' ? chartContent(props.content) : null);
	const image = $derived.by(() => {
		const images = result?.images;
		const [first] = Array.isArray(images) ? images : [];
		return isRecord(first) && typeof first.content_url === 'string'
			? { src: first.content_url, title: textOf(first.title) }
			: null;
	});
	const frame = $derived(
		declarations({
			'aspect-ratio': plain(result?.frame_aspect_ratio) ?? plain(props.aspectRatio),
			'max-width': css(result?.frame_max_width) ?? css(props.maxWidth)
		})
	);
	const isPart = (list: Token[], part: string) =>
		list.filter((item) => item.type === 'component' && 'name' in item && item.name === part);

	let open = $state(false);

	const run = async (handler: Json | undefined) => {
		if (typeof handler !== 'string') return true;
		try {
			await runComponent(markdown.messageId, handler);
			return true;
		} catch (error) {
			toast.error(error instanceof Error ? error.message : String(error));
			return false;
		}
	};
	const pressed = (event: KeyboardEvent, action: () => void) => {
		if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return;
		event.preventDefault();
		action();
	};
	const checked = $derived((props.checked ?? props.defaultChecked) === true);
	const change = async (event: Event & { currentTarget: HTMLInputElement }) => {
		const input = event.currentTarget;
		if (!(await run(props.onChange))) input.checked = checked;
	};
</script>

{#snippet body(tokens: Token[], phrase: boolean)}
	{#if phrase}
		<MarkdownInlineTokens id="{id}-c" {tokens} {done} {sourceIds} {onSourceClick} />
	{:else}
		<MarkdownTokens
			id="{id}-c"
			messageId={markdown.messageId}
			{tokens}
			{done}
			{sourceIds}
			{onSourceClick}
			editCodeBlock={false}
		/>
	{/if}
{/snippet}

{#snippet content()}{@render body(token.tokens, token.phrase)}{/snippet}

{#if token.script}
	<Collapsible
		id="cos-unknown-{id}"
		title="Unknown content: {name}"
		className="w-full text-sm text-base-500"
	>
		<pre
			slot="content"
			class="mt-1 max-h-80 overflow-auto rounded-lg bg-base-50 p-2 text-xs whitespace-pre-wrap dark:bg-base-850">{token.text}</pre>
	</Collapsible>
{:else if ['box', 'col', 'row', 'grid-item', 'card'].includes(name)}
	<div
		data-component={name}
		class="flex min-w-0 {horizontal ? '' : 'flex-col'} {surface} {name === 'card'
			? 'my-2'
			: ''} [&>*]:!my-0"
		style={layoutStyle}
	>
		{@render content()}
	</div>
{:else if name === 'grid'}
	<div data-component="grid" class="grid min-w-0 {surface} [&>*]:!my-0" style={gridStyle}>
		{@render content()}
	</div>
{:else if name === 'title'}
	<svelte:element
		this={heading.tag}
		dir="auto"
		class="{heading.size} !font-semibold {colorClass}"
		style={textStyle}>{@render content()}</svelte:element
	>
{:else if name === 'text' && !token.inline && props.inline !== true}
	{#if token.phrase}
		<p dir="auto" class={colorClass} style={textStyle}>{@render content()}</p>
	{:else}
		<div dir="auto" class={colorClass} style={textStyle}>{@render content()}</div>
	{/if}
{:else if name === 'text'}
	<span class={colorClass} style={textStyle}>{@render content()}</span>
{:else if name === 'caption'}
	<span
		dir="auto"
		class="text-xs font-normal {color === null ? textColors.secondary : colorClass}"
		style={textStyle}>{@render content()}</span
	>
{:else if name === 'badge'}
	<span
		data-component="badge"
		class="inline-flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium {named(
			badgeColors,
			color
		) ?? badgeColors.secondary}">{@render content()}</span
	>
{:else if name === 'divider'}
	<hr
		class="w-full border-t {named(borders, color) ?? borders.default}"
		style:border-color={color !== null && !(color in borders) ? color : undefined}
	/>
{:else if name === 'spacer'}
	<div data-component="spacer" class="flex-1"></div>
{:else if name === 'icon'}
	<span
		data-component="icon"
		class="{token.inline || props.inline === true
			? 'inline-block align-[-0.125em]'
			: 'inline-flex shrink-0'} {colorClass}"
		style:color={customColor}
		><ComponentIcon name={textOf(props.name) ?? ''} size={props.size} /></span
	>
{:else if name === 'table'}
	<div class="my-2 w-full overflow-x-auto">
		<table class="w-full text-sm"><tbody>{@render content()}</tbody></table>
	</div>
{:else if name === 'table-row'}
	<tr class="border-b border-base-100 last:border-b-0 dark:border-base-800">
		{@render content()}
	</tr>
{:else if name === 'table-cell'}
	<svelte:element
		this={props.header === true ? 'th' : 'td'}
		dir="auto"
		class="!px-3 !py-2 [&>*]:!my-0"
		style={declarations({ 'text-align': plain(props.align) ?? 'start', width: css(props.width) })}
		>{@render content()}</svelte:element
	>
{:else if name === 'list'}
	<svelte:element
		this={props.marker === 'number' ? 'ol' : 'ul'}
		dir="auto"
		class={props.marker === 'none' ? 'list-none !ps-0' : ''}
		style={props.gap === undefined
			? ''
			: declarations({ display: 'flex', 'flex-direction': 'column', gap: steps(props.gap) })}
		>{@render content()}</svelte:element
	>
{:else if name === 'list-item'}
	<li dir="auto">{@render content()}</li>
{:else if name === 'math'}
	<KatexRenderer content={token.text} displayMode={props.block === true} />
{:else if name === 'CodeBlock'}
	<CodeBlock
		{id}
		collapsed={$settings?.collapseCodeBlocks ?? false}
		token={{ type: 'code', raw: token.text, text: token.text }}
		lang={textOf(props.language) ?? ''}
		code={token.text}
		edit={false}
		run={false}
	/>
{:else if name === 'WritingBlock' || name === 'blockquote'}
	<blockquote dir="auto">{@render content()}</blockquote>
{:else if name === 'popover'}
	<div data-component="popover" class="min-w-0">
		<div
			role="button"
			tabindex="0"
			aria-expanded={open}
			class="w-fit cursor-pointer"
			onclick={() => (open = !open)}
			onkeydown={(event) => pressed(event, () => (open = !open))}
		>
			{@render body(isPart(token.tokens, 'popover-trigger'), token.phrase)}
		</div>
		{#if open}
			<div class="mt-1 rounded-xl border bg-base-0 p-3 dark:bg-base-850 {borders.default}">
				{@render body(isPart(token.tokens, 'popover-content'), token.phrase)}
			</div>
		{/if}
	</div>
{:else if name === 'popover-trigger' || name === 'popover-content'}
	{@render content()}
{:else if name === 'button'}
	<button
		type="button"
		class="w-fit shrink-0 rounded-full font-medium transition {props.size === 'sm'
			? 'px-3 py-1 text-xs'
			: 'px-3.5 py-1.5 text-sm'} {props.variant === 'secondary'
			? 'bg-base-100 hover:bg-base-200 dark:bg-base-800 dark:hover:bg-base-700'
			: props.variant === 'outline'
				? 'border border-base-200 hover:bg-base-50 dark:border-base-700 dark:hover:bg-base-850'
				: 'bg-base-900 text-base-0 hover:bg-base-800 dark:bg-base-0 dark:text-base-900 dark:hover:bg-base-100'}"
		disabled={props.disabled === true}
		onclick={() => run(props.onClick)}>{@render content()}</button
	>
{:else if name === 'pressable'}
	<svelte:element
		this={token.inline ? 'span' : 'div'}
		role="button"
		tabindex="0"
		class="min-w-0 cursor-pointer"
		onclick={() => run(props.onClick)}
		onkeydown={(event: KeyboardEvent) => pressed(event, () => void run(props.onClick))}
		>{@render content()}</svelte:element
	>
{:else if name === 'checkbox'}
	<label class="inline-flex w-fit cursor-pointer items-center gap-2">
		<input type="checkbox" {checked} disabled={props.disabled === true} onchange={change} />
		<span>{@render content()}</span>
	</label>
{:else if name === 'Link' && linkUrl}
	<ComponentLink url={linkUrl}>
		{#if token.tokens.length > 0}{@render content()}{:else}{textOf(result?.title) ??
				textOf(props.title) ??
				linkUrl}{/if}
	</ComponentLink>
{:else if name === 'Entity' && result}
	<span class="underline decoration-dotted underline-offset-2">{textOf(result.value) ?? ''}</span>
{:else if chart}
	<ComponentChart {chart} />
{:else if name === 'image' && /^https?:/i.test(textOf(props.src) ?? '')}
	<ComponentLink url={textOf(props.src) ?? ''}>{textOf(props.alt) ?? props.src}</ComponentLink>
{:else if name === 'image'}
	<img
		src={safeImageUrl(textOf(props.src) ?? '')}
		alt={textOf(props.alt) ?? ''}
		class="max-w-full"
		style={declarations({
			'object-fit': plain(props.fit),
			'border-radius': radius,
			width: css(props.width),
			height: css(props.height)
		})}
	/>
{:else if name === 'AsyncImage'}
	<div
		data-component="AsyncImage"
		class="my-2 w-full overflow-hidden rounded-xl bg-base-100 dark:bg-base-800"
		style={frame}
	>
		{#if image}
			<a
				href={safeLinkUrl(image.src)}
				target="_blank"
				rel="noopener noreferrer"
				class="flex size-full min-h-24 flex-col items-center justify-center gap-1.5 px-4 text-center text-xs !no-underline {textColors.secondary}"
			>
				<Photo className="size-6 shrink-0" strokeWidth="1.5" />
				<span class="line-clamp-2">{image.title ?? textOf(props.query) ?? image.src}</span>
			</a>
		{:else}
			<div
				role="img"
				aria-label="Image unavailable"
				class="flex size-full min-h-24 items-center justify-center text-base-400 dark:text-base-500"
			>
				<Photo className="size-6" strokeWidth="1.5" />
			</div>
		{/if}
	</div>
{:else if name === 'DisplayAutomation' && result}
	<div
		data-component="DisplayAutomation"
		class="mt-3 mb-2 flex min-h-[70px] w-full items-center gap-2.5 rounded-2xl p-3 {surfaces[
			'surface-tertiary'
		]}"
	>
		<span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-black text-white">
			<ComponentIcon name="clock" size="2xl" />
		</span>
		<span class="min-w-0 flex-1">
			<span class="block truncate font-medium">{textOf(result.title) ?? ''}</span>
			<span class="block truncate text-sm {textColors.secondary}"
				>{textOf(result.schedule_label) ?? ''}</span
			>
		</span>
		<a
			href={safeLinkUrl(url)}
			target="_blank"
			rel="noopener noreferrer"
			class="shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium !no-underline {borders.default}"
			>{textOf(result.open_label) ?? ''}</a
		>
	</div>
{/if}
