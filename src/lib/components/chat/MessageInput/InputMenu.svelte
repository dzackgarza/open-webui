<script lang="ts">
	import { getContext } from 'svelte';

	import { user, visibleControls } from '$lib/stores';

	import Dropdown from '$lib/components/common/Dropdown.svelte';
	import DropdownMenu from '$lib/components/common/DropdownMenu.svelte';
	import Tooltip from '$lib/components/common/Tooltip.svelte';
	import Clip from '$lib/components/icons/Clip.svelte';
	import Camera from '$lib/components/icons/Camera.svelte';
	import Wrench from '$lib/components/icons/Wrench.svelte';
	import Unavailable from '$lib/components/layout/Sidebar/Unavailable.svelte';

	const i18n: any = getContext('i18n');

	export let files = [];
	export let selectedModels: string[] = [];
	export let fileUploadCapableModels: string[] = [];
	export let visionCapableModels: string[] = [];

	export let screenCaptureHandler: Function;
	export let uploadFilesHandler: Function;
	export let inputFilesHandler: Function;
	export let onClose: Function;
	export let show = false;
	export let closeOnOutsideClick = true;

	$: showImageCapture = visionCapableModels.length > 0 && $visibleControls['chat.capture'];
	$: fileUploadEnabled =
		fileUploadCapableModels.length === selectedModels.length &&
		($user?.role === 'admin' || $user?.permissions?.chat?.file_upload);
	$: if (!fileUploadEnabled && files.some((file) => file.type !== 'text')) {
		files = files.filter((file) => file.type === 'text');
	}

	const detectMobile = () => {
		const userAgent = navigator.userAgent || navigator.vendor || window.opera;
		return /android|iphone|ipad|ipod|windows phone/i.test(userAgent);
	};

	const handleFileChange = (event) => {
		const inputFiles = Array.from(event.target?.files);
		if (inputFiles && inputFiles.length > 0) inputFilesHandler(inputFiles);
	};
</script>

<input
	id="camera-input"
	type="file"
	accept="image/*"
	capture="environment"
	on:change={handleFileChange}
	class="hidden"
/>

<Dropdown
	bind:show
	{closeOnOutsideClick}
	visualViewportAware
	contentClass="flex flex-col overflow-hidden!"
	onOpenChange={(state) => {
		if (state === false) onClose();
	}}
>
	<Tooltip content={$i18n.t('More')}>
		<slot />
	</Tooltip>

	<div slot="content" class="flex min-h-0 flex-col">
		<DropdownMenu className="w-70 overflow-y-auto overflow-x-hidden scrollbar-thin">
			<Tooltip
				content={fileUploadCapableModels.length !== selectedModels.length
					? $i18n.t('Model(s) do not support file upload')
					: !fileUploadEnabled
						? $i18n.t('You do not have permission to upload files.')
						: ''}
				className="w-full"
			>
				<button
					role="menuitem"
					class="flex w-full gap-2 items-center h-[1.6875rem] px-2 text-[0.8125rem] font-normal select-none cursor-pointer hover:bg-base-50/40 dark:hover:bg-base-800/40 rounded-xl text-left {!fileUploadEnabled
						? 'opacity-50'
						: ''}"
					type="button"
					on:click={() => {
						if (fileUploadEnabled) {
							uploadFilesHandler();
							show = false;
						}
					}}
				>
					<Clip />
					<div class="line-clamp-1">{$i18n.t('Upload Files')}</div>
				</button>
			</Tooltip>

			{#if showImageCapture}
				<Tooltip
					content={fileUploadCapableModels.length !== selectedModels.length
						? $i18n.t('Model(s) do not support file upload')
						: !fileUploadEnabled
							? $i18n.t('You do not have permission to upload files.')
							: ''}
					className="w-full"
				>
					<button
						role="menuitem"
						class="flex w-full gap-2 items-center h-[1.6875rem] px-2 text-[0.8125rem] font-normal select-none cursor-pointer hover:bg-base-50/40 dark:hover:bg-base-800/40 rounded-xl text-left {!fileUploadEnabled
							? 'opacity-50'
							: ''}"
						type="button"
						on:click={() => {
							if (fileUploadEnabled) {
								if (!detectMobile()) {
									screenCaptureHandler();
								} else {
									document.getElementById('camera-input')?.click();
								}
								show = false;
							}
						}}
					>
						<Camera className="size-4" />
						<div class="line-clamp-1">
							{detectMobile() ? $i18n.t('Camera') : $i18n.t('Screenshot')}
						</div>
					</button>
				</Tooltip>
			{/if}

			<Unavailable label={$i18n.t('Tools')}><Wrench className="size-3.5" /></Unavailable>
		</DropdownMenu>
	</div>
</Dropdown>
