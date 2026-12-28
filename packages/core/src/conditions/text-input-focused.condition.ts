import { GW_TEXT_INPUT_CONTEXT } from '../text-input/text-input-context.ts';
import type { GwConditionFactory } from '../extension-registry/manifest-types.ts';
import { State } from '../state/state.ts';
import type { Unsubscribe } from '../state/state.ts';

/** The element that has the focus, looking through shadow roots. */
function deepActiveElement(): Element | null {
	let active = document.activeElement;
	while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
	return active;
}

/** Is `node` inside `ancestor`, when a shadow root counts as part of its host? */
function contains(ancestor: Node, node: Node | null): boolean {
	for (let current = node; current; current = current instanceof ShadowRoot ? current.host : current.parentNode) {
		if (current === ancestor) return true;
	}
	return false;
}

/**
 * True while the focus is inside the focused text input and it is in edit mode (see `GwTextInputApi.editing`).
 * Use it for keys that the text input needs, such as Tab and Enter, so that they keep their meaning elsewhere.
 */
const textInputFocused: GwConditionFactory = ({ consume }) => {
	const holder = consume(GW_TEXT_INPUT_CONTEXT);
	const compute = (): boolean => {
		const input = holder.current.get();
		return !!input && input.editing.get() && contains(input.element, deepActiveElement());
	};
	return {
		get: compute,
		subscribe(observer, options) {
			const state = new State(compute());
			const update = (): void => state.set(compute());
			let stopEditing: Unsubscribe | undefined;
			const stopCurrent = holder.current.subscribe((input) => {
				stopEditing?.();
				stopEditing = input?.editing.subscribe(update, { immediate: false });
				update();
			});
			document.addEventListener('focusin', update);
			document.addEventListener('focusout', update);
			const stop = state.subscribe(observer, options);
			return () => {
				stop();
				stopCurrent();
				stopEditing?.();
				document.removeEventListener('focusin', update);
				document.removeEventListener('focusout', update);
			};
		},
	};
};

export default textInputFocused;
