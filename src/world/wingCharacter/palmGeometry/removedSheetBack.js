import * as T from 'three';
import { createReferenceHand as sourceFactory, sourceHandAnchor, isolatedToOriginal, auNativePalmCenter } from "./sourceTools.js";
const key = (p) => p.toArray().map(v => Math.round(v / 1e-7)).join(',');
const interpolate = (a, b, t) => { const attributes = {}; for (const name of Object.keys(a.attributes))
    attributes[name] = a.attributes[name].map((v, i) => T.MathUtils.lerp(v, b.attributes[name][i], t)); return { point: a.point.clone().lerp(b.point, t), attributes, sourceFace: a.sourceFace, barycentric: a.barycentric.map((v, i) => T.MathUtils.lerp(v, b.barycentric[i], t)) }; };
export function clipSheet(vertices, score) { const out = []; for (let i = 0; i < vertices.length; i++) {
    const a = vertices[i], b = vertices[(i + 1) % vertices.length], sa = score(a), sb = score(b), da = Math.abs(sa) < 1e-15 ? 0 : sa, db = Math.abs(sb) < 1e-15 ? 0 : sb;
    if (da >= 0)
        out.push(a);
    if (da > 0 && db < 0 || da < 0 && db > 0) {
        const point = interpolate(a, b, da / (da - db));
        out.push(point.point.distanceTo(a.point) <= 1e-7 ? a : point.point.distanceTo(b.point) <= 1e-7 ? b : point);
    }
} const clean = []; for (const v of out)
    if (!clean.length || clean[clean.length - 1].point.distanceTo(v.point) > 1e-12)
        clean.push(v); if (clean.length > 1 && clean[0].point.distanceTo(clean[clean.length - 1].point) <= 1e-12)
    clean.pop(); return clean; }
export function polygonArea3D(vertices) { if (vertices.length < 3)
    return 0; const origin = vertices[0].point; return vertices.reduce((sum, v, i) => sum.add(v.point.clone().sub(origin).cross(vertices[(i + 1) % vertices.length].point.clone().sub(origin))), new T.Vector3()).length() / 2; }
