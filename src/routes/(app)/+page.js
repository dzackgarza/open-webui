import { redirect } from '@sveltejs/kit';

let first = true;

export const load = () => {
	const last = first && localStorage.cosLastChat;
	first = false;
	if (last) redirect(307, `/c/${last}`);
};
