import { createContext } from '@lit/context';
import type { Context } from '@lit/context';

export { ContextConsumer, ContextProvider } from '@lit/context';
export type { Context as GwContext } from '@lit/context';

/**
 * Create a context token. The alias identifies it, so name it like `GW_TEXT_INPUT_CONTEXT`'s alias: 'Gw.Context.TextInput'.
 * Provide a stable API object. Put the parts that change in `State<T>` fields, so consumers do not need to
 * subscribe to the context itself.
 */
export function createGwContext<T>(alias: string): Context<string, T> {
	return createContext<T, string>(alias);
}
