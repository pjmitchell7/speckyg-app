import * as T from 'three';
import { buildNativeRayRoutes, meshBoundaryLoops, loopAreaNormal } from "./nativeRayRoutes.js";
const key = (p) => p.toArray().join(','), edgeKey = (a, b) => a + '>' + b, f32 = (p) => new T.Vector3(Math.fround(p.x), Math.fround(p.y), Math.fround(p.z));
function combinedLoops(meshes) { const vertices = [], ids = new Map(), edges = new Map(); for (const mesh of meshes) {
    const g = mesh.geometry, p = g.getAttribute('position'), ix = g.index, mapping = Array.from({ length: p.count }, (_, i) => { const v = new T.Vector3().fromBufferAttribute(p, i), k = key(v); if (!ids.has(k)) {
        ids.set(k, vertices.length);
        vertices.push(v);
    } return ids.get(k); });
    for (let i = 0; i < ix.count; i += 3)
        for (let n = 0; n < 3; n++) {
            const a = mapping[ix.getX(i + n)], b = mapping[ix.getX(i + (n + 1) % 3)], k = a < b ? a + ',' + b : b + ',' + a, e = edges.get(k);
            if (e)
                e.n++;
            else
                edges.set(k, { a, b, n: 1 });
        }
} const next = new Map(); for (const e of edges.values())
    if (e.n === 1) {
        if (next.has(e.a))
            throw Error('AUd shared interface boundary branches');
        next.set(e.a, e.b);
    } const out = []; while (next.size) {
    const start = next.keys().next().value, loop = [];
    let at = start;
    for (let guard = 0; guard <= edges.size; guard++) {
        loop.push(vertices[at]);
        const to = next.get(at);
        next.delete(at);
        if (to === undefined)
            throw Error('AUd shared interface boundary open');
        at = to;
        if (at === start)
            break;
    }
    out.push(loop);
} return out; }
function nearestOnCurve(p, curve) { let distance = Infinity, s = 0, point = new T.Vector3(); for (let i = 0; i < curve.length; i++) {
    const a = curve[i], b = curve[(i + 1) % curve.length], d = b.clone().sub(a), l2 = d.lengthSq();
    if (l2 < 1e-20)
        continue;
    const t = T.MathUtils.clamp(p.clone().sub(a).dot(d) / l2, 0, 1), q = a.clone().addScaledVector(d, t), e = q.distanceTo(p);
    if (e < distance) {
        distance = e;
        s = (i + t) % curve.length;
        point.copy(q);
    }
} return { distance, s, point }; }
function rebuild(mesh, plans, snaps, role, along) {
    const g = mesh.geometry, p = g.getAttribute('position'), ix = g.index, names = Object.keys(g.attributes).filter(n => n !== 'position'), points = Array.from({ length: p.count }, (_, i) => new T.Vector3().fromBufferAttribute(p, i)), attrs = Array.from({ length: p.count }, (_, i) => Object.fromEntries(names.map(name => { const a = g.getAttribute(name); return [name, Array.from({ length: a.itemSize }, (_, j) => a.array[i * a.itemSize + j])]; }))), vertices = [], indices = [], lineage = [], oldLineage = mesh.userData.sourceFaceLineage;
    let insertions = 0, changedVertices = 0, maxSnap = 0, droppedCollapsedFaces = 0;
    const emit = (tri, old) => { if (new T.Triangle(tri[0].p, tri[1].p, tri[2].p).getArea() < 1e-18) {
        droppedCollapsedFaces++;
        return;
    } const start = vertices.length; vertices.push(...tri); indices.push(start, start + 1, start + 2); lineage.push({ ...old, barycentric: tri.map(v => old.barycentric[0].map((_, j) => v.b.reduce((s, w, i) => s + w * old.barycentric[i][j], 0))) }); };
    for (let face = 0; face < ix.count / 3; face++) {
        const ids = [ix.getX(face * 3), ix.getX(face * 3 + 1), ix.getX(face * 3 + 2)], old = oldLineage[face], polygon = [];
        for (let n = 0; n < 3; n++) {
            const a = ids[n], b = ids[(n + 1) % 3], pa = points[a], pb = points[b], ka = key(pa), kb = key(pb), snap = snaps.get(ka), attribute = { ...attrs[a] }, va = { p: snap ? snap.p.clone() : pa.clone(), a: attribute, b: [0, 1, 2].map(j => j === n ? 1 : 0) };
            if (snap) {
                const distance = va.p.distanceTo(pa);
                if (distance > 0) {
                    if (role === 'gold' && (attrs[a].sourcePhotoFront[0] > .5 || attrs[a].inferredNail[0] > .5))
                        throw Error('AUd shared-root snap touches protected Gold');
                    maxSnap = Math.max(maxSnap, distance);
                    changedVertices++;
                }
                if (along !== undefined && attribute.sourceAlong)
                    va.a = { ...attribute, sourceAlong: [along] };
            }
            polygon.push(va);
            const direct = plans.get(edgeKey(ka, kb)), reverse = plans.get(edgeKey(kb, ka)), chain = direct ?? reverse?.slice().reverse();
            if (!chain)
                continue;
            for (const e of chain.slice(1, -1)) {
                const d = pb.clone().sub(pa), t = T.MathUtils.clamp(e.p.clone().sub(pa).dot(d) / d.lengthSq(), 0, 1), a = {};
                for (const name of names)
                    a[name] = attrs[ids[n]][name].map((v, j) => T.MathUtils.lerp(v, attrs[ids[(n + 1) % 3]][name][j], t));
                if (along !== undefined && a.sourceAlong)
                    a.sourceAlong = [along];
                const bary = [0, 0, 0];
                bary[n] = 1 - t;
                bary[(n + 1) % 3] = t;
                polygon.push({ p: e.p.clone(), a, b: bary });
                insertions++;
            }
        }
        const clean = [];
        for (const v of polygon)
            if (!clean.length || !clean[clean.length - 1].p.equals(v.p))
                clean.push(v);
        if (clean.length > 1 && clean[0].p.equals(clean[clean.length - 1].p))
            clean.pop();
        if (clean.length < 3) {
            droppedCollapsedFaces++;
            continue;
        }
        if (clean.length === 3)
            emit(clean, old);
        else {
            const center = { p: clean.reduce((p, v) => p.add(v.p), new T.Vector3()).divideScalar(clean.length), a: {}, b: [0, 1, 2].map(j => clean.reduce((s, v) => s + v.b[j], 0) / clean.length) };
            for (const name of names)
                center.a[name] = clean[0].a[name].map((_, j) => clean.reduce((s, v) => s + v.a[name][j], 0) / clean.length);
            for (let i = 0; i < clean.length; i++)
                emit([clean[i], clean[(i + 1) % clean.length], center], old);
        }
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(vertices.flatMap(v => v.p.toArray()), 3));
    for (const name of names)
        out.setAttribute(name, new T.Float32BufferAttribute(vertices.flatMap(v => v.a[name]), g.getAttribute(name).itemSize));
    out.setIndex(indices);
    out.computeBoundingBox();
    out.computeBoundingSphere();
    mesh.geometry = out;
    mesh.userData.sourceFaceLineage = lineage;
    return { mesh: mesh.name, insertions, changedVertexOccurrences: changedVertices, maxSoftSnap: maxSnap, droppedCollapsedFaces, faces: indices.length / 3 };
}
function conformInterface(meshesA, meshesB, loopA, loopB, curve, roles, alongA, alongB) { const events = curve.map((p, i) => ({ s: i, p: f32(p) })); for (const p of [...loopA, ...loopB]) {
    const n = nearestOnCurve(p, curve);
    if (n.distance > 1.1e-7)
        throw Error('AUd actual measured shared root differs from native curve by ' + n.distance);
    const q = f32(n.point);
    if (events.every(e => e.p.distanceTo(q) > 1e-7))
        events.push({ s: n.s, p: q });
} events.sort((a, b) => a.s - b.s); const results = []; for (const [meshes, loop, along] of [[meshesA, loopA, alongA], [meshesB, loopB, alongB]]) {
    const direction = loopAreaNormal(loop).dot(loopAreaNormal(curve)) >= 0 ? 1 : -1, snaps = new Map(), plans = new Map();
    for (const p of loop) {
        const e = events.reduce((a, b) => a.p.distanceTo(p) < b.p.distanceTo(p) ? a : b);
        if (e.p.distanceTo(p) > 1.2e-7)
            throw Error('AUd shared-root canonical point too far');
        snaps.set(key(p), e);
    }
    for (let i = 0; i < loop.length; i++) {
        const a = loop[i], b = loop[(i + 1) % loop.length], ea = snaps.get(key(a)), eb = snaps.get(key(b)), chain = [ea];
        let at = events.indexOf(ea);
        for (let guard = 0; at !== events.indexOf(eb); guard++) {
            if (guard > events.length)
                throw Error('AUd shared-root order failed');
            at = (at + direction + events.length) % events.length;
            chain.push(events[at]);
        }
        plans.set(edgeKey(key(a), key(b)), chain);
    }
    for (const mesh of meshes)
        results.push(rebuild(mesh, plans, snaps, roles.get(mesh), along));
} return { sourceCurveVertices: curve.length, sharedUnionVertices: events.length, loopASourceVertices: loopA.length, loopBSourceVertices: loopB.length, results }; }
export function buildSharedNativeRayPoint(bounds, texture) { const r = buildNativeRayRoutes(bounds, texture), roles = new Map([[r.base.retainedMesh, 'gold'], [r.base.backMesh, 'back']]); r.base.retainedMesh.userData.sourceFaceLineage = r.base.base.retainedData.faceLineage; r.base.backMesh.userData.sourceFaceLineage = r.base.diagnostics.sourceFaceLineage; for (const part of r.parts) {
    roles.set(part.routeMesh, 'softRoot');
    roles.set(part.terminalMesh, 'terminal');
    part.routeMesh.userData.sourceFaceLineage = part.routeData.faceLineage;
    part.terminalMesh.userData.sourceFaceLineage = part.terminalData.faceLineage;
    part.routeMesh.geometry.setAttribute('sourceAlong', new T.Float32BufferAttribute(part.routeData.vertices.map((v) => part.sourceT(v.point)), 1));
} const joins = []; for (const part of r.parts) {
    const portal = r.base.base.portals[part.branch], baseLoops = combinedLoops([r.base.retainedMesh, r.base.backMesh]), meanDistance = (loop) => loop.reduce((s, p) => s + p.distanceTo(portal.center), 0) / loop.length, loopA = baseLoops.reduce((a, b) => meanDistance(a) < meanDistance(b) ? a : b), routeLoops = meshBoundaryLoops(part.routeMesh), loopB = routeLoops.reduce((a, b) => meanDistance(a) < meanDistance(b) ? a : b);
    joins.push({ name: part.name, section: 'actual measured t0 root', ...conformInterface([r.base.retainedMesh, r.base.backMesh], [part.routeMesh], loopA, loopB, portal.points, roles, undefined, 0) });
    const terminal = meshBoundaryLoops(part.terminalMesh)[0], center = terminal.reduce((p, v) => p.add(v), new T.Vector3()).divideScalar(terminal.length), routeEnd = meshBoundaryLoops(part.routeMesh).reduce((a, b) => a.reduce((s, p) => s + p.distanceTo(center), 0) / a.length < b.reduce((s, p) => s + p.distanceTo(center), 0) / b.length ? a : b);
    joins.push({ name: part.name, section: 'fixed native t0.28 terminal section', ...conformInterface([part.routeMesh], [part.terminalMesh], routeEnd, terminal, terminal, roles, .28, undefined) });
} return { ...r, diagnostics: { ...r.diagnostics, stage: 'POINT actual original ray routes with shared measured3D section edge insertions; root route/Gold contacts still require classification/correction', joins } }; }
export { combinedLoops as sourceBoundaryLoops };
