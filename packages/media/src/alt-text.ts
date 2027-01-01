import { consumeOnce, GW_EXTENSION_REGISTRY_CONTEXT, peek } from '@gewrit/core';

/** The command of the `accessibility` package, which may not be loaded. */
const CHECK = 'Gw.Command.Accessibility.Check';

/** Say that `missing` inserted images have no alt text yet. Nothing is said for none. */
export function remindAltText(host: HTMLElement, missing: number): void {
	if (!missing) return;
	const check = consumeOnce(host, GW_EXTENSION_REGISTRY_CONTEXT).get(CHECK);
	const many = check ? '#media_alt_many_check' : '#media_alt_many';
	peek(host, { message: missing === 1 ? '#media_alt_one' : many });
}
