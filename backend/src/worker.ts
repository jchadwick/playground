import { DurableObject } from 'cloudflare:workers';

interface Env {
	ROOMS: DurableObjectNamespace<Room>;
	CREATE_LIMIT: RateLimit;
	REQUEST_LIMIT: RateLimit;
}

interface Snapshot {
	value: unknown;
	revision: number;
}

interface Document {
	snapshot: Snapshot;
	expiresAt: number;
}

const maxBytes = 64 * 1024;
const lifetime = 30 * 24 * 60 * 60 * 1000;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const roomPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

const json = function(value: unknown, status = 200): Response {
	return Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
};

const error = function(message: string, status: number): Response {
	return json({ error: message }, status);
};

const supportedJson = function(value: unknown, depth = 0): boolean {
	if (depth > 64) return false;
	if (typeof value === 'number') return Number.isFinite(value);
	if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
	return typeof value === 'object' && Object.values(value).every((item: unknown) => supportedJson(item, depth + 1));
};

const body = async function(request: Request): Promise<Record<string, unknown> | Response> {
	if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
		return error('Expected application/json.', 415);
	}
	if (Number(request.headers.get('content-length')) > maxBytes) {
		return error('Request exceeds 64 KiB.', 413);
	}
	if (!request.body) return error('Expected a JSON object with a value.', 400);

	const reader = request.body.getReader();
	const decoder = new TextDecoder('utf-8', { fatal: true });
	let bytes = 0;
	let text = '';
	try {
		for (;;) {
			const chunk = await reader.read();
			if (chunk.done) break;
			bytes += chunk.value.byteLength;
			if (bytes > maxBytes) {
				await reader.cancel();
				return error('Request exceeds 64 KiB.', 413);
			}
			text += decoder.decode(chunk.value, { stream: true });
		}
		const value: unknown = JSON.parse(text + decoder.decode());
		if (typeof value === 'object' && value !== null && !Array.isArray(value) && 'value' in value) {
			return supportedJson(value.value) ? value : error('Value exceeds 64 levels of nesting or contains a non-finite number.', 400);
		}
	} catch {
		return error('Invalid JSON.', 400);
	} finally {
		reader.releaseLock();
	}
	return error('Expected a JSON object with a value.', 400);
};

export class Room extends DurableObject<Env> {
	override async fetch(request: Request): Promise<Response> {
		if (request.method === 'GET') {
			const current = await this.ctx.storage.get<Document>('document');
			return current && current.expiresAt > Date.now() ? json(current.snapshot) : error('Room not found.', 404);
		}

		const input = await body(request);
		if (input instanceof Response) return input;

		if (request.method === 'POST') {
			const expiresAt = Date.now() + lifetime;
			const snapshot = { value: input['value'], revision: 1 };
			await this.ctx.storage.transaction(async function(txn) {
				await txn.setAlarm(expiresAt);
				await txn.put('document', { snapshot, expiresAt });
			});
			return json(snapshot, 201);
		}

		const revision = input['revision'];
		if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1) {
			return error('Expected a positive integer revision.', 400);
		}
		return this.ctx.storage.transaction(async function(txn) {
			const current = await txn.get<Document>('document');
			if (!current || current.expiresAt <= Date.now()) return error('Room not found.', 404);
			if (revision !== current.snapshot.revision) return error('Room has changed. Reload before saving.', 409);
			const snapshot = { value: input['value'], revision: revision + 1 };
			await txn.put('document', { snapshot, expiresAt: current.expiresAt });
			return json(snapshot);
		});
	}

	override async alarm(): Promise<void> {
		await this.ctx.storage.deleteAll();
	}
}

const allowsOrigin = function(origin: string): boolean {
	return origin === 'https://playground.jesschadwick.com'
		|| /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
};

const route = async function(request: Request, env: Env): Promise<Response> {
	const path = new URL(request.url).pathname;
	if (path === '/health' && request.method === 'GET') return json({ ok: true });

	const match = /^\/v1\/apps\/([^/]+)\/(rooms?)$/.exec(path);
	const slug = match?.[1];
	if (!slug || slug.length > 64 || !slugPattern.test(slug)) return error('Not found.', 404);
	const creating = match?.[2] === 'rooms';
	if (creating ? request.method !== 'POST' : request.method !== 'GET' && request.method !== 'PUT') {
		return error('Method not allowed.', 405);
	}

	const limit = creating ? env.CREATE_LIMIT : env.REQUEST_LIMIT;
	const ip = request.headers.get('CF-Connecting-IP') ?? 'local';
	if (!(await limit.limit({ key: ip })).success) return error('Too many requests. Try again shortly.', 429);

	const room = creating ? crypto.randomUUID() : request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
	if (!room || !roomPattern.test(room)) return error('Room not found.', 404);
	const response = await env.ROOMS.getByName(slug + ':' + room).fetch(request);
	if (!creating || !response.ok) return response;

	const snapshot: unknown = await response.json();
	return json({ room, snapshot }, 201);
};

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const origin = request.headers.get('origin');
		if (origin !== null && !allowsOrigin(origin)) return error('Origin is not allowed.', 403);

		const result = request.method === 'OPTIONS'
			? new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
			: await route(request, env).catch(() => error('Storage is temporarily unavailable.', 503));
		const response = new Response(result.body, result);
		if (origin !== null) {
			response.headers.set('Access-Control-Allow-Origin', origin);
			response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
			response.headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
			response.headers.set('Vary', 'Origin');
		}
		return response;
	},
} satisfies ExportedHandler<Env>;
