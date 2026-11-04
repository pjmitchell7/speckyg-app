import * as T from 'three';
import { isolatedToOriginal } from "../palmGeometry/sourceTools.js";
const smooth = (x) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export function makeGoldFrontAppearanceSampler(bounds, input) {
    const H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y;
    const native = (q) => isolatedToOriginal((q.y - bounds.min.y) / B * 984, 1573 - (q.z - bounds.min.z) / H * 1561);
    const project = (q) => { const n = native(q); return { x: n[0], y: n[1], depth: q.x }; };
    const triangles = [], edges = new Map();
    const key = (v) => v.toArray().map(x => x.toFixed(8)).join(',');
    let degenerateProjected = 0;
    for (const source of input.triangles) {
        if (!source.positions.every(v => v.toArray().every(Number.isFinite)))
            throw Error('Nonfinite Gold source interface');
        const pp = source.positions.map(project), [a, b, c] = pp, det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        if (Math.abs(det) < 1e-12) {
            degenerateProjected++;
            continue;
        }
        triangles.push({ p: pp, sourceFace: source.sourceFace, det });
        for (let j = 0; j < 3; j++) {
            const ka = key(source.positions[j]), kb = key(source.positions[(j + 1) % 3]), k = ka < kb ? ka + '|' + kb : kb + '|' + ka, e = edges.get(k);
            if (e)
                e.n++;
            else
                edges.set(k, { a: pp[j], b: pp[(j + 1) % 3], n: 1 });
        }
    }
    if (!triangles.length)
        throw Error('No nondegenerate source Gold interface');
    const boundary = [...edges.values()].filter(e => e.n === 1), cell = 8, falloff = 10, buckets = new Map();
    for (let id = 0; id < triangles.length; id++) {
        const t = triangles[id], xs = t.p.map(p => p.x), ys = t.p.map(p => p.y);
        for (let x = Math.floor((Math.min(...xs) - falloff) / cell); x <= Math.floor((Math.max(...xs) + falloff) / cell); x++)
            for (let y = Math.floor((Math.min(...ys) - falloff) / cell); y <= Math.floor((Math.max(...ys) + falloff) / cell); y++) {
                const key = x + ',' + y, list = buckets.get(key) ?? [];
                list.push(id);
                buckets.set(key, list);
            }
    }
    function edgePoint(x, y, a, b) { const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy, t = len ? T.MathUtils.clamp(((x - a.x) * dx + (y - a.y) * dy) / len, 0, 1) : 0, nx = a.x + dx * t, ny = a.y + dy * t; return { d2: (nx - x) ** 2 + (ny - y) ** 2, depth: T.MathUtils.lerp(a.depth, b.depth, t) }; }
    function sample(x, y) {
        const candidates = buckets.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) ?? [];
        let bestDistance2 = Infinity, depth = -Infinity, sourceFace = -1, inside = false, insideMin = Infinity, insideMax = -Infinity;
        for (const id of candidates) {
            const t = triangles[id], [a, b, c] = t.p, u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / t.det, v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / t.det;
            if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) {
                const z = a.depth * (1 - u - v) + b.depth * u + c.depth * v;
                insideMin = Math.min(insideMin, z);
                insideMax = Math.max(insideMax, z);
                if (!inside || z > depth) {
                    depth = z;
                    sourceFace = t.sourceFace;
                }
                inside = true;
                bestDistance2 = 0;
            }
            else if (!inside)
                for (let j = 0; j < 3; j++) {
                    const q = edgePoint(x, y, t.p[j], t.p[(j + 1) % 3]);
                    if (q.d2 < bestDistance2 - 1e-10 || (Math.abs(q.d2 - bestDistance2) < 1e-10 && q.depth > depth)) {
                        bestDistance2 = q.d2;
                        depth = q.depth;
                        sourceFace = t.sourceFace;
                    }
                }
        }
        if (!Number.isFinite(depth) || bestDistance2 >= falloff * falloff)
            return null;
        let boundaryDistance = Infinity;
        if (inside)
            for (const e of boundary)
                boundaryDistance = Math.min(boundaryDistance, Math.sqrt(edgePoint(x, y, e.a, e.b).d2));
        return { depth, sourceFace, inside, distance: Math.sqrt(bestDistance2), boundaryDistance, influence: inside ? 1 : 1 - smooth(Math.sqrt(bestDistance2) / falloff), layerSpread: inside ? insideMax - insideMin : 0 };
    }
    return { sample, receipt: { sourceTriangles: input.triangles.length, projectable: triangles.length, degenerateProjected, boundaryEdges: boundary.length, boundaryNonmanifold: [...edges.values()].filter(e => e.n > 2).length, falloffNative: falloff } };
}