export function makeSheetGeometry(polygons) {
    const vertices = [], indices = [], faceLineage = [];
    for (const polygon of polygons) {
        let triangles;
        if (polygon.vertices.length === 3)
            triangles = [polygon.vertices];
        else {
            const center = { point: polygon.vertices.reduce((p, v) => p.add(v.point), new T.Vector3()).divideScalar(polygon.vertices.length), attributes: {}, sourceFace: polygon.sourceFace, barycentric: polygon.vertices[0].barycentric.map((_, i) => polygon.vertices.reduce((sum, v) => sum + v.barycentric[i], 0) / polygon.vertices.length) };
            for (const name of Object.keys(polygon.vertices[0].attributes))
                center.attributes[name] = polygon.vertices[0].attributes[name].map((_, i) => polygon.vertices.reduce((sum, v) => sum + v.attributes[name][i], 0) / polygon.vertices.length);
            triangles = polygon.vertices.map((v, i) => [v, polygon.vertices[(i + 1) % polygon.vertices.length], center]);
        }
        for (const triangle of triangles) {
            if (new T.Triangle(...triangle.map(v => v.point)).getArea() < 1e-18)
                continue;
            const start = vertices.length;
            vertices.push(...triangle);
            indices.push(start, start + 1, start + 2);
            faceLineage.push({ face: indices.length / 3 - 1, originalFace: polygon.sourceFace, originalFaceVertices: polygon.originalFaceVertices, barycentric: triangle.map(v => v.barycentric) });
        }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices.flatMap(v => v.point.toArray()), 3));
    for (const name of Object.keys(vertices[0].attributes)) {
        if (['position', 'skinIndex', 'skinWeight'].includes(name))
            continue;
        geometry.setAttribute(name, new T.Float32BufferAttribute(vertices.flatMap(v => v.attributes[name]), vertices[0].attributes[name].length));
    }
    geometry.setIndex(indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { geometry, vertices, faceLineage };
}
export function buildRemovedBackBaseline(bounds, texture) {
    const source = sourceFactory(bounds, texture);
    source.setFingerPose('source', 1);
    const sourceMeshes = [];
    source.group.traverse(o => { if (o instanceof T.Mesh)
        sourceMeshes.push(o); });
    const original = sourceMeshes.find(m => m.name.endsWith('palm')), g = original.geometry, p = g.getAttribute('position'), ix = g.index, anchor = sourceHandAnchor(bounds), points = Array.from({ length: p.count }, (_, i) => new T.Vector3().fromBufferAttribute(p, i).add(original.position)), owners = new Map();
    points.forEach((point, i) => { const k = key(point), v = owners.get(k) ?? { front: false, nail: 0 }; v.front = v.front || g.getAttribute('sourcePhotoFront').getX(i) > .5; v.nail = Math.max(v.nail, g.getAttribute('inferredNail').getX(i)); owners.set(k, v); });
    const native = (point) => { const q = point.clone().add(anchor); return isolatedToOriginal((q.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984, 1573 - (q.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561); }, retained = [], removed = [], partition = [];
    let sourceArea = 0, retainedArea = 0, removedArea = 0;
    for (let i = 0; i < ix.count; i += 3) {
        const ids = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], vertices = ids.map((id, j) => { const attributes = {}; for (const name of Object.keys(g.attributes)) {
            const attr = g.getAttribute(name);
            attributes[name] = Array.from({ length: attr.itemSize }, (_, k) => attr.array[id * attr.itemSize + k]);
        } return { point: points[id].clone(), attributes, sourceFace: i / 3, barycentric: [0, 1, 2].map(k => k === j ? 1 : 0), originalVertex: id }; }), score = (v) => { const xy = native(v.point), o = owners.get(key(v.point)), depth = v.point.x + anchor.x - auNativePalmCenter(xy[0], xy[1]), distal = (xy[0] - 190) * .001; if (o.front)
            return Math.max(1e-8, depth); if (o.nail > .5)
            return Math.max(1e-8, distal, depth); return Math.max(depth, distal); }, a = clipSheet(vertices, score), b = clipSheet(vertices, v => -score(v)), area = polygonArea3D(vertices), aa = polygonArea3D(a), bb = polygonArea3D(b);
        sourceArea += area;
        if (aa > 1e-18) {
            retained.push({ vertices: a, sourceFace: i / 3, originalFaceVertices: ids });
            retainedArea += aa;
        }
        if (bb > 1e-18) {
            removed.push({ vertices: b, sourceFace: i / 3, originalFaceVertices: ids });
            removedArea += bb;
        }
        partition.push({ originalFace: i / 3, originalFaceVertices: ids, sourceArea: area, retainedArea: aa, removedArea: bb, retainedBarycentric: a.map(v => v.barycentric), removedBarycentric: b.map(v => v.barycentric) });
    }
    const retainedData = makeSheetGeometry(retained), removedData = makeSheetGeometry(removed), group = new T.Group(), retainedMesh = new T.Mesh(retainedData.geometry, original.material), removedMesh = new T.Mesh(removedData.geometry, original.material);
    retainedMesh.name = 'AUd exact original Gold retained surface';
    removedMesh.name = 'AUd actual removed original soft-back and rim sheet baseline';
    group.add(retainedMesh, removedMesh);
    const frontIDs = Array.from({ length: p.count }, (_, i) => i).filter(i => g.getAttribute('sourcePhotoFront').getX(i) > .5), keptIDs = new Set(retainedData.vertices.filter(v => v.originalVertex !== undefined).map(v => v.originalVertex)), frontMissing = frontIDs.filter(i => !keptIDs.has(i)), removedFront = removedData.vertices.filter(v => v.attributes.sourcePhotoFront[0] > .5), removedProtected = removedData.vertices.filter(v => v.attributes.inferredNail[0] > .5), boundaryPointRecords = removedData.vertices.filter(v => Math.min(...v.barycentric) < 1e-12 || v.originalVertex === undefined).map(v => ({ point: v.point.toArray(), sourceFace: v.sourceFace, barycentric: v.barycentric }));
    const diagnostics = { stage: 'EXACT ORIGINAL-SURFACE PARTITION ONLY. No new back deformation/port cut, no anatomical approval or completed new hand.', sourceTriangles: ix.count / 3, retainedPolygons: retained.length, removedPolygons: removed.length, sourceArea, retainedArea, removedArea, areaPartitionError: retainedArea + removedArea - sourceArea, sourceFrontGoldVertices: frontIDs.length, missingFrontGoldVertices: frontMissing, removedSourcePhotoFrontOccurrences: removedFront.length, removedProtectedBackOccurrences: removedProtected.length, partition, retainedFaceLineage: retainedData.faceLineage, removedFaceLineage: removedData.faceLineage, sourceBoundaryRecords: boundaryPointRecords };
    return { source, group, original, retainedMesh, removedMesh, retainedPolygons: retained, removedPolygons: removed, retainedData, removedData, diagnostics };
}
