import { ContextEvent } from '@lit/context';
import type { GwContext } from './context.ts';

/**
 * Read a context value once, from outside an element's lifecycle (for example in a command or a helper function).
 * `host` must be connected below the provider. Throws when nothing provides the context.
 */
export function consumeOnce<T>(host: HTMLElement, context: GwContext<string, T>): T {
	let found = false;
	let result: T;
	host.dispatchEvent(
		new ContextEvent(context, host, (value) => {
			found = true;
			result = value;
		}),
	);
	if (!found) throw new Error(`Nothing provides the context "${String(context)}" for this element.`);
	return result!;
}
