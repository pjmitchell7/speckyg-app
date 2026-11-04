import * as T from 'three';
import { clipSheet, makeSheetGeometry, polygonArea3D } from "../palmGeometry/removedSheetBack.js";
import { meshBoundaryLoops } from "../palmGeometry/nativeRayRoutes.js";
import { sourceHandAnchor, isolatedToOriginal } from "../palmGeometry/sourceTools.js";
export function buildUpperRootOpening(bounds, raw, branch = 0) {
    const original = raw.parts[branch].original, g = original.geometry, p = g.getAttribute('position'), ix = g.index, anchor = sourceHandAnchor(bounds), native = (q) => { const w = q.clone().add(anchor); return isolatedToOriginal((w.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984, 1573 - (w.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561); }, left = (v) => { const [x, y] = native(v.point); return x - (172 + .07 * (y - 350)); }, lip = (v) => { const [x, y] = native(v.point); return 387 - .08 * (x - 184) - y; }, originalPolygons = [];
    for (let f = 0; f < ix.count / 3; f++) {
        const ids = [0, 1, 2].map(j => ix.getX(f * 3 + j)), vertices = ids.map((id, j) => { const attributes = {}; for (const name of Object.keys(g.attributes)) {
            const a = g.getAttribute(name);
            attributes[name] = Array.from({ length: a.itemSize }, (_, k) => a.array[id * a.itemSize + k]);
        } return { point: new T.Vector3().fromBufferAttribute(p, id).add(original.position).add(new T.Vector3(branch === 1 ? -.005705277875765494 : 0, 0, 0)), attributes, sourceFace: f, barycentric: [0, 1, 2].map(k => k === j ? 1 : 0), originalVertex: id }; });
        originalPolygons.push({ vertices, sourceFace: f, originalFaceVertices: ids });
    }
    const effectiveLip = branch === 1 ? (v) => { const [x, y] = native(v.point); return 427 + .25 * (x - 208) - y; } : lip;
    const clip = (polys, score) => polys.flatMap(poly => { const vertices = clipSheet(poly.vertices, score); return polygonArea3D(vertices) > 1e-18 ? [{ ...poly, vertices }] : []; }), leftPolys = branch === 1 ? originalPolygons : clip(originalPolygons, left), leftData = makeSheetGeometry(leftPolys), leftMesh = new T.Mesh(leftData.geometry), leftLoops = meshBoundaryLoops(leftMesh), zero = new T.Vector3(), sample = (point) => left({ point }), outward = new T.Vector3(...[0, 1, 2].map(i => -(sample(new T.Vector3().setComponent(i, 1)) - sample(zero)))).normalize(), axis = new T.Vector3(1, 0, 0), across = outward.clone().cross(axis).normalize(), capPolys = [];
    for (const loop of leftLoops) {
        const chart = loop.map(v => new T.Vector2(v.dot(axis), v.dot(across))), triangles = T.ShapeUtils.triangulateShape(chart, []);
        for (const tri of triangles) {
            let ids = tri;
            if (new T.Triangle(...tri.map(i => loop[i])).getNormal(new T.Vector3()).dot(outward) < 0)
                ids = [tri[0], tri[2], tri[1]];
            const vertices = ids.map(i => { const near = leftData.vertices.reduce((a, v) => a.point.distanceToSquared(loop[i]) < v.point.distanceToSquared(loop[i]) ? a : v), attributes = Object.fromEntries(Object.entries(near.attributes).map(([k, v]) => [k, [...v]])); attributes.normal = outward.toArray(); attributes.sourcePhotoFront = [0]; attributes.inferredSurface = [1]; attributes.inferredNail = [1]; attributes.uv = [183 / 473, 1 - 360 / 743]; attributes.inferredNailUv = [183 / 473, 1 - 360 / 743]; return { point: loop[i].clone(), attributes, sourceFace: -100001, barycentric: [0, 0, 0] }; });
            capPolys.push({ vertices, sourceFace: -100001, originalFaceVertices: [] });
        }
    }
    const closedLeft = makeSheetGeometry([...leftPolys, ...capPolys]), closedLoops = meshBoundaryLoops(new T.Mesh(closedLeft.geometry)), bodyPolys = clip([...leftPolys, ...capPolys], effectiveLip), bodyData = makeSheetGeometry(bodyPolys), bodyMesh = new T.Mesh(bodyData.geometry, original.material);
    bodyMesh.name = 'AUj source-observed upper brown body with physical inferred sidewall';
    const rootLoops = meshBoundaryLoops(bodyMesh), rootCenter = rootLoops[0]?.reduce((v, p) => v.add(p), new T.Vector3()).divideScalar(rootLoops[0].length), rootAreaNormal = rootLoops[0]?.reduce((v, p, i) => v.add(p.clone().sub(rootCenter).cross(rootLoops[0][(i + 1) % rootLoops[0].length].clone().sub(rootCenter))), new T.Vector3()).normalize();
    return { branch, bodyMesh, bodyData, bodyPolys, rootLoops, rootCenter, rootAreaNormal, originalPolygons, diagnostics: { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", leftBoundaryLoops: leftLoops.map(l => l.length), inferredSidewallTriangles: capPolys.length, closedAfterSidewallBoundaryLoops: closedLoops.length, bodyRootLoops: rootLoops.map(l => l.length), bodyRootCenter: rootCenter?.toArray(), bodyRootNative: rootCenter ? native(rootCenter) : null, bodyRootAreaNormal: rootAreaNormal?.toArray(), portalRoot: raw.base.base.portals[branch].center.toArray(), rootToPortal: rootCenter?.distanceTo(raw.base.base.portals[branch].center), bodyTriangles: bodyData.geometry.index.count / 3, limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." } };
}
