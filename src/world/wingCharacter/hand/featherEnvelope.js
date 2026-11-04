import * as T from 'three';
import { createNineTracedFeatherInventory } from "./featherInventory.js";
import { originalToIsolated, isolatedToOriginal } from "../palmGeometry/sourceTools.js";
const smooth = (t) => { t = T.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function span(poly, y) { const xs = []; for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a[1] <= y && y < b[1]) || (b[1] <= y && y < a[1]))
        xs.push(T.MathUtils.lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
} if (!xs.length) {
    const q = poly.reduce((a, b) => Math.abs(a[1] - y) < Math.abs(b[1] - y) ? a : b);
    return { left: q[0], right: q[0] };
} return { left: Math.min(...xs), right: Math.max(...xs) }; }
export function createWholeFeatherEnvelope(root, bounds, texture, handFactory) {
    const w = createNineTracedFeatherInventory(root, bounds, texture, handFactory), h = w.handles.find(h => h.sign < 0), oldMesh = h.mesh, oldG = oldMesh.geometry, H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, material = oldMesh.material;
    w.update('point', 1);
    root.updateMatrixWorld(true);
    const native = (p) => isolatedToOriginal((p.y - bounds.min.y) / B * 984, 1573 - (p.z - bounds.min.z) / H * 1561), physical = (p, x) => { const [u, v] = originalToIsolated(...p); return new T.Vector3(x, bounds.min.y + u / 984 * B, bounds.min.z + (1573 - v) / 1561 * H); }, local = (o, i) => root.worldToLocal(o.getVertexPosition(i, new T.Vector3()).applyMatrix4(o.matrixWorld));
    const bodyMeshes = [];
    root.traverse(o => { if (o instanceof T.Mesh && o.name === 'geometry_0')
        bodyMeshes.push(o); });
    if (!bodyMeshes.length)
        throw Error('Body-aware whole feather construction requires actual prepared native body');
    const handMeshes = [];
    h.hand.group.traverse(o => { if (o instanceof T.Mesh)
        handMeshes.push(o); });
    const handTriangles = handMeshes.flatMap(o => { const ix = o.geometry.index; return Array.from({ length: ix.count / 3 }, (_, f) => [0, 1, 2].map(j => local(o, ix.getX(f * 3 + j)))); });
    const bodyTriangles = bodyMeshes.flatMap(o => { const ix = o.geometry.index; return Array.from({ length: ix.count / 3 }, (_, f) => [0, 1, 2].map(j => local(o, ix.getX(f * 3 + j)))); });
    function section(p, tris) { const values = []; for (const [a, b, c] of tris) {
        const det = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
        if (Math.abs(det) < 1e-15)
            continue;
        const wb = ((p.y - a.y) * (c.z - a.z) - (p.z - a.z) * (c.y - a.y)) / det, wc = ((b.y - a.y) * (p.z - a.z) - (b.z - a.z) * (p.y - a.y)) / det, wa = 1 - wb - wc;
        if (Math.min(wa, wb, wc) >= -1e-7)
            values.push(a.x * wa + b.x * wb + c.x * wc);
    } return values.length >= 2 ? { back: Math.min(...values), front: Math.max(...values), count: values.length } : null; }
    const A = h.A.clone(), E = root.worldToLocal(h.elbow.getWorldPosition(new T.Vector3())), W = root.worldToLocal(h.socket.getWorldPosition(new T.Vector3())), path = new T.CatmullRomCurve3([A, E, W], false, 'centripetal'), coreRings = 48, radial = 24, coreP = [], coreUv = [], coreIndices = [], skinIds = [], skinWeights = [], coreSections = [];
    const sourceSkin = (lower) => { const a = oldMesh.skeleton.bones[0].matrixWorld.clone().multiply(oldMesh.skeleton.boneInverses[0]), b = oldMesh.skeleton.bones[1].matrixWorld.clone().multiply(oldMesh.skeleton.boneInverses[1]), m = new T.Matrix4(); for (let j = 0; j < 16; j++)
        m.elements[j] = a.elements[j] * (1 - lower) + b.elements[j] * lower; return oldMesh.bindMatrixInverse.clone().multiply(m).multiply(oldMesh.bindMatrix); };
    const sourceAxes = (t) => { const tangent = path.getTangent(t).normalize(), side = tangent.clone().cross(new T.Vector3(1, 0, 0)).normalize(); if (side.y > 0)
        side.negate(); return { side, front: new T.Vector3(1, 0, 0), tangent }; };
    for (let r = 0; r <= coreRings; r++) {
        const t = r / coreRings, center = path.getPoint(t), axes = sourceAxes(t), hand = section(center, handTriangles), body = section(center, bodyTriangles), width = T.MathUtils.lerp(H * .004, H * .019, smooth(t)), backDepth = T.MathUtils.lerp(H * .004, H * .014, smooth(t)), anterior = hand ? Math.max(backDepth, hand.back + (hand.front - hand.back) * .12 - center.x) : backDepth, lower = smooth((t - .36) / .26), inverse = sourceSkin(lower).invert();
        coreSections.push({ ring: r, t, center: center.toArray(), native: native(center), width, backDepth, anterior, hand, body, scope: hand ? "Reference-derived runtime geometry with inferred hidden anatomy." : "Reference-derived runtime geometry with inferred hidden anatomy." });
        for (let s = 0; s < radial; s++) {
            const a = s / radial * Math.PI * 2, q = center.clone().addScaledVector(axes.side, Math.sin(a) * width).addScaledVector(axes.front, Math.cos(a) * (Math.cos(a) >= 0 ? anterior : backDepth)), p = q.applyMatrix4(inverse);
            coreP.push(...p.toArray());
            coreUv.push(405 / 473, 1 - (375 + t * 55) / 743);
            skinIds.push(0, 1, 0, 0);
            skinWeights.push(1 - lower, lower, 0, 0);
            if (r < coreRings) {
                const i = r * radial + s, j = r * radial + (s + 1) % radial, k = i + radial, l = j + radial;
                coreIndices.push(i, j, k, j, l, k);
            }
        }
    }
    for (const [r, reverse] of [[0, true], [coreRings, false]]) {
        const t = r / coreRings, lower = smooth((t - .36) / .26), p = path.getPoint(t).applyMatrix4(sourceSkin(lower).invert()), id = coreP.length / 3;
        coreP.push(...p.toArray());
        coreUv.push(405 / 473, 1 - (375 + t * 55) / 743);
        skinIds.push(0, 1, 0, 0);
        skinWeights.push(1 - lower, lower, 0, 0);
        for (let s = 0; s < radial; s++) {
            const a = r * radial + s, b = r * radial + (s + 1) % radial;
            coreIndices.push(id, ...(reverse ? [b, a] : [a, b]));
        }
    }
    const coreG = new T.BufferGeometry();
    coreG.setAttribute('position', new T.Float32BufferAttribute(coreP, 3));
    coreG.setAttribute('uv', new T.Float32BufferAttribute(coreUv, 2));
    coreG.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIds, 4));
    coreG.setAttribute('skinWeight', new T.Float32BufferAttribute(skinWeights, 4));
    coreG.setIndex(coreIndices);
    coreG.computeVertexNormals();
    const coreMesh = new T.SkinnedMesh(coreG, material);
    coreMesh.name = 'Whole feather body-aware actual arm core';
    coreMesh.frustumCulled = false;
    root.add(coreMesh);
    coreMesh.bind(oldMesh.skeleton, oldMesh.bindMatrix);
    const sourceContours = oldMesh.userData.tessellationPrototype.contours, real = sourceContours.filter(c => { const id = oldG.getAttribute('skinIndex').getX(c.start); return id >= 3 && id <= 11; });
    if (real.length !== 9)
        throw Error('Expected9 retained traced rigid source contours');
    const gold = sourceContours.slice(1, 4), specs = [...real.map((c, i) => ({ contour: c.tracedVertices, kind: i === 0 ? 'gold-overhang' : i <= 4 ? 'red-flight' : 'green-covert', ordinal: i })), ...gold.map((c, i) => ({ contour: c.tracedVertices, kind: 'gold-lobe', ordinal: i }))];
    const removedOldNearFaces = oldG.index.count / 3;
    oldG.setIndex([]);
    oldMesh.userData.REPLACED_NEAR_SURFACE_LEGACY_ATTRIBUTES_ONLY = true;
    function coreFrame(t) { const u = T.MathUtils.clamp(t, 0, 1) * coreRings, r = Math.min(coreRings - 1, Math.floor(u)), f = u - r, at = (ring) => { const p = Array.from({ length: radial }, (_, s) => coreMesh.getVertexPosition(ring * radial + s, new T.Vector3())), center = p.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(radial), front = p[0].clone().sub(p[radial / 2]).normalize(), side = p[radial / 4].clone().sub(p[radial * 3 / 4]).normalize(), along = front.clone().cross(side).normalize(); side.copy(along).cross(front).normalize(); return { center, front, side, rotation: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(front, side, along)), radialPoints: p }; }, a = at(r), b = at(r + 1); return { point: a.center.lerp(b.center, f), rotation: a.rotation.slerp(b.rotation, f), front: a.front.lerp(b.front, f).normalize(), side: a.side.lerp(b.side, f).normalize(), ring: r, radialPoints: a.radialPoints }; }
    function stationBefore(y) { if (y >= native(W)[1])
        return 1; let lo = 0, hi = 1; for (let n = 0; n < 40; n++) {
        const m = (lo + hi) / 2;
        if (native(path.getPoint(m))[1] < y)
            lo = m;
        else
            hi = m;
    } return (lo + hi) / 2; }
    const corePointTriangles = Array.from({ length: coreG.index.count / 3 }, (_, f) => new T.Triangle(...[0, 1, 2].map(j => coreMesh.getVertexPosition(coreG.index.getX(f * 3 + j), new T.Vector3()))));
    const rootInteriorRadius = (p) => Math.min(...corePointTriangles.map(triangle => triangle.closestPointToPoint(p, new T.Vector3()).distanceTo(p)));
    const featherMeshes = [], featherData = [], bindings = [];
    for (const spec of specs) {
        const polygon = spec.contour, minY = Math.min(...polygon.map(p => p[1])), maxY = Math.max(...polygon.map(p => p[1])), lengthY = maxY - minY, graftY = minY + lengthY * .14, rootStation = spec.kind === 'red-flight' ? 1 - .5 / coreRings : Math.min(1 - .5 / coreRings, stationBefore(minY - lengthY * .12)), frame = coreFrame(rootStation), fan = spec.kind === 'red-flight' ? .52 - (spec.ordinal - 1) * .347 : 0, rootPoint = frame.point.clone().addScaledVector(frame.side, fan * H * .012).addScaledVector(frame.front, H * .001), rootNative = native(rootPoint), graftSpan = span(polygon, graftY), graftCenter = (graftSpan.left + graftSpan.right) / 2, rootHalfWidth = Math.min(H * .004, (graftSpan.right - graftSpan.left) * B / 984 / .4581643618041383 * .18, rootInteriorRadius(rootPoint) * .45), rootHalfDepth = Math.min(H * .0015, rootInteriorRadius(rootPoint) * .45), visibleX = spec.kind === 'red-flight' ? W.x - H * .010 : spec.kind === 'green-covert' ? W.x - H * .003 : W.x + H * .003, camber = H * (spec.kind === 'red-flight' ? .0020 : .0025), tipDepth = visibleX - H * .006, rows = [rootNative[1], ...Array.from({ length: 8 }, (_, i) => T.MathUtils.lerp(rootNative[1], graftY, (i + 1) / 8)), ...new Set([...polygon.map(p => p[1]).filter(y => y > graftY), ...Array.from({ length: 25 }, (_, i) => T.MathUtils.lerp(graftY, maxY, (i + 1) / 25))])].sort((a, b) => a - b), filtered = rows.filter((y, i) => (i === 0 || y - rows[i - 1] > 1e-7) && y < maxY - 1e-7), positions = [], uvs = [], nativeUvs = [], goldUvs = [], goldRules = [], indices = [], ringData = [];
        for (let r = 0; r < filtered.length; r++) {
            const y = filtered[r], hidden = y < graftY, phase = hidden ? smooth((y - rootNative[1]) / (graftY - rootNative[1])) : 1, band = hidden ? { left: T.MathUtils.lerp(rootNative[0] - rootHalfWidth / B * 984 * .4581643618041383, graftSpan.left, phase), right: T.MathUtils.lerp(rootNative[0] + rootHalfWidth / B * 984 * .4581643618041383, graftSpan.right, phase) } : span(polygon, Math.min(y, maxY - 1e-7)), v = hidden ? 0 : T.MathUtils.clamp((y - graftY) / (maxY - graftY), 0, 1), centerX = hidden ? T.MathUtils.lerp(rootPoint.x, visibleX, phase) : T.MathUtils.lerp(visibleX, tipDepth, v), thickness = hidden ? T.MathUtils.lerp(rootHalfDepth, camber, phase) : camber * (.35 + .65 * Math.sin(Math.PI * (.05 + .9 * v))), mid = (band.left + band.right) / 2, half = Math.max(.00001, (band.right - band.left) / 2);
            ringData.push({ y, hidden, left: band.left, right: band.right, centerX, thickness });
            for (let s = 0; s < 24; s++) {
                const a = s / 24 * Math.PI * 2, lateral = Math.sin(a), front = Math.cos(a), p = physical([mid + lateral * half, y], centerX + front * thickness), uvNative = hidden ? [graftCenter + lateral * (graftSpan.right - graftSpan.left) / 2, graftY] : [mid + lateral * half, y], uv = [uvNative[0] / 473, 1 - uvNative[1] / 743];
                positions.push(...p.toArray());
                uvs.push(...uv);
                nativeUvs.push(...uv);
                goldUvs.push(405 / 473, 1 - (375 + v * 55) / 743);
                goldRules.push(0, 0);
                if (r < filtered.length - 1) {
                    const i = r * 24 + s, j = r * 24 + (s + 1) % 24, k = i + 24, l = j + 24;
                    indices.push(i, j, k, j, l, k);
                }
            }
        }
        for (const [r, reverse] of [[0, true], [filtered.length - 1, false]]) {
            const id = positions.length / 3, info = ringData[r], p = reverse ? physical([(info.left + info.right) / 2, info.y], info.centerX) : physical([polygon.find(p => p[1] === maxY)[0], maxY], tipDepth);
            positions.push(...p.toArray());
            const uv = reverse ? [graftCenter / 473, 1 - graftY / 743] : [polygon.find(p => p[1] === maxY)[0] / 473, 1 - maxY / 743];
            uvs.push(...uv);
            nativeUvs.push(...uv);
            goldUvs.push(405 / 473, 1 - 400 / 743);
            goldRules.push(0, 0);
            for (let s = 0; s < 24; s++) {
                const a = r * 24 + s, b = r * 24 + (s + 1) % 24;
                indices.push(id, ...(reverse ? [b, a] : [a, b]));
            }
        }
        for (let i = 0; i < indices.length; i += 3)
            [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
        geometry.setAttribute('speckyNativeUv', new T.Float32BufferAttribute(nativeUvs, 2));
        geometry.setAttribute('speckyGoldUv', new T.Float32BufferAttribute(goldUvs, 2));
        geometry.setAttribute('speckyGoldRule', new T.Float32BufferAttribute(goldRules, 2));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        const inverseFrame = new T.Matrix4().compose(rootPoint, frame.rotation, new T.Vector3(1, 1, 1)).invert();
        geometry.applyMatrix4(inverseFrame);
        const feather = new T.Mesh(geometry, material);
        feather.name = 'Whole source ' + spec.kind + ' ' + spec.ordinal;
        feather.frustumCulled = false;
        root.add(feather);
        featherMeshes.push(feather);
        bindings.push({ station: rootStation, rootOffset: rootPoint.clone().sub(frame.point).applyQuaternion(frame.rotation.clone().invert()), sourceFrame: frame.rotation.clone(), mesh: feather, spec });
        featherData.push({ kind: spec.kind, ordinal: spec.ordinal, nativeObservedPolygon: polygon, originalMinY: minY, proximalGraftY: graftY, rootStation, rootPoint: rootPoint.toArray(), visibleX, tipDepth, depthStatus: "Reference-derived runtime geometry with inferred hidden anatomy.", ringData, rigging: 'geometry constructedonce in actualroot frame; only unit-scale rigid transform thereafter' });
    }
    const oldUpdate = w.update;
    function update(kind, amount) { oldUpdate(kind, amount); root.updateMatrixWorld(true); coreMesh.skeleton.update(); for (const b of bindings) {
        const f = coreFrame(b.station), a = kind === 'point' ? smooth(amount) : kind === 'rest' ? 0 : smooth(amount), target = kind === 'stretch' ? .85 : kind === 'crossed' ? -.20 : 0, rest = -.42, hinge = T.MathUtils.lerp(rest, target, a), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), hinge);
        if (kind === 'point' && amount === 1)
            q.identity();
        b.mesh.position.copy(f.point).add(b.rootOffset.clone().applyQuaternion(f.rotation));
        b.mesh.quaternion.copy(f.rotation).multiply(q);
        b.mesh.scale.setScalar(1);
    } root.updateMatrixWorld(true); }
    update('point', 1);
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", inventory: w.tracedFeatherInventory, oldNearSurfaceFacesRemoved: removedOldNearFaces, coreSections, actualJoints: { A: A.toArray(), E: E.toArray(), W: W.toArray() }, feathers: featherData, sourceConstraints: "Reference-derived runtime geometry with inferred hidden anatomy.", limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    coreMesh.userData.wholeFeatherEnvelope = receipt;
    return { ...w, update, wholeFeatherEnvelope: receipt, wholeObjects: { coreMesh, featherMeshes, bindings, coreFrame } };
}
