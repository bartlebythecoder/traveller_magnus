// Anonymous usage counter for the live app (see faq.md question 22).
//
// One endpoint: POST /hit?e=<name>. It adds 1 to the row for (today's UTC date, name) and
// stores nothing else: no IP address, no User-Agent, no hash, no referrer. Names not on the
// list below are ignored, so junk cannot create rows.
//
// KEEP IN SYNC: every generate item in hex_map.html's context menu (ids ctx-gen-*, ctx-full-*,
// ctx-expand-*) sends its id without the "ctx-" prefix. A new generate item must be added here,
// or its counts are silently dropped.

const ALLOWED_ORIGINS = new Set([
    'https://bartlebythecoder.github.io',
]);

const EVENTS = new Set([
    'load',
    // Mainworld
    'gen-ct', 'gen-mgt2e', 'gen-t5',
    // Expand physical
    'expand-physical-ct', 'expand-physical-mgt2e', 'expand-physical-t5', 'expand-rtt-bio',
    // Expand socioeconomics
    'expand-socio-mgt2e', 'expand-socio-mgt2e-dev', 'expand-socio-t5',
    // System, top-down
    'gen-sys-ct', 'gen-sys-mgt2e', 'gen-sys-t5',
    // System, bottom-up
    'gen-sys-ct-bu', 'gen-sys-mgt2e-bu', 'gen-sys-rtt-bu', 'gen-sys-aow-bu',
    // Full system, top-down
    'full-ct', 'full-mgt2e', 'full-t5',
    // Full system, bottom-up
    'full-ct-bu', 'full-mgt2e-bu', 'full-rtt-bu', 'full-aow-bu',
]);

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        const origin = request.headers.get('Origin') || '';
        const cors = ALLOWED_ORIGINS.has(origin)
            ? { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin' }
            : { 'Vary': 'Origin' };

        if (url.pathname !== '/hit') return new Response('Not found', { status: 404 });

        if (request.method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400' },
            });
        }
        if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

        // Only count requests made by the live app's pages.
        if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403, headers: cors });

        const name = url.searchParams.get('e');
        if (!EVENTS.has(name)) return new Response(null, { status: 204, headers: cors });

        const day = new Date().toISOString().slice(0, 10);   // UTC, YYYY-MM-DD
        await env.DB.prepare(
            'INSERT INTO hits (day, event, n) VALUES (?1, ?2, 1) ' +
            'ON CONFLICT (day, event) DO UPDATE SET n = n + 1'
        ).bind(day, name).run();

        return new Response(null, { status: 204, headers: cors });
    },
};
