let closeCard: (() => void) | null = null;

const escape = (event: KeyboardEvent) => {
	if (event.key !== 'Escape' || event.isComposing) return;
	event.preventDefault();
	event.stopImmediatePropagation();
	closeCard?.();
};

export const cardOpened = (close: () => void) => {
	if (closeCard !== close) closeCard?.();
	closeCard = close;
	window.addEventListener('keydown', escape, true);
};

export const cardClosed = (close: () => void) => {
	if (closeCard !== close) return;
	closeCard = null;
	window.removeEventListener('keydown', escape, true);
};
