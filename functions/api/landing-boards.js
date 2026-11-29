import { fetchLandingBoardsSnapshot } from '../../src/utils/landingBoardsQuery.js';
import { jsonResponse } from '../_lib/http.js';
import { createSupabaseRest, supabaseCredentials } from '../_lib/supabaseRest.js';

/**
 * Pages Function for /api/landing-boards.
 * Behaviour matches api/landing-boards.js (Vercel). This route uses Supabase, not Redis.
 */

const EMPTY = { thisMonthTop: [], hallOfFameData: [] };

export async function onRequest(context) {
    const { request, env } = context;

    if (request.method !== 'GET') {
        return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'GET' });
    }

    const cache = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' };
    const creds = supabaseCredentials(env);
    if (!creds) {
        return jsonResponse(EMPTY, 200, cache);
    }

    const supabase = createSupabaseRest(creds);

    try {
        const snapshot = await fetchLandingBoardsSnapshot(supabase);
        return jsonResponse(snapshot, 200, cache);
    } catch (err) {
        console.error('[landing-boards]', err);
        return jsonResponse(EMPTY, 200, cache);
    }
}
