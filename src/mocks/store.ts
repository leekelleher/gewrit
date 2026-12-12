export interface MockDocument {
	id: string;
	text: string;
	/** Bumped on every save. The ETag is derived from it. */
	version: number;
}

export interface MockCollection {
	id: string;
	label: string;
	documents: Map<string, MockDocument>;
}

export interface Seed {
	collections: { id: string; label: string; documents: { id: string; text: string }[] }[];
}

/** An in-memory stand-in for a storage server. */
export class MockStore {
	readonly #collections = new Map<string, MockCollection>();

	constructor(seed: Seed) {
		for (const c of seed.collections) {
			this.#collections.set(c.id, {
				id: c.id,
				label: c.label,
				documents: new Map(c.documents.map((d) => [d.id, { id: d.id, text: d.text, version: 1 }])),
			});
		}
	}

	collections(): MockCollection[] {
		return [...this.#collections.values()];
	}

	collection(id: string): MockCollection | undefined {
		return this.#collections.get(id);
	}
}

export const etag = (doc: MockDocument): string => `"${doc.version}"`;
