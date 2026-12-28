import type { GwHostContext } from '../extension-registry/manifest-types.ts';
import { consumeOnce } from './consume-once.ts';

/** The context that commands, conditions, palette sources and entry points receive for an element. */
export function hostContext(host: HTMLElement): GwHostContext {
	return { host, consume: (context) => consumeOnce(host, context) };
}
