import * as T from 'three';
import { makeUpperGoldMoundGeometryBuilder } from "../plumage/shoulderGeometry.js";
export function makeEmbeddedGoldWristGeometryBuilderV2(root) { const base = makeUpperGoldMoundGeometryBuilder(root); return (bounds, input) => { const r = base(bounds, input), geometry = r.geometry.clone(), sides = 40, cut = 78, cap = geometry.getAttribute('position').count - 1, rootCap = cap - 1, ix = geometry.index, keep = []; for (let k = 0; k < ix.count; k += 3) {
    const ids = [ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)];
    if (ids.every(i => i < (cut + 1) * sides || i === rootCap))
        keep.push(...ids);
} for (let j = 0; j < sides; j++)
    keep.push(cap, cut * sides + j, cut * sides + (j + 1) % sides); geometry.setIndex(keep); const joint = r.sections[cut].center.clone(); geometry.getAttribute('position').setXYZ(cap, joint.x, joint.y, joint.z); geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere(); const vertexLocal = Float32Array.from(r.vertexLocal), vertexSection = Int32Array.from(r.vertexSection); vertexSection[cap] = cut; vertexLocal.set([0, 0, 0], cap * 3); const normal = new T.Vector3(), centroid = new T.Vector3(); let area = 0; for (const t of input.triangles) {
    const [a, b, c] = t.positions, n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.x < 0)
        n.negate();
    normal.add(n);
    const ar = n.length() / 2;
    centroid.addScaledVector(a.clone().add(b).add(c).divideScalar(3), ar);
    area += ar;
} normal.normalize(); centroid.divideScalar(area); const axis = r.sections[86].center.clone().sub(r.sections[84].center).normalize().addScaledVector(normal, -r.sections[86].center.clone().sub(r.sections[84].center).normalize().dot(normal)).normalize(); return { ...r, geometry, vertexLocal, vertexSection, anchors: { ...r.anchors, carpal: joint.clone() }, anchorStations: { ...r.anchorStations, carpal: .78 }, wristSocket: { cut, cap, joint, frontNormal: normal, handAxis: axis, goldCentroid: centroid }, receipt: { ...r.receipt, wristSocket: { cut, joint: joint.toArray(), frontNormal: normal.toArray(), handAxis: axis.toArray(), goldCentroid: centroid.toArray(), oldFaces: ix.count / 3, newFaces: keep.length / 3, source: "Reference-derived runtime geometry with inferred hidden anatomy." } } }; }; }
