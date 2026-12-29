/**
 * js/star_path.js
 *
 * Shortest path between two points that stays out of a set of discs (the
 * "keep out" circles round stars). Pure geometry, any length unit; knows
 * nothing about systems or the screen. Used by the orrery's Distances window.
 *
 * The answer is exact, including when circles overlap (close binaries): the
 * shortest path is made only of straight tangent lines and arcs along the
 * circles, so those are the edges of a small graph, searched for its shortest
 * route. The extra length starts at zero when the straight line just grazes a
 * circle, so a live readout never jumps.
 */
const StarPath = (() => {

    // Distance from point c to the segment p-q.
    function _segDist(p, q, c) {
        const dx = q.x - p.x, dy = q.y - p.y;
        const len2 = dx * dx + dy * dy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / len2)) : 0;
        return Math.hypot(p.x + t * dx - c.x, p.y + t * dy - c.y);
    }

    /**
     * @param {{x,y}} a
     * @param {{x,y}} b
     * @param {Array<{x,y,r}>} circles - a circle with an end point inside it
     *        shrinks to that point's distance, so there is always a way out.
     * @returns {{dist, straight, via: number[]}} `via`: indexes of the circles
     *        the path follows; `dist` is null if the circles wall one end in.
     */
    function shortest(a, b, circles) {
        const straight = Math.hypot(b.x - a.x, b.y - a.y);
        let discs = (circles || []).map((c, idx) => ({
            idx, x: c.x, y: c.y,
            r: Math.min(c.r, Math.hypot(a.x - c.x, a.y - c.y), Math.hypot(b.x - c.x, b.y - c.y))
        })).filter(d => d.r > 0);

        let scale = straight;
        discs.forEach(d => { scale = Math.max(scale, Math.hypot(d.x - a.x, d.y - a.y) + d.r); });
        const eps = scale * 1e-9;
        const clear = (p, q) => discs.every(d => _segDist(p, q, d) >= d.r - eps);

        if (clear(a, b)) return { dist: straight, straight, via: [] };

        // A circle wholly inside another adds nothing.
        discs = discs.filter((d, i) => !discs.some((o, j) => j !== i &&
            Math.hypot(d.x - o.x, d.y - o.y) + d.r <= o.r + eps && (d.r < o.r - eps || j < i)));

        const nodes = [{ x: a.x, y: a.y, edges: [] }, { x: b.x, y: b.y, edges: [] }];
        const onDisc = discs.map(() => []);
        const addNode = (di, ang) => {
            const d = discs[di];
            const n = { x: d.x + d.r * Math.cos(ang), y: d.y + d.r * Math.sin(ang), edges: [] };
            n.ang = ((ang % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
            nodes.push(n);
            onDisc[di].push(nodes.length - 1);
            return nodes.length - 1;
        };
        const link = (i, j, len, disc) => {
            nodes[i].edges.push({ to: j, len, disc });
            nodes[j].edges.push({ to: i, len, disc });
        };
        const line = (i, j) => {
            if (clear(nodes[i], nodes[j]))
                link(i, j, Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y), null);
        };

        discs.forEach((d, i) => {
            // Tangents from each end point
            [0, 1].forEach(end => {
                const p = nodes[end];
                const base = Math.atan2(p.y - d.y, p.x - d.x);
                const off = Math.acos(Math.min(1, d.r / Math.hypot(p.x - d.x, p.y - d.y)));
                line(end, addNode(i, base + off));
                line(end, addNode(i, base - off));
            });
            for (let j = i + 1; j < discs.length; j++) {
                const o = discs[j];
                const gap = Math.hypot(o.x - d.x, o.y - d.y);
                const phi = Math.atan2(o.y - d.y, o.x - d.x);
                [1, -1].forEach(s => {
                    // Outer tangent lines
                    const ext = s * Math.acos(Math.max(-1, Math.min(1, (d.r - o.r) / gap)));
                    line(addNode(i, phi + ext), addNode(j, phi + ext));
                    if (gap >= d.r + o.r) {          // crossing tangent lines
                        const inn = s * Math.acos((d.r + o.r) / gap);
                        line(addNode(i, phi + inn), addNode(j, phi + inn + Math.PI));
                    } else {                         // where the circles cross
                        const at = s * Math.acos(Math.max(-1, Math.min(1,
                            (gap * gap + d.r * d.r - o.r * o.r) / (2 * gap * d.r))));
                        const n1 = addNode(i, phi + at);
                        const n2 = addNode(j, Math.atan2(nodes[n1].y - o.y, nodes[n1].x - o.x));
                        link(n1, n2, 0, null);
                    }
                });
            }
        });

        // Arcs between neighbouring points on a circle, where no other circle covers them
        discs.forEach((d, i) => {
            const ring = onDisc[i].sort((m, n) => nodes[m].ang - nodes[n].ang);
            ring.forEach((m, k) => {
                const n = ring[(k + 1) % ring.length];
                const sweep = k + 1 < ring.length ? nodes[n].ang - nodes[m].ang
                                                  : nodes[n].ang - nodes[m].ang + 2 * Math.PI;
                const mid = nodes[m].ang + sweep / 2;
                const mx = d.x + d.r * Math.cos(mid), my = d.y + d.r * Math.sin(mid);
                if (discs.every((o, j) => j === i || Math.hypot(mx - o.x, my - o.y) >= o.r - eps))
                    link(m, n, d.r * sweep, i);
            });
        });

        // Dijkstra from a (node 0) to b (node 1)
        nodes.forEach(n => { n.best = Infinity; });
        nodes[0].best = 0;
        for (;;) {
            let cur = null;
            for (const n of nodes) if (!n.done && n.best < Infinity && (!cur || n.best < cur.best)) cur = n;
            if (!cur || cur === nodes[1]) break;
            cur.done = true;
            for (const e of cur.edges) {
                const t = nodes[e.to];
                if (cur.best + e.len < t.best) { t.best = cur.best + e.len; t.prev = cur; t.prevEdge = e; }
            }
        }
        if (nodes[1].best === Infinity) return { dist: null, straight, via: [] };

        const via = [];
        for (let n = nodes[1]; n.prev; n = n.prev) {
            const e = n.prevEdge;
            if (e.disc != null && e.len > eps && !via.includes(discs[e.disc].idx)) via.unshift(discs[e.disc].idx);
        }
        return { dist: Math.max(straight, nodes[1].best), straight, via };
    }

    /**
     * The same between two points in space, round spheres (`z` defaults to 0).
     * Every path tried lies in a flat plane through both points, where each sphere
     * is a circle, so it is always clear. With one sphere in the way the plane
     * through its centre gives the true shortest. When several get in the way the
     * planes are searched, which can come out slightly long, never short.
     */
    function shortest3(a, b, spheres) {
        const V = p => [p.x, p.y, p.z || 0];
        const sub = (p, q) => p.map((v, i) => v - q[i]);
        const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
        const A = V(a), B = V(b), AB = sub(B, A), len = Math.hypot(...AB);
        if (!(len > 0)) return { dist: 0, straight: 0, via: [] };
        const e1 = AB.map(v => v / len);

        // Two directions at right angles to the line and to each other
        const least = e1.map(Math.abs).indexOf(Math.min(...e1.map(Math.abs)));
        const axis = [0, 1, 2].map(i => (i === least ? 1 : 0) - e1[least] * e1[i]);
        const e2 = axis.map(v => v / Math.hypot(...axis));
        const e3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];

        const balls = (spheres || []).map(c => {
            const C = V(c), rel = sub(C, A);
            return { along: dot(rel, e1), u: dot(rel, e2), v: dot(rel, e3),
                     r: Math.min(c.r, Math.hypot(...rel), Math.hypot(...sub(C, B))) };
        });
        const inWay = balls.filter(s => {
            const t = Math.max(0, Math.min(len, s.along));
            return Math.hypot(s.along - t, s.u, s.v) < s.r * (1 - 1e-9);
        });
        if (!inWay.length) return { dist: len, straight: len, via: [] };

        const solve = turn => {
            const c = Math.cos(turn), s = Math.sin(turn);
            return shortest({ x: 0, y: 0 }, { x: len, y: 0 }, balls.map(k => {
                const off = k.v * c - k.u * s;
                return { x: k.along, y: k.u * c + k.v * s, r: Math.sqrt(Math.max(0, k.r * k.r - off * off)) };
            }));
        };
        let best = { dist: null, straight: len, via: [] }, bestTurn = 0;
        const attempt = turn => {
            const p = solve(turn);
            if (p.dist != null && (best.dist == null || p.dist < best.dist)) { best = p; bestTurn = turn; }
        };
        inWay.forEach(s => attempt(Math.atan2(s.v, s.u)));
        if (inWay.length === 1 && best.via.length === 1) return best;   // touches nothing else: the true shortest

        const N = 24;
        for (let i = 0; i < N; i++) attempt(Math.PI * i / N);
        for (let step = Math.PI / N / 2; step > 1e-4; step /= 2) {
            const t = bestTurn;
            attempt(t - step);
            attempt(t + step);
        }
        return best;
    }

    return { shortest, shortest3 };
})();

if (typeof window !== 'undefined') window.StarPath = StarPath;
if (typeof module !== 'undefined') module.exports = StarPath;
