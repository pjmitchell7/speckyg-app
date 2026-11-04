import * as T from 'three';
import { PALM_FINGERS, sourceHandAnchor, originalToIsolated, isolatedToOriginal, auNativePalmCenter } from "../palmGeometry/sourceTools.js";
export const REST_PLAN = { commonCupDegrees: 22, goldBranchDegrees: [25, 35, 40], longRayDegrees: [[-75, -90], [-72, -84]], hingeMaterial: .14, terminalMaterial: .28, goldRowWidthNative: 19, description: 'ONE authored gathered pose, shared curved three-knuckle gold web and two proximal spatial joints per ray; native terminals rigid. Geometry/weights positive is not embedding proof.' };
export function createGatheredPlan(bounds, r) {
    const anchor = sourceHandAnchor(bounds), native = (p) => { const q = p.clone().add(anchor); return isolatedToOriginal((q.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984, 1573 - (q.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561); }, point = (u, v, depth) => { const [a, b] = originalToIsolated(u, v); return new T.Vector3(depth, bounds.min.y + a / 984 * (bounds.max.y - bounds.min.y), bounds.min.z + (1573 - b) / 1561 * (bounds.max.z - bounds.min.z)).sub(anchor); }, gold = PALM_FINGERS.map((f, i) => { const k = point(f.rootNative[0], f.rootNative[1], auNativePalmCenter(f.rootNative[0], f.rootNative[1])), tip = point(f.tipNative[0], f.tipNative[1], auNativePalmCenter(f.rootNative[0], f.rootNative[1])), growth = tip.clone().sub(k).normalize(), axis = new T.Vector3(1, 0, 0).cross(growth).normalize(); return { ...f, knuckle: k, growth, axis, degrees: REST_PLAN.goldBranchDegrees[i] }; });
    const goldWeights = (p) => { const [u, v] = native(p), scores = gold.map(f => { const dx = f.tipNative[0] - f.rootNative[0], dy = f.tipNative[1] - f.rootNative[1], along = ((u - f.rootNative[0]) * dx + (v - f.rootNative[1]) * dy) / (dx * dx + dy * dy), perp = ((v - f.rootNative[1]) * dx - (u - f.rootNative[0]) * dy) / Math.hypot(dx, dy); return { score: Math.exp(-.5 * (perp / REST_PLAN.goldRowWidthNative) ** 2), activation: T.MathUtils.smoothstep(along, .05, .70) }; }), sum = scores.reduce((s, v) => s + v.score, 0), branch = scores.map(v => v.score / Math.max(sum, 1e-30) * v.activation), base = 1 - branch.reduce((s, v) => s + v, 0); const weights = [Math.max(0, base), ...branch.map(v => Math.max(0, v))], total = weights.reduce((s, v) => s + v, 0); return weights.map(v => v / total); };
    function section(part, level) { const g = part.routeMesh.geometry, p = g.getAttribute('position'), at = g.getAttribute('sourceAlong'), ix = g.index, segments = [], keys = new Set(); for (let i = 0; i < ix.count; i += 3) {
        const ids = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], hits = [];
        for (let j = 0; j < 3; j++) {
            const a = ids[j], b = ids[(j + 1) % 3], ta = at.getX(a) - level, tb = at.getX(b) - level, pa = new T.Vector3().fromBufferAttribute(p, a), pb = new T.Vector3().fromBufferAttribute(p, b);
            if (Math.abs(ta) < 1e-8)
                hits.push(pa);
            if (ta > 1e-8 && tb < -1e-8 || ta < -1e-8 && tb > 1e-8)
                hits.push(pa.lerp(pb, ta / (ta - tb)));
        }
        const unique = [...new Map(hits.map(p => [p.toArray().map(v => Math.round(v / 1e-8)).join(','), p])).values()];
        if (unique.length !== 2)
            continue;
        const k = unique.map(p => p.toArray().map(v => Math.round(v / 1e-8)).join(',')).sort().join('|');
        if (!keys.has(k)) {
            keys.add(k);
            segments.push([unique[0], unique[1]]);
        }
    } const c = new T.Vector3(); let length = 0; for (const [a, b] of segments) {
        const l = a.distanceTo(b);
        length += l;
        c.add(a.clone().add(b).multiplyScalar(.5 * l));
    } if (!length)
        throw Error('Missing actual material section'); return { center: c.divideScalar(length), perimeter: length, segments: segments.length }; }
    const rays = r.parts.map((part, i) => { const root = section(part, 0), hinge = section(part, REST_PLAN.hingeMaterial), end = section(part, REST_PLAN.terminalMaterial), axis = hinge.center.clone().sub(root.center).cross(new T.Vector3(1, 0, 0)).normalize(); return { name: part.name, root: root.center, hinge: hinge.center, end: end.center, sectionPerimeters: [root.perimeter, hinge.perimeter, end.perimeter], sectionSegments: [root.segments, hinge.segments, end.segments], axis, degrees: REST_PLAN.longRayDegrees[i] }; });
    return { native, point, gold, goldWeights, rays, scaffold: new T.QuadraticBezierCurve3(gold[2].knuckle, gold[1].knuckle, gold[0].knuckle), metadata: { ...REST_PLAN, palmNormal: [1, 0, 0], commonCupAxis: [0, 0, 1], commonCupPivot: [0, 0, 0], sourceRootAnchor: anchor.toArray(), gold: gold.map(f => ({ ...f, knuckle: f.knuckle.toArray(), growth: f.growth.toArray(), axis: f.axis.toArray() })), rays: rays.map(f => ({ ...f, root: f.root.toArray(), hinge: f.hinge.toArray(), end: f.end.toArray(), axis: f.axis.toArray() })), scaffold: 'Quadratic physical3D arc through original three gold root stations; shared web blends common metacarpal plus three bounded branch transforms with nonnegative normalized Gaussian material weights. All anatomy beyond source-visible surfaces is authored.' } };
}
