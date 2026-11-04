import * as T from 'three';
import { buildPointCageGeometry as baselineBuild } from "../sourceFit/pointSourceFitGeometry.js";
import { buildGoldMaterialOwnership } from "../materials/goldBackingMaterial.js";
import { originalToIsolated, isolatedToOriginal } from "../palmGeometry/sourceTools.js";
import { withinSourceGoldBulk, topGoldBulk, leftGoldBulk } from "./sourceGoldBoundary.js";
export function makeUpperGoldMoundGeometryBuilder(root) {
    return (bounds, input) => {
        if (!input?.sourceOccluders?.length)
            throw Error('Actual Point occluders required');
        root.updateWorldMatrix(true, true);
        const inverse = root.matrixWorld.clone().invert(), extra = [];
        root.traverse(o => { if (!(o instanceof T.Mesh) || o.name !== 'Fitted closed source-fabric torso lining')
            return; const ix = o.geometry.index; if (!ix)
            return; const frame = inverse.clone().multiply(o.matrixWorld); for (let k = 0; k < ix.count; k += 3)
            extra.push({ positions: [0, 1, 2].map(j => o.getVertexPosition(ix.getX(k + j), new T.Vector3()).applyMatrix4(frame)), role: 'existingBodyLining' }); });
        if (!extra.length)
            throw Error('Actual existing torso lining not found');
        return buildPointCageGeometry(bounds, { ...input, sourceOccluders: [...input.sourceOccluders, ...extra] }, input.sourceOccluders.length, extra.length);
    };
}
export function buildPointCageGeometry(bounds, input, baseOccluders = input.sourceOccluders?.length ?? 0, liningTriangles = 0) {
    if (!input.sourceOccluders?.length)
        throw Error('Actual Point occluders required');
    const m = baselineBuild(bounds, input), g = m.geometry, p = g.getAttribute('position'), uv = g.getAttribute('uv'), H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, oldCenters = m.sections.map(s => s.center.clone()), oldRotations = m.sections.map(s => s.rotation.clone()), oldLocals = Float32Array.from(m.vertexLocal);
    const physical = (x, y, depth) => { const [u, v] = originalToIsolated(x, y); return new T.Vector3(depth / 1.0095916092 * H, bounds.min.y + u / 984 * B, bounds.min.z + (1573 - v) / 1561 * H); };
    const native = (q) => isolatedToOriginal((q.y - bounds.min.y) / B * 984, 1573 - (q.z - bounds.min.z) / H * 1561);
    const projected = input.sourceOccluders.map(t => { const ps = t.positions.map(q => { const n = native(q); return { x: n[0], y: n[1], depth: q.x }; }), [a, b, c] = ps; return { ps, det: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) }; }).filter(t => Math.abs(t.det) > 1e-12), buckets = new Map(), cell = 8;
    for (let id = 0; id < projected.length; id++) {
        const ps = projected[id].ps;
        for (let x = Math.floor(Math.min(...ps.map(p => p.x)) / cell); x <= Math.floor(Math.max(...ps.map(p => p.x)) / cell); x++)
            for (let y = Math.floor(Math.min(...ps.map(p => p.y)) / cell); y <= Math.floor(Math.max(...ps.map(p => p.y)) / cell); y++) {
                const key = x + ',' + y, a = buckets.get(key) ?? [];
                a.push(id);
                buckets.set(key, a);
            }
    }
    const occluderDepth = (x, y) => { let depth = -Infinity; for (const id of buckets.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) ?? []) {
        const t = projected[id], [a, b, c] = t.ps, u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / t.det, v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / t.det;
        if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8)
            depth = Math.max(depth, a.depth * (1 - u - v) + b.depth * u + c.depth * v);
    } return depth; };
    const allowed = (q, strict = false) => { const n = native(q); if (withinSourceGoldBulk(n[0], n[1] - (strict ? .05 : 0)))
        return true; const offsets = strict ? [[0, 0], [.03, 0], [-.03, 0], [0, .03], [0, -.03]] : [[0, 0]]; return offsets.every(([x, y]) => occluderDepth(n[0] + x, n[1] + y) > q.x + H * .00001); };
    const knots = [0, .05, .14, .27, .40], control = [physical(230, 354, .052), physical(221, 360, .055), physical(202, 365, .115), physical(178, 390, .145), oldCenters[40].clone()];
    const tangent = control.map((q, i) => i === 0 ? control[1].clone().sub(q).divideScalar(knots[1] - knots[0]) : i === control.length - 1 ? oldCenters[41].clone().sub(oldCenters[39]).divideScalar(.02) : control[i + 1].clone().sub(control[i - 1]).divideScalar(knots[i + 1] - knots[i - 1]));
    function centerAt(t) { let i = 0; while (i < knots.length - 2 && t > knots[i + 1])
        i++; const d = knots[i + 1] - knots[i], u = (t - knots[i]) / d; return control[i].clone().multiplyScalar(2 * u * u * u - 3 * u * u + 1).addScaledVector(tangent[i], (u * u * u - 2 * u * u + u) * d).addScaledVector(control[i + 1], -2 * u * u * u + 3 * u * u).addScaledVector(tangent[i + 1], (u * u * u - u * u) * d); }
    for (let r = 0; r < 40; r++)
        m.sections[r].center.copy(centerAt(m.sections[r].station));
    for (let r = 0; r < 40; r++) {
        const lo = Math.max(0, r - 1), hi = Math.min(100, r + 1), oldT = oldCenters[hi].clone().sub(oldCenters[lo]).normalize(), newT = m.sections[hi].center.clone().sub(m.sections[lo].center).normalize(), delta = new T.Quaternion().setFromUnitVectors(oldT, newT), join = r < 36 ? 1 : 1 - T.MathUtils.smoothstep((r - 36) / 4, 0, 1);
        m.sections[r].rotation.copy(new T.Quaternion().identity().slerp(delta, join).multiply(oldRotations[r]));
    }
    const superiorMultiplier = (r) => 1 + .52 * T.MathUtils.smoothstep(r, 5, 11) * (1 - T.MathUtils.smoothstep(r, 15, 24));
    for (let r = 0; r < 25; r++) {
        const factor = superiorMultiplier(r);
        for (let j = 0; j < 40; j++) {
            const offset = (r * 40 + j) * 3 + 1;
            if (oldLocals[offset] > 0)
                oldLocals[offset] *= factor;
        }
        const s = m.sections[r];
        s.halfWidthPositive = (s.halfWidthPositive ?? s.halfWidth) * factor;
        s.halfWidth = Math.max(s.halfWidth, s.halfWidthPositive);
    }
    const raw = [], conflicts = [];
    const test = (r, scale) => { const s = m.sections[r]; for (let j = 0; j < 40; j++) {
        const local = new T.Vector3().fromArray(oldLocals, (r * 40 + j) * 3).multiplyScalar(scale), q = local.applyQuaternion(s.rotation).add(s.center);
        if (!allowed(q, true))
            return false;
    } return true; };
    for (let r = 0; r <= 44; r++) {
        if (!allowed(m.sections[r].center)) {
            conflicts.push({ section: r, native: native(m.sections[r].center), reason: 'Authored centre outside source Gold and actual occluder footprint' });
            raw.push(1);
            continue;
        }
        if (test(r, 1)) {
            raw.push(1);
            continue;
        }
        let lo = 0, hi = 1;
        for (let it = 0; it < 24; it++) {
            const mid = (lo + hi) / 2;
            if (test(r, mid))
                lo = mid;
            else
                hi = mid;
        }
        raw.push(lo);
    }
    const scales = [], sectionRecords = [];
    for (let r = 0; r < m.sections.length; r++) {
        let scale = 1;
        for (let trigger = 0; trigger < raw.length; trigger++)
            if (raw[trigger] < 1) {
                const u = Math.min(1, Math.abs(r - trigger) / 4), blend = u * u * (3 - 2 * u);
                scale = Math.min(scale, raw[trigger] + (1 - raw[trigger]) * blend);
            }
        scales.push(scale);
        const s = m.sections[r];
        if (scale < .015)
            conflicts.push({ section: r, scale, reason: 'Near-collapse source footprint constraint; not accepted' });
        for (let j = 0; j < 40; j++) {
            const id = r * 40 + j, local = new T.Vector3().fromArray(oldLocals, id * 3).multiplyScalar(scale), q = local.clone().applyQuaternion(s.rotation).add(s.center), n = native(q);
            p.setXYZ(id, ...q.toArray());
            uv.setXY(id, n[0] / 473, 1 - n[1] / 743);
            m.vertexLocal.set(local.toArray(), id * 3);
            m.nativeCoordinates.set(n, id * 2);
        }
        s.halfWidth *= scale;
        s.halfDepth *= scale;
        for (const key of ['halfWidthPositive', 'halfWidthNegative'])
            if (s[key] !== undefined)
                s[key] *= scale;
        sectionRecords.push({ section: r, station: s.station, center: s.center.toArray(), native: native(s.center), radiusScale: scale, halfWidth: s.halfWidth, halfDepth: s.halfDepth, centerAllowed: allowed(s.center) });
    }
    for (const [r, id] of [[0, 4040], [100, 4041]]) {
        const q = m.sections[r].center, n = native(q);
        p.setXYZ(id, ...q.toArray());
        uv.setXY(id, n[0] / 473, 1 - n[1] / 743);
        m.nativeCoordinates.set(n, id * 2);
    }
    m.anchors.shoulder.copy(m.sections[0].center);
    p.needsUpdate = true;
    uv.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    let violatingVertices = 0;
    for (let r = 0; r <= 44; r++)
        for (let j = 0; j < 40; j++)
            if (!allowed(new T.Vector3().fromBufferAttribute(p, r * 40 + j)))
                violatingVertices++;
    const ownership = buildGoldMaterialOwnership(bounds, g, input.sourceOccluders, m.vertexSection, m.sections);
    g.userData.goldMaterialOwnership = ownership;
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", topGoldBulk, leftGoldBulk, sourceControls: control.map((q, i) => ({ station: knots[i], point: q.toArray(), native: native(q) })), superiorBulge: { localAxis: 'positive Y', maximumMultiplier: 1.52, riseSections: [5, 11], plateauSections: [11, 15], returnSections: [15, 24], sourceWitness: [196, 335], measuredSection12TargetY: .04131952107553532, oldSection12HalfWidth: .03242808248750399 }, changedRouteSections: [0, 39], unchangedAnchorStations: ['elbow', 'carpal', 'palm'], baseOccluders, existingLiningTriangles: liningTriangles, minimumUpperRadiusScale: Math.min(...scales.slice(0, 45)), conflicts, violatingUpperVertices: violatingVertices, sections: sectionRecords, limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    const { anchors: baselineAnchors, sections: baselineGeometrySections, controls: baselineIntrinsicControls, sourceContourFit: baselineSourceContourFit, ...baselineReceipt } = m.receipt;
    m.receipt = { ...baselineReceipt, baselineAnchors, baselineGeometrySections, baselineIntrinsicControls, baselineSourceContourFit,
        anchors: Object.fromEntries(Object.entries(m.anchors).map(([key, q]) => [key, { point: q.toArray(), native: native(q) }])),
        sections: m.sections.map(s => ({ station: s.station, center: s.center.toArray(), rotation: s.rotation.toArray(), halfWidth: s.halfWidth, halfDepth: s.halfDepth, halfWidthPositive: s.halfWidthPositive, halfWidthNegative: s.halfWidthNegative })),
        upperGoldMound: receipt, materialOwnership: ownership.receipt };
    g.userData.intrinsicCage = m.receipt;
    return m;
}
