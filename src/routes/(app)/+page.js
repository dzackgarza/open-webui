import { redirect } from '@sveltejs/kit';
import { savedView } from '$lib/cos';

let first = location.pathname === '/';

export const load = async () => {
	const last = first && (await savedView).chat;
	first = false;
	if (last) redirect(307, `/c/${last}`);
};
