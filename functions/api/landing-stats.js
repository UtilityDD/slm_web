import { jsonResponse } from '../_lib/http.js';
import { createSupabaseRest, supabaseCredentials } from '../_lib/supabaseRest.js';

/**
 * Pages Function for /api/landing-stats.
 * Behaviour matches api/landing-stats.js (Vercel). This route uses Supabase, not Redis.
 */

export async function onRequest(context) {
    const { request, env } = context;

    if (request.method !== 'GET') {
        return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'GET' });
    }

    const cache = { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' };
    const creds = supabaseCredentials(env);
    if (!creds) {
        return jsonResponse({ count: null }, 200, cache);
    }

    const supabase = createSupabaseRest(creds);

    try {
        const { data: rpcCount, error: rpcError } = await supabase.rpc('get_registered_linemen_count');
        if (!rpcError && typeof rpcCount === 'number' && rpcCount >= 0) {
            return jsonResponse({ count: rpcCount }, 200, cache);
        }

        const { count, error } = await supabase
            .from('profiles')
            .select('id', { count: 'exact', head: true });

        if (error) throw error;
        return jsonResponse({ count: count ?? 0 }, 200, cache);
    } catch (err) {
        console.error('[landing-stats]', err);
        return jsonResponse({ count: null }, 200, cache);
    }
}
