/**
 * Make a loader for the module of a manifest. A manifest loads once, and a module that fails to load gives `fallback`
 * and an error in the console, so that one broken extension does not stop the others. `what` names it in the message.
 */
export function loadOnce<M extends { alias: string }, T>(
	what: string,
	load: (manifest: M) => Promise<{ default: T }>,
	fallback: T,
): (manifest: M) => Promise<T> {
	const loaded = new WeakMap<M, Promise<T>>();
	return (manifest) => {
		let pending = loaded.get(manifest);
		if (!pending) {
			pending = load(manifest).then(
				(module) => module.default,
				(error: unknown) => {
					console.error(`Could not load the ${what} "${manifest.alias}".`, error);
					return fallback;
				},
			);
			loaded.set(manifest, pending);
		}
		return pending;
	};
}
