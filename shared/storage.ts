const productionUrl = 'https://playground-storage.jesschadwick.com';
const localUrl = 'http://127.0.0.1:8787';
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const roomPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface SharedSnapshot<T> {
	readonly value: T;
	readonly revision: number;
}

export interface SharedRoom<T> {
	readonly room: string;
	readonly snapshot: SharedSnapshot<T>;
}

export class SharedStorageError extends Error {
	constructor(public readonly status: number) {
		super(`Shared storage request failed (${status}).`);
		this.name = 'SharedStorageError';
	}
}

const isLocal = function(hostname: string | undefined): boolean {
	return hostname === 'localhost' || hostname === '127.0.0.1';
};

const isRoom = function(value: unknown): value is string {
	return typeof value === 'string' && roomPattern.test(value);
};

const roomId = function(room: string): string {
	if (!isRoom(room)) throw new Error('Invalid shared room key.');
	return room.toLowerCase();
};

const isRevision = function(value: unknown): value is number {
	return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
};

const hasValue = function(data: unknown): data is { value: unknown } {
	return typeof data === 'object' && data !== null && 'value' in data;
};

export const readRoomLink = function(url: URL | string = location.href): string | undefined {
	const room = new URLSearchParams(new URL(url).hash.slice(1)).get('room');
	return isRoom(room) ? roomId(room) : undefined;
};

export const createRoomLink = function(room: string, url: URL | string = location.href): URL {
	const link = new URL(url);
	link.searchParams.delete('room');
	link.hash = new URLSearchParams({ room: roomId(room) }).toString();
	return link;
};

/** Use plain JSON values. The guard checks the serialized value before each write. */
export const createSharedStorage = function<T>(
	slug: string,
	isValue: (value: unknown) => value is T,
	{ baseUrl }: { readonly baseUrl?: string } = {},
) {
	if (slug.length > 64 || !slugPattern.test(slug)) throw new Error('Invalid experiment slug.');
	const endpoint = new URL(baseUrl ?? (isLocal(globalThis.location?.hostname) ? localUrl : productionUrl));
	if ((endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && isLocal(endpoint.hostname))) || endpoint.username || endpoint.password) {
		throw new Error('Shared storage requires HTTPS or a local HTTP endpoint.');
	}
	const path = `/v1/apps/${slug}`;

	const encodeValue = function(value: T, revision?: number): string {
		if (!isValue(value)) throw new Error('Invalid shared storage value.');
		const body = JSON.stringify({ value, revision });
		const wire: unknown = JSON.parse(body);
		if (!hasValue(wire) || !isValue(wire.value)) throw new Error('Shared storage value does not match its guard after JSON encoding.');
		return body;
	};

	const decodeSnapshot = function(data: unknown): SharedSnapshot<T> {
		if (!hasValue(data) || !isValue(data.value) || !('revision' in data) || !isRevision(data.revision)) {
			throw new Error('Invalid shared storage snapshot.');
		}
		return { value: data.value, revision: data.revision };
	};

	const request = async function(route: 'room' | 'rooms', method: 'GET' | 'POST' | 'PUT', room: string | undefined, body: string | undefined, signal: AbortSignal | undefined): Promise<unknown> {
		const headers = new Headers({ Accept: 'application/json' });
		if (room !== undefined) headers.set('Authorization', `Bearer ${roomId(room)}`);
		if (body !== undefined) headers.set('Content-Type', 'application/json');
		const response = await fetch(new URL(`${path}/${route}`, endpoint), {
			method,
			headers,
			...(body === undefined ? {} : { body }),
			...(signal === undefined ? {} : { signal }),
			cache: 'no-store',
			credentials: 'omit',
			redirect: 'error',
			referrerPolicy: 'no-referrer',
		});
		if (!response.ok) throw new SharedStorageError(response.status);
		return await response.json();
	};

	return {
		async create(value: T, signal?: AbortSignal): Promise<SharedRoom<T>> {
			const data = await request('rooms', 'POST', undefined, encodeValue(value), signal);
			if (typeof data !== 'object' || data === null || !('room' in data) || !isRoom(data.room) || !('snapshot' in data)) {
				throw new Error('Invalid shared storage room.');
			}
			return { room: roomId(data.room), snapshot: decodeSnapshot(data.snapshot) };
		},
		async read(room: string, signal?: AbortSignal): Promise<SharedSnapshot<T>> {
			return decodeSnapshot(await request('room', 'GET', room, undefined, signal));
		},
		async save(room: string, { value, revision }: SharedSnapshot<T>, signal?: AbortSignal): Promise<SharedSnapshot<T>> {
			if (!isRevision(revision)) throw new Error('Invalid shared storage snapshot.');
			return decodeSnapshot(await request('room', 'PUT', room, encodeValue(value, revision), signal));
		},
	};
};
