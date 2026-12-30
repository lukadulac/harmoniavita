const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;

// Kept in memory, so each server instance counts on its own. That is enough to
// stop simple floods; a hard limit belongs in the Vercel Firewall.
const requests = new Map<string, number[]>();

export function isRateLimited(key: string, now = Date.now()): boolean {
	requests.forEach((times, storedKey) => {
		const recent = times.filter((time) => now - time < WINDOW_MS);
		if (recent.length) requests.set(storedKey, recent);
		else requests.delete(storedKey);
	});

	const recent = requests.get(key) ?? [];
	if (recent.length >= MAX_REQUESTS) return true;

	requests.set(key, [...recent, now]);
	return false;
}
