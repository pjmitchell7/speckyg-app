import * as T from 'three';
const unit = new T.Vector3(1, 1, 1), smooth = (u) => u * u * (3 - 2 * u);
function sectionFrame(s) { return new T.Matrix4().compose(s.center, s.rotation, unit); }
function winding(p, triangles) { let sum = 0; for (const t of triangles) {
    const a = t.a.clone().sub(p), b = t.b.clone().sub(p), c = t.c.clone().sub(p), la = a.length(), lb = b.length(), lc = c.length();
    sum += 2 * Math.atan2(a.dot(b.clone().cross(c)), la * lb * lc + a.dot(b) * lc + b.dot(c) * la + c.dot(a) * lb);
} return sum / (4 * Math.PI); }
function collect(root, meshes) { const inverse = root.matrixWorld.clone().invert(), result = []; for (const mesh of meshes) {
    const ix = mesh.geometry.index;
    if (!ix)
        throw Error('Root attachment surface must be indexed');
    const frame = inverse.clone().multiply(mesh.matrixWorld);
    for (let k = 0; k < ix.count; k += 3)
        result.push(new T.Triangle(...[0, 1, 2].map(j => mesh.getVertexPosition(ix.getX(k + j), new T.Vector3()).applyMatrix4(frame))));
} return result; }
export function replaceCurvedFeatherRootPrefixes(root, w, bounds) {
    w.update('point', 1);
    root.updateWorldMatrix(true, true);
    const H = bounds.max.z - bounds.min.z, m = w.sharedMass, hand = w.pairedVolumetric.hand, ownership = hand.getGeometryOwnership(), palmCarrier = hand.getPalmCarrier(), inverseRoot = root.matrixWorld.clone().invert();
    const surfaces = [{ name: 'actual shared Gold mass', kind: 'mass', triangles: collect(root, [m.mesh]), sourceFrame: new T.Matrix4() }, { name: 'actual V3 closed Gold palm', kind: 'palm', triangles: collect(root, [ownership.photographedGoldFront, ownership.inferredGoldBack]), sourceFrame: inverseRoot.clone().multiply(palmCarrier.matrixWorld), carrier: palmCarrier }];
    const palmFront = ownership.photographedGoldFront, palmBack = ownership.inferredGoldBack, palmIx = palmFront.geometry.index, frontFrame = inverseRoot.clone().multiply(palmFront.matrixWorld), backFrame = inverseRoot.clone().multiply(palmBack.matrixWorld), palmMid = [];
    for (let k = 0; k < palmIx.count; k += 3)
        palmMid.push(new T.Triangle(...[0, 1, 2].map(j => { const id = palmIx.getX(k + j); return palmFront.getVertexPosition(id, new T.Vector3()).applyMatrix4(frontFrame).add(palmBack.getVertexPosition(id, new T.Vector3()).applyMatrix4(backFrame)).multiplyScalar(.5); })));
    const palmMean = palmMid.reduce((q, t) => q.add(t.getMidpoint(new T.Vector3())), new T.Vector3()).divideScalar(palmMid.length);
    const bindings = [], receipts = [], preservedGeometries = [];
    for (let ordinal = 0; ordinal < 9; ordinal++) {
        const legacy = w.wholeObjects.bindings[ordinal], mesh = legacy.mesh, f = w.wholeFeatherEnvelope.feathers[ordinal], old = mesh.geometry, oldP = old.getAttribute('position'), first = f.ringData.findIndex((r) => !r.hidden), radial = 24;
        if (first < 1 || oldP.count !== f.ringData.length * radial + 2)
            throw Error('Unexpected legacy whole-vane topology');
        const toRoot = new T.Matrix4().compose(new T.Vector3().fromArray(f.rootPoint), legacy.sourceFrame, unit), graft = Array.from({ length: radial }, (_, j) => new T.Vector3().fromBufferAttribute(oldP, first * radial + j).applyMatrix4(toRoot)), center = graft.reduce((s, q) => s.add(q), new T.Vector3()).divideScalar(radial), nextCenter = Array.from({ length: radial }, (_, j) => new T.Vector3().fromBufferAttribute(oldP, (first + 1) * radial + j).applyMatrix4(toRoot)).reduce((s, q) => s.add(q), new T.Vector3()).divideScalar(radial);
        const freeDirection = nextCenter.clone().sub(center).normalize(), rootQuery = center.clone().addScaledVector(freeDirection, -H * .012);
        let nearest;
        for (const surface of surfaces)
            for (let face = 0; face < surface.triangles.length; face++) {
                const point = surface.triangles[face].closestPointToPoint(rootQuery, new T.Vector3()), distance = point.distanceTo(rootQuery);
                if (!nearest || distance < nearest.distance)
                    nearest = { surface, face, point, distance };
            }
        if (!nearest)
            throw Error('Missing actual root support');
        const surface = nearest.surface, normal = surface.triangles[nearest.face].getNormal(new T.Vector3()), radius = H * .0012;
        if (Math.abs(winding(nearest.point.clone().addScaledVector(normal, -radius * 2.5), surface.triangles)) < .5)
            normal.negate();
        let palmInterior;
        if (surface.kind === 'palm') {
            let distance = Infinity;
            for (const t of palmMid) {
                const q = t.closestPointToPoint(rootQuery, new T.Vector3()), d = q.distanceToSquared(rootQuery);
                if (d < distance) {
                    distance = d;
                    palmInterior = q;
                }
            }
        }
        const palmSeed = palmInterior?.clone(), palmInward = palmSeed ? palmMean.clone().sub(palmSeed).setX(0).normalize() : undefined;
        let origin = nearest.point.clone(), rootRing = [], rootWindings = [];
        for (let attempt = 0; attempt < 5; attempt++) {
            if (palmInterior && palmSeed && palmInward) {
                const target = palmSeed.clone().addScaledVector(palmInward, radius * (2.5 + attempt * 2));
                let distance = Infinity;
                for (const t of palmMid) {
                    const q = t.closestPointToPoint(target, new T.Vector3()), d = q.distanceToSquared(target);
                    if (d < distance) {
                        distance = d;
                        palmInterior = q;
                    }
                }
                origin.copy(palmInterior);
            }
            else
                origin.copy(nearest.point).addScaledVector(normal, -radius * (2.5 + attempt * 1.5));
            const direction = center.clone().sub(origin).normalize(), axis = graft[0].clone().sub(center).addScaledVector(direction, -graft[0].clone().sub(center).dot(direction)).normalize(), side = direction.clone().cross(axis).normalize();
            if (side.dot(graft[6].clone().sub(center)) < 0)
                side.negate();
            rootRing = Array.from({ length: radial }, (_, j) => origin.clone().addScaledVector(axis, Math.cos(j / radial * Math.PI * 2) * radius * .65).addScaledVector(side, Math.sin(j / radial * Math.PI * 2) * radius));
            rootWindings = [origin, ...rootRing].map(q => Math.abs(winding(q, surface.triangles)));
            if (rootWindings.every(n => n > .5))
                break;
        }
        if (rootWindings.some(n => n < .5))
            throw Error(`Feather${ordinal} physical root cap outside actual ${surface.name}`);
        const count = 8, positions = [], attributes = Object.fromEntries(Object.entries(old.attributes).filter(([name]) => name !== 'position' && name !== 'normal').map(([name, a]) => [name, { size: a.itemSize, values: [] }])), indices = [], distance = center.distanceTo(origin), endTangent = nextCenter.clone().sub(center).normalize().multiplyScalar(distance * .55), startTangent = center.clone().sub(origin).multiplyScalar(.65);
        const put = (q, oldId) => { positions.push(...q.clone().sub(origin).toArray()); for (const [name, a] of Object.entries(attributes)) {
            const source = old.getAttribute(name);
            for (let c = 0; c < a.size; c++)
                a.values.push(source.array[oldId * a.size + c]);
        } };
        for (let r = 0; r < count; r++) {
            const u = r / count, phase = smooth(u), c = origin.clone().multiplyScalar(2 * u * u * u - 3 * u * u + 1).addScaledVector(startTangent, u * u * u - 2 * u * u + u).addScaledVector(center, -2 * u * u * u + 3 * u * u).addScaledVector(endTangent, u * u * u - u * u), spread = Math.sin(u * Math.PI / 2);
            for (let j = 0; j < radial; j++) {
                const offset = rootRing[j].clone().sub(origin).multiplyScalar(1 - phase).add(graft[j].clone().sub(center).multiplyScalar(spread));
                put(c.clone().add(offset), first * radial + j);
            }
        }
        const oldToNew = new Map();
        for (let id = first * radial; id < oldP.count - 2; id++) {
            oldToNew.set(id, positions.length / 3);
            put(new T.Vector3().fromBufferAttribute(oldP, id).applyMatrix4(toRoot), id);
        }
        const tip = oldP.count - 1;
        oldToNew.set(tip, positions.length / 3);
        put(new T.Vector3().fromBufferAttribute(oldP, tip).applyMatrix4(toRoot), tip);
        for (let r = 0; r < count; r++)
            for (let j = 0; j < radial; j++) {
                const a = r * radial + j, b = r * radial + (j + 1) % radial, c = a + radial, d = b + radial;
                indices.push(a, c, b, b, c, d);
            }
        const oldIx = old.index;
        for (let k = 0; k < oldIx.count; k += 3) {
            const ids = [0, 1, 2].map(j => oldIx.getX(k + j));
            if (ids.every(id => oldToNew.has(id)))
                indices.push(...ids.map(id => oldToNew.get(id)));
        }
        const cap = positions.length / 3;
        put(origin, first * radial);
        for (let j = 0; j < radial; j++)
            indices.push(cap, j, (j + 1) % radial);
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
        for (const [name, a] of Object.entries(attributes))
            geometry.setAttribute(name, new T.Float32BufferAttribute(a.values, a.size));
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        preservedGeometries.push(old);
        mesh.geometry = geometry;
        mesh.position.copy(origin);
        mesh.quaternion.identity();
        mesh.scale.setScalar(1);
        mesh.name = `Curved rooted whole source ${f.kind} ${ordinal}`;
        mesh.userData.sharedWingMassContext = true;
        mesh.userData.curvedFeatherRootPrefix = true;
        let section = 0;
        if (surface.kind === 'mass') {
            const triangle = m.mesh.geometry.index, sectionIds = [0, 1, 2].map(j => m.input.vertexSection[triangle.getX(nearest.face * 3 + j)]);
            section = Math.round(sectionIds.reduce((a, b) => a + b, 0) / 3);
        }
        const sourceFrame = surface.kind === 'mass' ? sectionFrame(m.input.sections[section]) : surface.sourceFrame.clone(), offset = sourceFrame.clone().invert().multiply(new T.Matrix4().makeTranslation(...origin.toArray()));
        bindings.push({ mesh, surface, section, offset, origin, canonicalRootPoint: origin.clone(), sourceFrame: new T.Quaternion(), canonicalGeometry: geometry });
        let positionDelta = 0, uvDelta = 0;
        const newP = geometry.getAttribute('position');
        for (const [oldId, newId] of oldToNew) {
            const expected = new T.Vector3().fromBufferAttribute(oldP, oldId).applyMatrix4(toRoot), actual = new T.Vector3().fromBufferAttribute(newP, newId).add(origin);
            positionDelta = Math.max(positionDelta, actual.distanceTo(expected));
            for (const name of Object.keys(attributes)) {
                const a = old.getAttribute(name), b = geometry.getAttribute(name);
                for (let c = 0; c < a.itemSize; c++)
                    uvDelta = Math.max(uvDelta, Math.abs(a.array[oldId * a.itemSize + c] - b.array[newId * b.itemSize + c]));
            }
        }
        receipts.push({ kind: f.kind, ordinal, units: 'uncalibrated source-model units', oldRoot: f.rootPoint, oldStation: f.rootStation, oldRootToGraft: center.distanceTo(new T.Vector3().fromArray(f.rootPoint)), sourceVisibleGraft: center.toArray(), rootQuery: rootQuery.toArray(), rootQueryProximalOffset: H * .012, newRoot: origin.toArray(), canonicalRootPoint: origin.toArray(), canonicalSourceFrame: [0, 0, 0, 1], rootCarrier: surface.name, section: surface.kind === 'mass' ? section : null, station: surface.kind === 'mass' ? m.input.sections[section].station : null, rootQuerySurfaceDistance: nearest.distance, prefixCenterDistance: distance, minimumRootCapWinding: Math.min(...rootWindings), rootRadius: radius, firstRetainedRing: first, retainedVertices: oldToNew.size, retainedPointPositionDelta: positionDelta, retainedAttributeDelta: uvDelta, vertices: newP.count, triangles: indices.length / 3 });
    }
    const previous = w.update;
    function update(kind, amount) { const result = previous(kind, amount); root.updateWorldMatrix(true, true); const inverse = root.matrixWorld.clone().invert(); for (const b of bindings) {
        const frame = b.surface.kind === 'mass' ? sectionFrame(m.deform.sections[b.section]) : inverse.clone().multiply(b.surface.carrier.matrixWorld), matrix = frame.multiply(b.offset);
        matrix.decompose(b.mesh.position, b.mesh.quaternion, b.mesh.scale);
        if (b.mesh.scale.toArray().some((s) => Math.abs(s - 1) > 1e-9))
            throw Error('Rigid free feather carrier scaled');
        b.mesh.scale.setScalar(1);
        b.mesh.updateMatrix();
    } root.updateWorldMatrix(true, true); return result; }
    update('point', 1);
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", roots: receipts, limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    const clonedLegacyBindings = w.wholeObjects.bindings.map((b, i) => i < 9 ? { ...b, sourceFrame: new T.Quaternion(), canonicalRootPoint: bindings[i].origin.clone(), station: receipts[i].station ?? 1 } : b), clonedFeatherData = w.wholeFeatherEnvelope.feathers.map((f, i) => i < 9 ? { ...f, previousConstructionRootPoint: f.rootPoint, rootPoint: bindings[i].origin.toArray(), canonicalRootPoint: bindings[i].origin.toArray(), sourceFrame: [0, 0, 0, 1], curvedRootPrefix: receipts[i] } : f);
    return { ...w, update, setPose: update, wholeObjects: { ...w.wholeObjects, bindings: clonedLegacyBindings }, wholeFeatherEnvelope: { ...w.wholeFeatherEnvelope, feathers: clonedFeatherData }, curvedFeatherRoots: { receipt, bindings, preservedGeometries } };
}
