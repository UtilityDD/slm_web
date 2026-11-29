import { jsonResponse } from '../_lib/http.js';
import { upstashCommand, upstashCredentials, visitBaseline } from '../_lib/upstash.js';

/**
 * Pages Function for /api/landing-visits.
 * Behaviour matches api/landing-visits.js (Vercel). Keep the two in sync.
 */

const KEY = 'landing:visits';

const CORS = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Accept, Content-Type',
};

function readCount(stored, baseline) {
    const count = Number(stored);
    return Number.isFinite(count) && count >= 0 ? count : baseline;
}

export async function onRequest(context) {
    const { request, env } = context;
    const baseline = visitBaseline(env);

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS });
    }

    const creds = upstashCredentials(env);
    if (!creds) {
        return jsonResponse({ count: baseline, static: true }, 200, CORS);
    }

    try {
        if (request.method === 'GET') {
            const stored = await upstashCommand(creds, ['GET', KEY]);
            return jsonResponse({ count: readCount(stored, baseline) }, 200, CORS);
        }

        if (request.method === 'POST') {
            const exists = await upstashCommand(creds, ['EXISTS', KEY]);
            if (!exists) {
                await upstashCommand(creds, ['SET', KEY, baseline]);
            }
            const count = await upstashCommand(creds, ['INCR', KEY]);
            return jsonResponse({ count: Number(count) }, 200, CORS);
        }

        return jsonResponse({ error: 'Method not allowed' }, 405, { ...CORS, Allow: 'GET, POST' });
    } catch (err) {
        console.error('[landing-visits]', err);
        return jsonResponse({ count: baseline, static: true }, 200, CORS);
    }
}
