import { readEnv } from './env.js';

/**
 * Tiny PostgREST client covering the calls in api/landing-stats.js and api/landing-boards.js.
 * No @supabase/supabase-js, so the Pages Function stays on fetch only.
 */

export function supabaseCredentials(env) {
    const url = readEnv(env, 'VITE_SUPABASE_URL', 'SUPABASE_URL').replace(/\/$/, '');
    const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
        || readEnv(env, 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY');
    if (!url || !key) return null;
    return { url, key };
}

function authHeaders(key) {
    return {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
    };
}

function parseContentRangeCount(header) {
    if (!header) return null;
    const match = String(header).match(/\/(\d+)\s*$/);
    if (!match) return null;
    const count = Number(match[1]);
    return Number.isFinite(count) ? count : null;
}

async function executeQuery(baseUrl, headers, table, state) {
    const params = [`select=${encodeURIComponent(state.select)}`];
    for (const [column, value] of state.filters) {
        params.push(`${encodeURIComponent(column)}=eq.${encodeURIComponent(String(value))}`);
    }
    if (state.order) params.push(`order=${state.order}`);
    if (state.limit != null) params.push(`limit=${state.limit}`);

    const requestHeaders = { ...headers };
    if (state.count) requestHeaders.Prefer = `count=${state.count}`;

    const res = await fetch(`${baseUrl}/rest/v1/${encodeURIComponent(table)}?${params.join('&')}`, {
        method: state.head ? 'HEAD' : 'GET',
        headers: requestHeaders,
    });

    if (!res.ok) {
        const text = state.head ? '' : await res.text();
        return { data: null, error: new Error(text || res.statusText), count: null };
    }

    if (state.head) {
        const count = parseContentRangeCount(res.headers.get('content-range'));
        if (count == null) {
            return { data: null, error: new Error('missing content-range'), count: null };
        }
        return { data: null, error: null, count };
    }

    const data = await res.json();
    return { data, error: null, count: null };
}

export function createSupabaseRest(creds) {
    const headers = authHeaders(creds.key);
    return {
        async rpc(fn, args = {}) {
            const res = await fetch(`${creds.url}/rest/v1/rpc/${encodeURIComponent(fn)}`, {
                method: 'POST',
                headers,
                body: JSON.stringify(args ?? {}),
            });
            if (!res.ok) {
                const text = await res.text();
                return { data: null, error: new Error(text || res.statusText) };
            }
            const data = await res.json();
            return { data, error: null };
        },
        from(table) {
            const state = {
                select: '*',
                filters: [],
                order: null,
                limit: null,
                head: false,
                count: null,
            };
            const builder = {
                select(columns, opts = {}) {
                    state.select = columns;
                    if (opts.head) state.head = true;
                    if (opts.count) state.count = opts.count;
                    return builder;
                },
                eq(column, value) {
                    state.filters.push([column, value]);
                    return builder;
                },
                order(column, opts = {}) {
                    const direction = opts.ascending === false ? 'desc' : 'asc';
                    state.order = `${column}.${direction}`;
                    return builder;
                },
                limit(n) {
                    state.limit = n;
                    return builder;
                },
                then(onFulfilled, onRejected) {
                    return executeQuery(creds.url, headers, table, state).then(onFulfilled, onRejected);
                },
            };
            return builder;
        },
    };
}
