import * as T from 'three';
import { originalToIsolated, isolatedToOriginal } from "../palmGeometry/sourceTools.js";
import { buildGoldMaterialOwnership } from "../materials/goldBackingMaterial.js";
import { createFeatherGoldMaterial } from "./featherGoldMaterial.js";
const smooth = (u) => { u = T.MathUtils.clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export function addShoulderGoldPlumes(root, w, bounds, texture) {
    w.update('point', 1);
    root.updateWorldMatrix(true, true);
    const m = w.sharedMass, H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, poster = texture.userData.originalArtwork ?? texture, physical = (x, y, depth) => { const [u, v] = originalToIsolated(x, y); return new T.Vector3(depth, bounds.min.y + u / 984 * B, bounds.min.z + (1573 - v) / 1561 * H); }, native = (q) => isolatedToOriginal((q.y - bounds.min.y) / B * 984, 1573 - (q.z - bounds.min.z) / H * 1561), core = m.mesh.geometry, ix = core.index, triangles = Array.from({ length: ix.count / 3 }, (_, f) => new T.Triangle(...[0, 1, 2].map(j => m.mesh.getVertexPosition(ix.getX(f * 3 + j), new T.Vector3()))));
    const sourceOccluders = [...m.interfaceInput.sourceOccluders, ...triangles.map(positions => ({ positions: [positions.a, positions.b, positions.c], role: 'actualNarrowTissueCore' }))], bindings = [], records = [];
    const rootInverse = root.matrixWorld.clone().invert();
    root.traverse(o => { if (!(o instanceof T.Mesh) || o.name !== 'Fitted closed source-fabric torso lining')
        return; const index = o.geometry.index, frame = rootInverse.clone().multiply(o.matrixWorld); for (let k = 0; k < index.count; k += 3)
        sourceOccluders.push({ positions: [0, 1, 2].map(j => o.getVertexPosition(index.getX(k + j), new T.Vector3()).applyMatrix4(frame)), role: 'actualTorsoLining' }); });
    const specs = [{ section: 4, tip: [194, 341], width: 11.5 }, { section: 10, tip: [171, 356], width: 10.5 }, { section: 17, tip: [160, 376], width: 10 }, { section: 25, tip: [147, 397], width: 9.5 }, { section: 33, tip: [139, 421], width: 9 }, { section: 41, tip: [139, 447], width: 8.5 }, { section: 49, tip: [145, 471], width: 8 }, { section: 57, tip: [155, 491], width: 7.5 }, { section: 64, tip: [167, 507], width: 7 }];
    for (const [i, spec] of specs.entries()) {
        const section = m.input.sections[spec.section], ring = Array.from({ length: 40 }, (_, j) => new T.Vector3().fromBufferAttribute(core.getAttribute('position'), spec.section * 40 + j));
        let front = 0;
        for (let j = 1; j < 40; j++)
            if (ring[j].x > ring[front].x)
                front = j;
        const surface = ring[front].clone().lerp(ring[(front + 1) % 40], .5), inward = section.center.clone().sub(surface).normalize(), origin = surface.clone().addScaledVector(inward, H * .0018), hit = { q: surface, section: spec.section, face: null }, s = section, start = native(origin), direction = new T.Vector2(spec.tip[0] - start[0], spec.tip[1] - start[1]), perp = new T.Vector2(direction.y, -direction.x).normalize(), sourceRotation = s.rotation.clone(), inverse = sourceRotation.clone().invert(), positions = [], uv = [], units = [], facing = [], safe = [], indices = [], rings = 32, sides = 16;
        for (let r = 0; r < rings; r++) {
            const t = r / rings, rootBlend = smooth(t / .16), cx = T.MathUtils.lerp(start[0], spec.tip[0], t) + 2.2 * Math.sin(Math.PI * t), cy = T.MathUtils.lerp(start[1], spec.tip[1], t), half = T.MathUtils.lerp(.28, spec.width * Math.pow(Math.sin(Math.PI * t), .70), rootBlend), depth = origin.x + H * (.007 * rootBlend + .003 * Math.sin(Math.PI * t)), thickness = H * (.0004 + .00115 * Math.sin(Math.PI * t));
            for (let j = 0; j < sides; j++) {
                const a = j / sides * Math.PI * 2, lateral = Math.sin(a) * half * (Math.sin(a) > 0 ? 1 : .84), x = cx + perp.x * lateral, y = cy + perp.y * lateral, q = physical(x, y, depth + Math.cos(a) * thickness);
                positions.push(...q.toArray());
                uv.push(x / 473, 1 - y / 743);
                units.push(Math.sin(a), t);
                facing.push(smooth((Math.cos(a) + .1) / .5));
                safe.push((235 + 26 * (Math.sin(a) * .5 + .5)) / 473, 1 - (306 + 25 * t) / 743);
                if (r < rings - 1) {
                    const a = r * sides + j, b = r * sides + (j + 1) % sides, c = a + sides, d = b + sides;
                    indices.push(a, c, b, b, c, d);
                }
            }
        }
        const cap = positions.length / 3;
        positions.push(...origin.toArray());
        uv.push(start[0] / 473, 1 - start[1] / 743);
        units.push(0, 0);
        facing.push(0);
        safe.push(248 / 473, 1 - 306 / 743);
        const tipId = positions.length / 3, tip = physical(spec.tip[0], spec.tip[1], origin.x + H * .007);
        positions.push(...tip.toArray());
        uv.push(spec.tip[0] / 473, 1 - spec.tip[1] / 743);
        units.push(0, 1);
        facing.push(1);
        safe.push(248 / 473, 1 - 331 / 743);
        for (let j = 0; j < sides; j++)
            indices.push(cap, j, (j + 1) % sides, tipId, (rings - 1) * sides + (j + 1) % sides, (rings - 1) * sides + j);
        const geo = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(positions, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv, 2)).setAttribute('speckyNativeUv', new T.Float32BufferAttribute(uv, 2)).setAttribute('featherUnit', new T.Float32BufferAttribute(units, 2)).setAttribute('sourceFacing', new T.Float32BufferAttribute(facing, 1)).setIndex(indices), ownership = buildGoldMaterialOwnership(bounds, geo, sourceOccluders, new Int32Array(positions.length / 3), [{ station: i / 4, center: origin, rotation: sourceRotation, halfWidth: .02 }]);
        geo.userData.goldMaterialOwnership = ownership;
        geo.setAttribute('inferredGoldUv', new T.Float32BufferAttribute(safe, 2));
        const gp = geo.getAttribute('position');
        for (let j = 0; j < gp.count; j++) {
            const q = new T.Vector3().fromBufferAttribute(gp, j).sub(origin).applyQuaternion(inverse);
            gp.setXYZ(j, ...q.toArray());
        }
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        const material = createFeatherGoldMaterial(poster, geo), mesh = new T.Mesh(geo, material);
        mesh.name = 'Anatomical Gold shoulder plume ' + i;
        mesh.userData.sharedWingMassContext = true;
        mesh.userData.anatomicalShoulderPlume = true;
        mesh.position.copy(origin);
        mesh.quaternion.copy(sourceRotation);
        root.add(mesh);
        bindings.push({ mesh, section: hit.section, offset: origin.clone().sub(s.center).applyQuaternion(inverse), sourceRotation, sourceRoot: origin.clone(), tip: tip.clone() });
        records.push({ i, section: hit.section, rootNative: start, tipNative: spec.tip, maximumHalfWidthPixels: spec.width, root: origin.toArray(), rootSurface: hit.q.toArray(), sourceRootInset: H * .0018, depthCamberMax: H * .01, vertices: gp.count, triangles: indices.length / 3, ownership: ownership.receipt });
    }
    const previous = w.update;
    previous('rest', 0);
    for (const b of bindings)
        b.coreRestRotation = m.deform.sections[b.section].rotation.clone();
    for (const [i, b] of bindings.entries()) {
        const normal = new T.Vector3(1, 0, 0).applyQuaternion(b.sourceRotation.clone().invert()), shaft = b.tip.clone().sub(b.sourceRoot).applyQuaternion(b.sourceRotation.clone().invert());
        shaft.addScaledVector(normal, -shaft.dot(normal)).normalize();
        const localInverse = new T.Matrix4().makeBasis(normal, shaft, normal.clone().cross(shaft)).invert(), target = (axis) => { const n = new T.Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(n, axis, n.clone().cross(axis)).multiply(localInverse)); }, out = .72 + .02 * i;
        b.openRotation = target(new T.Vector3(.18, -out, -Math.sqrt(1 - out * out)).normalize());
        b.restRotation = target(new T.Vector3(.10, -.04, -1).normalize());
    }
    function update(kind, amount) { const result = previous(kind, amount), phase = smooth(amount); for (const b of bindings) {
        const s = m.deform.sections[b.section];
        b.mesh.position.copy(s.center).add(b.offset.clone().applyQuaternion(s.rotation));
        if (kind === 'rest' || amount === 0)
            b.mesh.quaternion.copy(b.restRotation);
        else if (kind === 'stretch')
            b.mesh.quaternion.slerpQuaternions(b.restRotation, b.openRotation, phase);
        else if (kind === 'point')
            b.mesh.quaternion.slerpQuaternions(b.restRotation, b.sourceRotation, phase);
        else
            b.mesh.quaternion.copy(s.rotation).multiply(b.coreRestRotation.clone().invert()).multiply(b.restRotation);
        b.mesh.updateMatrix();
    } root.updateWorldMatrix(true, true); return result; }
    update('point', 1);
    return { ...w, update, setPose: update, shoulderGoldPlumes: { bindings, records, scope: "Reference-derived runtime geometry with inferred hidden anatomy." } };
}
