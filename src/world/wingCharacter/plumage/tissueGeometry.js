import * as T from 'three';
import { makeGoldClearanceNeckGeometryBuilder } from "../rig/wristNeck.js";
import { buildGoldMaterialOwnership } from "../materials/goldBackingMaterial.js";
import { isolatedToOriginal } from "../palmGeometry/sourceTools.js";
import { addCoreGoldAttributes } from "./featherGoldMaterial.js";
export function makeSplitCoreGeometry(root) {
    const baseline = makeGoldClearanceNeckGeometryBuilder(root);
    return (bounds, input) => {
        const m = baseline(bounds, input), g = m.geometry.clone(), p = g.getAttribute('position'), uv = g.getAttribute('uv'), H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, local = Float32Array.from(m.vertexLocal), sections = m.sections.map((s) => ({ ...s, center: s.center.clone(), rotation: s.rotation.clone() })), nativeCoordinates = Float32Array.from(m.nativeCoordinates), records = [];
        for (let r = 0; r < 64; r++) {
            const weight = T.MathUtils.smoothstep(r, 4, 9) * (1 - T.MathUtils.smoothstep(r, 49, 64)), bulge = 1 + .52 * T.MathUtils.smoothstep(r, 5, 11) * (1 - T.MathUtils.smoothstep(r, 15, 24)), positive = T.MathUtils.lerp(1, .68 / bulge, weight), negative = T.MathUtils.lerp(1, .72, weight), s = sections[r], box = new T.Box3();
            for (let j = 0; j < 40; j++) {
                const id = r * 40 + j, v = new T.Vector3().fromArray(local, id * 3);
                v.y *= v.y >= 0 ? positive : negative;
                local.set(v.toArray(), id * 3);
                box.expandByPoint(v);
                const q = v.clone().applyQuaternion(s.rotation).add(s.center), n = isolatedToOriginal((q.y - bounds.min.y) / B * 984, 1573 - (q.z - bounds.min.z) / H * 1561);
                p.setXYZ(id, ...q.toArray());
                uv.setXY(id, n[0] / 473, 1 - n[1] / 743);
                nativeCoordinates.set(n, id * 2);
            }
            s.halfWidthPositive = box.max.y;
            s.halfWidthNegative = -box.min.y;
            s.halfWidth = Math.max(s.halfWidthPositive, s.halfWidthNegative);
            records.push({ r, weight, positive, negative, halfWidth: s.halfWidth, halfDepth: s.halfDepth });
        }
        p.needsUpdate = true;
        uv.needsUpdate = true;
        g.computeVertexNormals();
        g.computeBoundingBox();
        g.computeBoundingSphere();
        const inverse = root.matrixWorld.clone().invert(), occluders = [...input.sourceOccluders];
        root.traverse(o => { if (!(o instanceof T.Mesh) || o.name !== 'Fitted closed source-fabric torso lining')
            return; const frame = inverse.clone().multiply(o.matrixWorld), ix = o.geometry.index; for (let k = 0; k < ix.count; k += 3)
            occluders.push({ positions: [0, 1, 2].map(j => o.getVertexPosition(ix.getX(k + j), new T.Vector3()).applyMatrix4(frame)), role: 'existingBodyLining' }); });
        const ownership = buildGoldMaterialOwnership(bounds, g, occluders, m.vertexSection, sections);
        g.userData.goldMaterialOwnership = ownership;
        addCoreGoldAttributes(g, { ...m, sections, vertexLocal: local });
        return { ...m, geometry: g, sections, vertexLocal: local, nativeCoordinates, receipt: { ...m.receipt, anatomicalCoreSplit: { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", records, unchanged: ['centerline', 'SourceA/E/W', 'distal64+', 'GoldpalmandBrown'], limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." }, sections: sections.map((s) => ({ station: s.station, center: s.center.toArray(), rotation: s.rotation.toArray(), halfWidth: s.halfWidth, halfDepth: s.halfDepth })), materialOwnership: ownership.receipt } };
    };
}
