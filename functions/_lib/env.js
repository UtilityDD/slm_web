/** First non-empty env var. Empty strings are treated as unset, matching `process.env.A || process.env.B`. */
export function readEnv(env, ...names) {
    for (const name of names) {
        const value = env?.[name];
        if (typeof value !== 'string') continue;
        const trimmed = value.trim();
        if (trimmed) return trimmed;
    }
    return '';
}
