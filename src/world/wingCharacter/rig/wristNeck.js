import * as T from 'three';
import { makeEmbeddedGoldWristGeometryBuilderV2 } from "./wristSocket.js";
import { buildGoldMaterialOwnership } from "../materials/goldBackingMaterial.js";
import { isolatedToOriginal } from "../palmGeometry/sourceTools.js";
export function makeGoldClearanceNeckGeometryBuilder(root) { const base = makeEmbeddedGoldWristGeometryBuilderV2(root); return (bounds, input) => { const m = base(bounds, input), g = m.geometry, p = g.getAttribute('position'), uv = g.getAttribute('uv'), rootInverse = root.matrixWorld.clone().invert(), joint = m.sections[78].center.clone(), gold = [], occluders = [...input.sourceOccluders]; root.updateWorldMatrix(true, true); root.traverse(o => { if (!(o instanceof T.Mesh))
    return; const isGold = ['VPH observed three Gold curls with short dark tips', 'VPH closed convex Gold dorsal cushion and continuous curl rim'].includes(o.name), lining = o.name === 'Fitted closed source-fabric torso lining'; if (!isGold && !lining)
    return; const frame = rootInverse.clone().multiply(o.matrixWorld), ix = o.geometry.index; for (let k = 0; k < ix.count; k += 3) {
    const vs = [0, 1, 2].map(j => o.getVertexPosition(ix.getX(k + j), new T.Vector3()).applyMatrix4(frame));
    if (isGold)
        gold.push(new T.Triangle(...vs));
    if (lining)
        occluders.push({ positions: vs, role: 'existingBodyLining' });
} }); if (gold.length < 6000)
    throw Error('Actual closed Gold shell required'); let clearance = Infinity; for (const t of gold)
    clearance = Math.min(clearance, t.closestPointToPoint(joint, new T.Vector3()).distanceTo(joint)); let oldRadius = 0; for (let j = 0; j < 40; j++)
    oldRadius = Math.max(oldRadius, new T.Vector3().fromBufferAttribute(p, 78 * 40 + j).distanceTo(joint)); const radius = .9 * clearance, ratio = radius / oldRadius; if (!(radius > .01 && ratio < 1))
    throw Error('Actual Gold clearance is not an anatomically usable positive neck'); const H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, native = (q) => isolatedToOriginal((q.y - bounds.min.y) / B * 984, 1573 - (q.z - bounds.min.z) / H * 1561), rows = []; for (let r = 72; r <= 78; r++) {
    const t = (r - 72) / 6, scale = 1 - (t * t * (3 - 2 * t)) * (1 - ratio), s = m.sections[r];
    for (let j = 0; j < 40; j++) {
        const id = r * 40 + j, v = new T.Vector3().fromArray(m.vertexLocal, id * 3).multiplyScalar(scale), q = v.clone().applyQuaternion(s.rotation).add(s.center), n = native(q);
        m.vertexLocal.set(v.toArray(), id * 3);
        p.setXYZ(id, ...q.toArray());
        uv.setXY(id, n[0] / 473, 1 - n[1] / 743);
        m.nativeCoordinates.set(n, id * 2);
    }
    s.halfWidth *= scale;
    s.halfDepth *= scale;
    for (const key of ['halfWidthPositive', 'halfWidthNegative'])
        if (s[key] !== undefined)
            s[key] *= scale;
    rows.push({ section: r, scale, halfWidth: s.halfWidth, halfDepth: s.halfDepth });
} p.needsUpdate = true; uv.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); const ownership = buildGoldMaterialOwnership(bounds, g, occluders, m.vertexSection, m.sections); g.userData.goldMaterialOwnership = ownership; m.receipt = { ...m.receipt, goldClearanceNeck: { joint: joint.toArray(), sourceGoldTriangles: gold.length, clearance, radius, oldRadius, ratio, sections: rows, rule: "Reference-derived runtime geometry with inferred hidden anatomy.", limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." }, materialOwnership: ownership.receipt, sections: m.sections.map(s => ({ station: s.station, center: s.center.toArray(), rotation: s.rotation.toArray(), halfWidth: s.halfWidth, halfDepth: s.halfDepth })) }; g.userData.intrinsicCage = m.receipt; return m; }; }
