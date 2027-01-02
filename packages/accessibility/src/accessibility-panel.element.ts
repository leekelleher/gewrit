import { css, html, LitElement } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import {
	ContextConsumer,
	GW_EXTENSION_REGISTRY_CONTEXT,
	GW_TEXT_INPUT_CONTEXT,
	GwLocalizeController,
	GwObserveController,
} from '@gewrit/core';
import type { GwPanelHandle, GwTextInputApi, Unsubscribe } from '@gewrit/core';
import { prose } from './checks.ts';
import type { GwAccessibilityCheckManifest, GwAccessibilityFinding } from './types.ts';

/** The version of Gewrit and the address of its repository. The build puts them here. */
declare const __GEWRIT_VERSION__: string;
declare const __GEWRIT_REPOSITORY__: string;

const GUIDE = `${__GEWRIT_REPOSITORY__}/blob/${__GEWRIT_VERSION__}/docs/accessible-writing.md`;

/** The width at which the panel of the app covers the text. */
const NARROW = '(max-width: 40rem)';

/** How long after the last change the text is checked again, in milliseconds. */
const DELAY = 300;

/** How long a check may take to answer, in milliseconds. */
const TIMEOUT = 10_000;

/** `answer`, or a failure when it takes too long, so that one check cannot hold back the others. */
function inTime<T>(answer: Promise<T>): Promise<T> {
	let timer: ReturnType<typeof setTimeout>;
	const late = new Promise<never>((_, reject) => {
		timer = setTimeout(() => reject(new Error('The check did not answer in time.')), TIMEOUT);
	});
	return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

interface Result {
	findings: (GwAccessibilityFinding & { line: number })[];
	/** The names of the checks that failed. */
	failed: string[];
}

/** The findings of an answer. It throws for an answer that the panel cannot show, which then names the check. */
function findingsOf(answer: unknown, length: number): GwAccessibilityFinding[] {
	const ok = (finding: GwAccessibilityFinding) =>
		Number.isInteger(finding?.from) &&
		Number.isInteger(finding.to) &&
		finding.from >= 0 &&
		finding.to >= finding.from &&
		finding.to <= length &&
		typeof finding.message === 'string' &&
		typeof finding.repair === 'string';
	if (!Array.isArray(answer) || !answer.every(ok)) throw new TypeError('The answer is not a list of findings.');
	return answer;
}

/** Each finding with its line, in the order of the text. */
function withLines(text: string, findings: GwAccessibilityFinding[]): Result['findings'] {
	let line = 1;
	let end = text.indexOf('\n');
	return findings
		.sort((a, b) => a.from - b.from)
		.map((finding) => {
			for (; end !== -1 && end < finding.from; end = text.indexOf('\n', end + 1)) line++;
			return { ...finding, line };
		});
}

/** The problems of the focused text, each a button that selects it. The list follows the text. */
export class GwAccessibilityPanelElement extends LitElement {
	static override properties = {
		panel: { attribute: false },
		_result: { state: true },
	};

	static override styles = css`
		:host {
			display: block;
			padding: 0 1rem 1rem;
		}

		#summary {
			display: block;
		}

		ul {
			margin: 0.75rem 0 0;
			padding: 0;
			list-style: none;
		}

		button {
			display: block;
			width: 100%;
			padding: 0.25rem 0.5rem;
			border: 1px solid transparent;
			border-radius: 0.25rem;
			color: inherit;
			background: transparent;
			font: inherit;
			text-align: start;
			cursor: pointer;
		}

		button:hover,
		button:focus-visible {
			border-color: var(--gw-border, currentColor);
		}

		span {
			display: block;
		}

		.repair,
		p {
			font-size: 0.75em;
		}

		.repair {
			opacity: 0.7;
		}

		a {
			color: inherit;
		}
	`;

	declare panel?: GwPanelHandle;
	/** `undefined` until the checks of a text have answered. */
	declare _result?: Result;

	readonly #localize = new GwLocalizeController(this);
	readonly #current = new GwObserveController<GwTextInputApi | undefined>(this, undefined, (input) =>
		this.#follow(input),
	);
	readonly #checks = new GwObserveController<readonly GwAccessibilityCheckManifest[]>(
		this,
		undefined,
		() => void this.#check(),
	);
	#input?: GwTextInputApi;
	/** The text that the list is about. */
	#checked?: string;
	/** The text that the checks were last asked about. */
	#asked?: string;
	/** Counts the runs of the checks, so that a late answer does not replace a newer one. */
	#request = 0;
	#unfollow?: Unsubscribe;
	#timer?: ReturnType<typeof setTimeout>;

	constructor() {
		super();
		new ContextConsumer(this, {
			context: GW_TEXT_INPUT_CONTEXT,
			callback: (holder) => this.#current.observe(holder.current),
		});
		new ContextConsumer(this, {
			context: GW_EXTENSION_REGISTRY_CONTEXT,
			callback: (registry) => this.#checks.observe(registry.byType('accessibilityCheck')),
		});
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.#follow(undefined);
	}

	/** The first problem takes the focus. Without one, the summary does, so that Enter does not leave the app. */
	override focus(): void {
		(this.renderRoot.querySelector('button') ?? this.renderRoot.querySelector<HTMLElement>('#summary')!).focus();
	}

	/** Check the text of `input`, and again after it changes. */
	#follow(input: GwTextInputApi | undefined): void {
		this.#unfollow?.();
		clearTimeout(this.#timer);
		this.#input = input;
		// The list is about another text now.
		this._result = undefined;
		void this.#check();
		this.#unfollow = input?.text.subscribe(() => {
			clearTimeout(this.#timer);
			this.#timer = setTimeout(() => {
				if (input.getText() !== this.#asked) void this.#check();
			}, DELAY);
		});
	}

	/** Run every check on the text. One that fails is named, and the others still count. */
	async #check(): Promise<void> {
		const request = ++this.#request;
		const text = this.#input?.getText();
		const checks = this.#checks.value;
		this.#asked = text;
		if (text === undefined || !checks?.length) {
			this._result = undefined;
			return;
		}
		const source = { text, prose: prose(text) };
		const answers = await Promise.allSettled(
			checks.map((check) =>
				inTime(
					// A copy each: a check cannot change what the others get.
					(async () => findingsOf(await (await check.api()).default({ ...source }), text.length))(),
				),
			),
		);
		if (request !== this.#request) return;
		const findings: GwAccessibilityFinding[] = [];
		const failed: string[] = [];
		answers.forEach((answer, index) => {
			if (answer.status === 'fulfilled') {
				// One at a time: a call cannot take any number of arguments.
				for (const finding of answer.value) findings.push(finding);
				return;
			}
			console.error(`The accessibility check "${checks[index]!.alias}" failed.`, answer.reason);
			failed.push(checks[index]!.name);
		});
		const first = !this._result;
		this.#checked = text;
		this._result = { findings: withLines(text, findings), failed };
		if (!first) return;
		// The panel took the focus before there was a problem to put it on.
		await this.updateComplete;
		if ((this.renderRoot as ShadowRoot).activeElement?.id === 'summary') this.focus();
	}

	#choose(finding: GwAccessibilityFinding): void {
		const input = this.#input!;
		// The places in the list are old for a moment after a change: a choice then only brings it up to date.
		if (input.getText() !== this.#checked) {
			// A run for this text can be on its way: a new one would drop its answer.
			if (input.getText() !== this.#asked) void this.#check();
			return;
		}
		input.focus();
		input.setSelection(finding.from, finding.to);
		input.revealSelection?.();
		if (matchMedia(NARROW).matches) this.panel?.close();
	}

	#summary(): string {
		if (!this.#input) return this.#localize.term('accessibility_no_text');
		if (this.#checks.value?.length === 0) return this.#localize.term('accessibility_no_checks');
		if (!this._result) return this.#localize.term('accessibility_checking');
		const { findings, failed } = this._result;
		// No findings is not an all clear while a check did not run.
		if (failed.length && !findings.length) return this.#localize.term('accessibility_incomplete');
		return this.#localize.term('accessibility_found', findings.length);
	}

	/** The button that has the focus, and its place in the list. */
	#focused?: { button: HTMLElement; index: number };

	#buttons(): HTMLElement[] {
		return [...this.renderRoot.querySelectorAll<HTMLElement>('li button')];
	}

	protected override willUpdate(): void {
		const active = (this.renderRoot as ShadowRoot).activeElement as HTMLElement | null;
		const index = active ? this.#buttons().indexOf(active) : -1;
		this.#focused = index === -1 ? undefined : { button: active!, index };
	}

	// A list that changes must not drop the focus: Escape would then no longer close the panel.
	protected override updated(): void {
		const focused = this.#focused;
		if (!focused || (this.renderRoot as ShadowRoot).activeElement === focused.button) return;
		const buttons = this.#buttons();
		const next = focused.button.isConnected ? focused.button : buttons[Math.min(focused.index, buttons.length - 1)];
		(next ?? this.renderRoot.querySelector<HTMLElement>('#summary')!).focus();
	}

	/** Each finding with a key that stays while the text around it changes: its message, and which of those it is. */
	#keyed(): { key: string; finding: Result['findings'][number] }[] {
		const count = new Map<string, number>();
		return (this._result?.findings ?? []).map((finding) => {
			const nth = count.get(finding.message) ?? 0;
			count.set(finding.message, nth + 1);
			return { key: `${nth} ${finding.message}`, finding };
		});
	}

	protected override render() {
		return html`<div role="status">
				<strong id="summary" tabindex="-1">${this.#summary()}</strong>
				${this._result?.failed.map(
					(name) => html`<p class="failed">${this.#localize.term('accessibility_failed', name)}</p>`,
				)}
			</div>
			<ul>
				${repeat(
					this.#keyed(),
					({ key }) => key,
					({ finding }) =>
						html`<li>
							<button type="button" @click=${() => this.#choose(finding)}>
								<span
									>${this.#localize.term('accessibility_line', finding.line, this.#localize.string(finding.message))}</span
								>
								<span class="repair">${this.#localize.string(finding.repair)}</span>
							</button>
						</li>`,
				)}
			</ul>
			<p>
				<a href=${GUIDE} target="_blank" rel="noopener">${this.#localize.term('accessibility_guide')}</a>
			</p>`;
	}
}

customElements.define('gw-accessibility-panel', GwAccessibilityPanelElement);

declare global {
	interface HTMLElementTagNameMap {
		'gw-accessibility-panel': GwAccessibilityPanelElement;
	}
}
