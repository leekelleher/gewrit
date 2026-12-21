import { createGwContext } from '../context/context.ts';
import type { GwExtensionRegistry } from '../extension-registry/registry.ts';
import type { GwSettingManifest, GwSettingValue } from '../extension-registry/manifest-types.ts';
import { select } from '../state/observable.ts';
import type { Observable } from '../state/observable.ts';
import { State } from '../state/state.ts';

/** Where the values of the user are kept: one JSON object in `localStorage`. */
export const SETTINGS_STORAGE_KEY = 'gewrit:settings';

type Values = Readonly<Record<string, unknown>>;

/**
 * The values of the `setting` extensions. A value comes from the user (`scope: 'user'` only), else from the site
 * (`gewrit.config.json`), else from the default of the manifest. A value of the wrong type, or one that is not in
 * `meta.options`, is ignored with a warning.
 */
export class GwSettingsManager {
	readonly #registry: GwExtensionRegistry;
	readonly #storage: Pick<Storage, 'getItem' | 'setItem'>;
	readonly #state: State<{ site: Values; user: Values }>;
	/** The keys that were warned about, so a bad value warns once and not on every read. */
	readonly #warned = new Set<string>();

	/** `storage` is where the values of the user are kept. */
	constructor(registry: GwExtensionRegistry, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
		this.#registry = registry;
		this.#storage = storage;
		this.#state = new State({ site: {}, user: this.#readStored() });
	}

	/** Set the values of the site, from `gewrit.config.json`. */
	configure(values: Values): void {
		this.#state.set({ ...this.#state.get(), site: { ...values } });
	}

	/** Follow the values that another tab stores, so that this one never writes an old copy. The app calls it. */
	start(): void {
		window.addEventListener('storage', this.#onStorage);
	}

	stop(): void {
		window.removeEventListener('storage', this.#onStorage);
	}

	/** The value now. Throws when no `setting` extension has this key. */
	get(key: string): GwSettingValue {
		const { meta } = this.#manifest(key);
		const { site, user } = this.#state.get();
		if (meta.scope === 'user' && this.#usable(meta, user[key])) return user[key];
		if (this.#usable(meta, site[key])) return site[key];
		return meta.default;
	}

	/** Follow a value. It notifies only when the value changes. */
	observe(key: string): Observable<GwSettingValue> {
		return select(this.#state, () => this.get(key));
	}

	/** Set the value of the user. Throws for an unknown key, a `site` setting, or a value that does not fit. */
	set(key: string, value: GwSettingValue): void {
		const { meta } = this.#manifest(key);
		if (meta.scope !== 'user') throw new Error(`The setting "${key}" can only be set in the site configuration.`);
		if (!this.#valid(meta, value)) throw new Error(`"${String(value)}" is not a valid value for the setting "${key}".`);
		this.#store({ ...this.#state.get().user, [key]: value });
	}

	#manifest(key: string): GwSettingManifest {
		const manifest = this.#registry
			.byType('setting')
			.get()
			.find((candidate) => candidate.meta.key === key);
		if (!manifest) throw new Error(`There is no setting "${key}".`);
		return manifest;
	}

	/** Does `value` have the type and the options of the setting? */
	#valid(meta: GwSettingManifest['meta'], value: unknown): value is GwSettingValue {
		return typeof value === meta.valueType && (!meta.options || meta.options.includes(value as GwSettingValue));
	}

	/** Is there a value, and does it fit? A value that does not fit is warned about, once per setting. */
	#usable(meta: GwSettingManifest['meta'], value: unknown): value is GwSettingValue {
		if (value === undefined) return false;
		if (this.#valid(meta, value)) return true;
		if (!this.#warned.has(meta.key)) {
			this.#warned.add(meta.key);
			console.warn(`Ignoring the value of the setting "${meta.key}": it is not a ${meta.valueType} that fits.`);
		}
		return false;
	}

	// Another tab wrote to the storage. A cleared storage has no key.
	readonly #onStorage = ({ key }: StorageEvent): void => {
		if (key === null || key === SETTINGS_STORAGE_KEY)
			this.#state.set({ ...this.#state.get(), user: this.#readStored() });
	};

	#store(values: Values): void {
		this.#state.set({ ...this.#state.get(), user: values });
		try {
			this.#storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(values));
		} catch (error) {
			console.warn('Could not save the settings. They apply until the page closes.', error);
		}
	}

	#readStored(): Values {
		try {
			const parsed: unknown = JSON.parse(this.#storage.getItem(SETTINGS_STORAGE_KEY) ?? '{}');
			if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) return parsed as Values;
		} catch {
			// Handled below, like a stored value of the wrong shape.
		}
		console.warn('Ignoring the stored settings: they are damaged.');
		return {};
	}
}

export const GW_SETTINGS_CONTEXT = createGwContext<GwSettingsManager>('Gw.Context.Settings');
