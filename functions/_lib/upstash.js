import { readEnv } from './env.js';

/**
 * Minimal Upstash Redis REST client.
 * Same command shape as @upstash/redis (POST a JSON command array) without the Node SDK.
 * Responses are plain JSON, not the SDK's base64 encoding.
 */

export function upstashCredentials(env) {
    const url = readEnv(env, 'UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL');
    const token = readEnv(env, 'UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN');
    if (!url || !token) return null;
    return { url: url.replace(/\/$/, ''), token };
}

export function visitBaseline(env) {
    return Number(readEnv(env, 'LANDING_VISIT_BASELINE') || 12840);
}

function parseRecursive(obj) {
    if (Array.isArray(obj)) {
        return obj.map((item) => {
            try {
                return parseRecursive(item);
            } catch {
                return item;
            }
        });
    }
    const parsed = JSON.parse(obj);
    if (typeof parsed === 'number' && parsed.toString() !== obj) {
        return obj;
    }
    return parsed;
}

/** Matches @upstash/redis automatic deserialization for GET/INCR/EXISTS results. */
export function parseRedisResult(result) {
    try {
        return parseRecursive(result);
    } catch {
        return result;
    }
}

export async function upstashCommand(creds, command) {
    const body = command.map((part) => {
        switch (typeof part) {
            case 'string':
            case 'number':
            case 'boolean':
                return part;
            default:
                return JSON.stringify(part);
        }
    });

    const res = await fetch(creds.url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${creds.token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        cache: 'no-store',
    });

    const rawBody = await res.text();
    let payload;
    try {
        payload = JSON.parse(rawBody);
    } catch {
        throw new Error(`Upstash response was not JSON (${res.status})`);
    }
    if (!res.ok || payload?.error) {
        throw new Error(payload?.error || `Upstash HTTP ${res.status}`);
    }
    if (!payload || payload.result === undefined) {
        throw new Error('Upstash response missing result');
    }
    return parseRedisResult(payload.result);
}
