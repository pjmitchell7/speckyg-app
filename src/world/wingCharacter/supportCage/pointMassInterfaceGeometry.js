import * as T from 'three';
import { isolatedToOriginal } from "../palmGeometry/sourceTools.js";
import { buildPointMassGeometry } from "./pointMassGeometry.js";
const smooth = (x) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export function buildInterfacePointMassGeometry(bounds, input) {
    if (!input.triangles.length)
        throw Error('Actual source-Point retained Gold-front triangles required');
    const m = buildPointMassGeometry(bounds), g = m.geometry, p = g.getAttribute('position'), H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y;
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
    const before = Float32Array.from(p.array), changed = [], interfaceVertices = [], commonPalmVertices = [], initialWeights = Float32Array.from(m.regionWeights);
    let maxRecess = 0, maxProjectedLayerSpread = 0;
    for (let i = 0; i < p.count; i++) {
        const q = new T.Vector3().fromBufferAttribute(p, i), n = native(q), s = sample(n[0], n[1]);
        if (!s)
            continue;
        maxProjectedLayerSpread = Math.max(maxProjectedLayerSpread, s.layerSpread);
        const clearance = H * .0008 * (s.inside ? smooth(s.boundaryDistance / 2.5) : 0), limit = s.depth - clearance, excess = Math.max(0, q.x - limit), recess = excess * s.influence;
        if (recess > 0) {
            p.setX(i, q.x - recess);
            maxRecess = Math.max(maxRecess, recess);
            changed.push({ id: i, native: n, sourceFace: s.sourceFace, inside: s.inside, sourceGoldDepth: s.depth, beforeX: q.x, afterX: q.x - recess, clearance, influence: s.influence });
        }
        const palmInfluence = s.inside ? 1 : 1 - smooth(s.distance / falloff);
        for (let k = 0; k < 4; k++)
            m.regionWeights[i * 4 + k] = initialWeights[i * 4 + k] * (1 - palmInfluence);
        m.regionWeights[i * 4 + 3] += palmInfluence;
        m.vertexOwnership[i] = Array.from(m.regionWeights.slice(i * 4, i * 4 + 4)).reduce((sum, w, k) => sum + w * k / 3, 0);
        interfaceVertices.push(i);
        if (s.inside)
            commonPalmVertices.push(i);
    }
    p.needsUpdate = true;
    g.getAttribute('massOwnership').needsUpdate = true;
    g.getAttribute('massRegionWeights').needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const sides = 48, rings = 88;
    let minimumInteriorThickness = Infinity, thicknessConflicts = 0, nonfinite = 0, maxWeightSumError = 0;
    for (let r = 0; r <= rings; r++)
        for (let s = 0; s < sides; s++)
            if (Math.cos(s / sides * Math.PI * 2) > .35) {
                const back = (sides / 2 - s + sides) % sides, a = r * sides + s, b = r * sides + back, thickness = p.getX(a) - p.getX(b);
                minimumInteriorThickness = Math.min(minimumInteriorThickness, thickness);
                if (thickness <= 0)
                    thicknessConflicts++;
            }
    for (let i = 0; i < p.count; i++) {
        if (!new T.Vector3().fromBufferAttribute(p, i).toArray().every(Number.isFinite))
            nonfinite++;
        maxWeightSumError = Math.max(maxWeightSumError, Math.abs(Array.from(m.regionWeights.slice(i * 4, i * 4 + 4)).reduce((a, b) => a + b, 0) - 1));
    }
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", sourceGoldFrontTriangles: input.triangles.length, projectableTriangles: triangles.length, degenerateProjected, boundaryEdges: boundary.length, boundaryNonmanifold: [...edges.values()].filter(e => e.n > 2).length, sourcePalmFrame: input.palmFrame.toArray(), clearanceRoot: H * .0008, boundaryClearanceRule: 'Smooth to zero within2.5native pixels of retained front boundary, avoiding an arbitrary floating rim.', outerFalloffNative: falloff, changedVertices: changed.length, maxRecess, interfaceVertices: interfaceVertices.length, commonPalmVertices: commonPalmVertices.length, maxProjectedLayerSpread, minimumInteriorThickness, thicknessConflicts, nonfinite, maxWeightSumError, changes: changed, commonPalmVertexIds: commonPalmVertices,
        limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    m.receipt = { ...m.receipt, surfaceInterface: receipt };
    g.userData.sharedWingMassConstruction = m.receipt;
    g.userData.sharedWingMassInterface = receipt;
    g.userData.interfaceSourcePositions = before;
    if (nonfinite || thicknessConflicts || maxWeightSumError > 1e-6)
        throw Error('Shared Gold interface failed bounded finite/thickness/weight gate');
    return m;
}
