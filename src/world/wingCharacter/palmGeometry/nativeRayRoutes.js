import * as T from 'three';
import { buildArchedRemovedBack } from "./archedSheetBack.js";
import { clipSheet, makeSheetGeometry, polygonArea3D } from "./removedSheetBack.js";
import { sourceHandAnchor, isolatedToOriginal, DIGIT_ARTICULATION } from "./sourceTools.js";
export const SOURCE_SIDE_DEPTH_DELTA = -0.005705277875765494;
export function meshBoundaryLoops(mesh) { const g = mesh.geometry, p = g.getAttribute('position'), ix = g.index, nodes = [], map = new Map(), ids = Array.from({ length: p.count }, (_, i) => { const v = new T.Vector3().fromBufferAttribute(p, i), k = v.toArray().join(','); if (!map.has(k)) {
    map.set(k, nodes.length);
    nodes.push(v);
} return map.get(k); }), edges = new Map(); for (let i = 0; i < ix.count; i += 3)
    for (let j = 0; j < 3; j++) {
        const a = ids[ix.getX(i + j)], b = ids[ix.getX(i + (j + 1) % 3)], k = a < b ? a + ',' + b : b + ',' + a, e = edges.get(k);
        if (e)
            e.n++;
        else
            edges.set(k, { a, b, n: 1 });
    } const next = new Map(); for (const e of edges.values())
    if (e.n === 1) {
        if (next.has(e.a))
            throw Error('AUd native source ray boundary branches');
        next.set(e.a, e.b);
    } const loops = []; while (next.size) {
    const first = next.keys().next().value, loop = [];
    let at = first;
    for (let guard = 0; guard <= edges.size; guard++) {
        loop.push(nodes[at]);
        const to = next.get(at);
        next.delete(at);
        if (to === undefined)
            throw Error('AUd native source ray boundary is an open chain');
        at = to;
        if (at === first)
            break;
    }
    loops.push(loop);
} return loops; }
export function loopAreaNormal(loop) { const center = loop.reduce((p, v) => p.add(v), new T.Vector3()).divideScalar(loop.length); return loop.reduce((s, p, i) => s.add(p.clone().sub(center).cross(loop[(i + 1) % loop.length].clone().sub(center))), new T.Vector3()).normalize(); }
export function buildNativeRayRoutes(bounds, texture) {
    const base = buildArchedRemovedBack(bounds, texture), sourceMeshes = [];
    base.base.baseline.source.group.traverse(o => { if (o instanceof T.Mesh)
        sourceMeshes.push(o); });
    const anchor = sourceHandAnchor(bounds), native = (p) => { const q = p.clone().add(anchor); return isolatedToOriginal((q.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984, 1573 - (q.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561); }, group = new T.Group();
    group.add(base.retainedMesh, base.backMesh);
    const parts = [], diagnostics = [];
    for (const [branch, name] of ['upperDigit', 'sideDigit'].entries()) {
        const original = sourceMeshes.find(m => m.name.endsWith(name)), g = original.geometry, p = g.getAttribute('position'), ix = g.index, def = DIGIT_ARTICULATION[name], dx = def.tipNative[0] - def.rootNative[0], dy = def.tipNative[1] - def.rootNative[1], sourceT = (p) => { const q = native(p); return ((q[0] - def.rootNative[0]) * dx + (q[1] - def.rootNative[1]) * dy) / (dx * dx + dy * dy); }, routePolygons = [], terminalPolygons = [], discardedCap = [];
        for (let i = 0; i < ix.count; i += 3) {
            const indices = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)], v = indices.map((id, j) => { const attributes = {}; for (const name of Object.keys(g.attributes)) {
                const a = g.getAttribute(name);
                attributes[name] = Array.from({ length: a.itemSize }, (_, k) => a.array[id * a.itemSize + k]);
            } const point = new T.Vector3().fromBufferAttribute(p, id).add(original.position); if (name === 'sideDigit')
                point.x += SOURCE_SIDE_DEPTH_DELTA; return { point, attributes, sourceFace: i / 3, barycentric: [0, 1, 2].map(k => k === j ? 1 : 0), originalVertex: id }; }), sourceFace = i / 3, originalFaceVertices = indices, route = clipSheet(clipSheet(v, v => sourceT(v.point)), v => .28 - sourceT(v.point)), terminal = clipSheet(v, v => sourceT(v.point) - .28), cap = clipSheet(v, v => -sourceT(v.point));
            if (polygonArea3D(route) > 1e-18)
                routePolygons.push({ vertices: route, sourceFace, originalFaceVertices });
            if (polygonArea3D(terminal) > 1e-18)
                terminalPolygons.push({ vertices: terminal, sourceFace, originalFaceVertices });
            if (polygonArea3D(cap) > 1e-18)
                discardedCap.push({ sourceFace, originalFaceVertices, barycentric: cap.map(v => v.barycentric), sourceAlong: cap.map(v => sourceT(v.point)), role: 'original under-palm closing tail below actual measured t0 section; no protected native terminal' });
        }
        const routeData = makeSheetGeometry(routePolygons), terminalData = makeSheetGeometry(terminalPolygons), routeMesh = new T.Mesh(routeData.geometry, original.material), terminalMesh = new T.Mesh(terminalData.geometry, original.material);
        routeMesh.name = 'AUd original soft ' + name + ' root route';
        terminalMesh.name = 'AUd fixed native ' + name + ' terminal';
        const beforeLoops = meshBoundaryLoops(routeMesh);
        if (beforeLoops.length !== 2)
            throw Error('AUd original source root route needs two section loops, got ' + beforeLoops.length);
        const root = beforeLoops.reduce((a, b) => Math.abs(a.reduce((s, p) => s + sourceT(p), 0) / a.length) < Math.abs(b.reduce((s, p) => s + sourceT(p), 0) / b.length) ? a : b), end = beforeLoops.find(l => l !== root), center = root.reduce((p, v) => p.add(v), new T.Vector3()).divideScalar(root.length), normal = loopAreaNormal(root), portal = base.base.portals[branch], rotation = new T.Quaternion().setFromUnitVectors(normal, portal.normal), position = routeMesh.geometry.getAttribute('position'), originalRoutePoints = Array.from({ length: position.count }, (_, i) => new T.Vector3().fromBufferAttribute(position, i)), rootKeys = new Set(root.map(p => p.toArray().join(','))), endKeys = new Set(end.map(p => p.toArray().join(',')));
        let maxRootShift = 0, maxEndShift = 0;
        for (let i = 0; i < position.count; i++) {
            const p = originalRoutePoints[i], k = p.toArray().join(','), t = sourceT(p), w = rootKeys.has(k) ? 0 : endKeys.has(k) ? 1 : T.MathUtils.smoothstep(t / .28, 0, 1), target = p.clone().sub(center).applyQuaternion(rotation).add(portal.center).lerp(p, w);
            position.setXYZ(i, target.x, target.y, target.z);
            if (rootKeys.has(k))
                maxRootShift = Math.max(maxRootShift, target.distanceTo(p));
            if (endKeys.has(k))
                maxEndShift = Math.max(maxEndShift, target.distanceTo(p));
        }
        position.needsUpdate = true;
        routeMesh.geometry.computeVertexNormals();
        routeMesh.geometry.computeBoundingBox();
        routeMesh.geometry.computeBoundingSphere();
        const transformedLoops = meshBoundaryLoops(routeMesh), newRoot = transformedLoops.reduce((a, b) => a.reduce((s, p) => s + p.distanceTo(portal.center), 0) / a.length < b.reduce((s, p) => s + p.distanceTo(portal.center), 0) / b.length ? a : b), distanceToCurve = (p, curve) => Math.min(...curve.map((a, i) => new T.Line3(a, curve[(i + 1) % curve.length]).closestPointToPoint(p, true, new T.Vector3()).distanceTo(p))), rootError = Math.max(...newRoot.map(p => distanceToCurve(p, portal.points)));
        group.add(routeMesh, terminalMesh);
        parts.push({ name, branch, original, routeMesh, terminalMesh, routeData, terminalData, rootLoop: newRoot, terminalLoop: meshBoundaryLoops(terminalMesh)[0], sourceT, originalRoutePoints });
        diagnostics.push({ name, sourceSideDepthTranslation: name === 'sideDigit' ? SOURCE_SIDE_DEPTH_DELTA : 0, sourceRootCut: 0, sourceTerminalCut: .28, protectedNativeFrom: .56, sourceRouteTriangles: routeData.geometry.index.count / 3, sourceTerminalTriangles: terminalData.geometry.index.count / 3, sourceRootSectionVertices: root.length, sourceCutSectionVertices: end.length, originalRootCenter: center.toArray(), originalRootAreaNormal: normal.toArray(), targetRootCenter: portal.center.toArray(), targetRootNormal: portal.normal.toArray(), rootRigidRotationDegrees: T.MathUtils.radToDeg(2 * Math.acos(T.MathUtils.clamp(rotation.w, -1, 1))), maxRootDisplacement: maxRootShift, maxTerminalSectionDisplacement: maxEndShift, rootToMeasuredPortalShapeMaxError: rootError, rootRouteRule: 'actual original source0..0.28 surface, smooth bounded rigid-root transform to identity at actual0.28 section; no polar/remote loft and no protected keratin bend', discardedClosingTail: discardedCap, routeSourceFaceLineage: routeData.faceLineage, terminalSourceFaceLineage: terminalData.faceLineage });
    }
    return { base, group, parts, diagnostics: { stage: 'POINT SOURCE-ROUTE ATTACHMENT BEFORE SHARED EDGE INSERTION; actual original ray root meshes retained, no Rest/adoption claim', base: base.diagnostics, rays: diagnostics } };
}
