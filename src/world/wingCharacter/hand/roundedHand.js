import * as T from 'three';
import { rebuildUpperRootV3 } from "./rootTopology.js";
import { createReferenceHand as createAULControl } from "../legacyWing/goldCarrierHand.js";
import { createPoseFrameCorrection } from "../legacyWing/poseFrameCorrection.js";
import { sourceHandAnchor } from "../palmGeometry/sourceTools.js";
const smooth = (a) => { a = T.MathUtils.clamp(a, 0, 1); return a * a * (3 - 2 * a); };
export function createRetessellatedRootHandV3(bounds, poster, options = {}) {
    if (options.mirror)
        return createAULControl(bounds, poster, options);
    const control = createAULControl(bounds, poster, options), source = control.getGeometryOwnership(), original = source.photographedGoldFront.geometry, sourceP = original.getAttribute('position'), sourceUV = original.getAttribute('uv'), flag = original.getAttribute('sourcePhotoFront'), ix = original.index;
    const positions = [], uv = [], indices = [], idMap = new Map();
    for (let k = 0; k < ix.count; k += 3) {
        const tri = [0, 1, 2].map(j => ix.getX(k + j));
        if (!tri.every(i => flag.getX(i) > .5))
            continue;
        for (const i of tri) {
            const p = new T.Vector3().fromBufferAttribute(sourceP, i), key = p.toArray().join(',');
            if (!idMap.has(key)) {
                idMap.set(key, positions.length / 3);
                positions.push(...p.toArray());
                uv.push(sourceUV.getX(i), sourceUV.getY(i));
            }
            indices.push(idMap.get(key));
        }
    }
    const n = positions.length / 3, edges = new Map();
    for (let k = 0; k < indices.length; k += 3)
        for (let j = 0; j < 3; j++) {
            const a = indices[k + j], b = indices[k + (j + 1) % 3], key = [a, b].sort((x, y) => x - y).join(','), e = edges.get(key);
            if (e)
                e.count++;
            else
                edges.set(key, { a, b, count: 1 });
        }
    const boundary = [...edges.values()].filter(e => e.count === 1), frontG = new T.BufferGeometry();
    frontG.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    frontG.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    frontG.setAttribute('sourcePhotoFront', new T.Float32BufferAttribute(new Array(n).fill(1), 1));
    frontG.setIndex(indices);
    frontG.computeVertexNormals();
    const frontMaterial = new T.MeshStandardMaterial({ map: poster, roughness: .88, emissive: 0xffffff, emissiveMap: poster, emissiveIntensity: .08 });
    const goldMaterial = new T.MeshStandardMaterial({ color: 0xe6b43b, roughness: .9 });
    const front = new T.Mesh(frontG, frontMaterial);
    front.name = 'VPH observed three Gold curls with short dark tips';
    const backP = [], backUV = [], backIx = [], minimum = .009, maxExtra = .043;
    for (let i = 0; i < n; i++) {
        const p = new T.Vector3().fromArray(positions, i * 3);
        let d = Infinity;
        for (const e of boundary) {
            const a = new T.Vector3().fromArray(positions, e.a * 3), b = new T.Vector3().fromArray(positions, e.b * 3), v = new T.Vector2(b.y - a.y, b.z - a.z), q = new T.Vector2(p.y - a.y, p.z - a.z), t = T.MathUtils.clamp(q.dot(v) / v.lengthSq(), 0, 1);
            d = Math.min(d, q.addScaledVector(v, -t).length());
        }
        const thickness = minimum + maxExtra * Math.sin(Math.PI / 2 * T.MathUtils.clamp(d / .038, 0, 1));
        backP.push(p.x - thickness, p.y, p.z);
        backUV.push(.855, .45);
    }
    backP.push(...positions);
    backUV.push(...uv);
    for (let k = 0; k < indices.length; k += 3)
        backIx.push(indices[k + 2], indices[k + 1], indices[k]);
    for (const e of boundary) {
        backIx.push(n + e.a, e.a, n + e.b, n + e.b, e.a, e.b);
    }
    const backG = new T.BufferGeometry();
    backG.setAttribute('position', new T.Float32BufferAttribute(backP, 3));
    backG.setAttribute('uv', new T.Float32BufferAttribute(backUV, 2));
    backG.setIndex(backIx);
    backG.computeVertexNormals();
    const back = new T.Mesh(backG, goldMaterial);
    back.name = 'VPH closed convex Gold dorsal cushion and continuous curl rim';
    const group = new T.Group();
    group.name = 'VPH contiguous closed Gold palm with two compact articulated brown forms';
    group.add(front, back);
    function goldJoint(y, z) { for (let k = 0; k < indices.length; k += 3) {
        const ids = indices.slice(k, k + 3), v = ids.map(i => new T.Vector3().fromArray(positions, i * 3)), [a, b, c] = v, d = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y);
        if (Math.abs(d) < 1e-14)
            continue;
        const u = ((y - a.y) * (c.z - a.z) - (z - a.z) * (c.y - a.y)) / d, t = ((b.y - a.y) * (z - a.z) - (b.z - a.z) * (y - a.y)) / d;
        if (Math.min(u, t, 1 - u - t) < -1e-6)
            continue;
        const f = a.x * (1 - u - t) + b.x * u + c.x * t, bx = ids.reduce((s, id, j) => s + backP[id * 3] * [1 - u - t, u, t][j], 0);
        return new T.Vector3(bx + .18 * (f - bx), y, z);
    } throw Error('New articulated Gold joint station falls outside actual palm volume'); }
    const records = source.observedBrown.map((mesh, branch) => {
        const oldLoop = control.semanticOpenings[branch].rootLoops[0].map(p => p.clone()), repair = branch === 0 ? rebuildUpperRootV3(mesh.geometry, oldLoop) : null, g = repair?.geometry ?? mesh.geometry.clone(), p = g.getAttribute('position'), loop = repair?.loop ?? oldLoop, pivot = loop.reduce((p, v) => p.add(v), new T.Vector3()).divideScalar(loop.length), originalPivot = oldLoop.reduce((p, v) => p.add(v), new T.Vector3()).divideScalar(oldLoop.length), body = new T.Mesh(g, frontMaterial), sourcePos = Float32Array.from(p.array), normal = Float32Array.from(g.getAttribute('normal').array), axis = control.goldPlan.digits[branch].bodyAxis.clone(), desired = new T.Vector3(branch === 0 ? -.64 : -.82, branch === 0 ? -.10 : -.12, branch === 0 ? -.76 : -.56).normalize(), restQ = new T.Quaternion().setFromUnitVectors(axis, desired), anchor = goldJoint(originalPivot.y - .014, originalPivot.z - (branch === 0 ? .044 : .030)), rings = 12, cp = [], ci = [], cu = [];
        for (let r = 0; r <= rings; r++)
            for (let j = 0; j < loop.length; j++) {
                cp.push(0, 0, 0);
                cu.push(.855, .45);
                if (r < rings) {
                    const a = r * loop.length + j, b = r * loop.length + (j + 1) % loop.length, c = a + loop.length, d = b + loop.length;
                    ci.push(a, b, c, b, d, c);
                }
            }
        const cap = cp.length / 3;
        cp.push(...anchor.toArray());
        cu.push(.855, .45);
        for (let j = 0; j < loop.length; j++)
            ci.push(cap, (j + 1) % loop.length, j);
        const collarG = new T.BufferGeometry();
        collarG.setAttribute('position', new T.Float32BufferAttribute(cp, 3));
        collarG.setAttribute('uv', new T.Float32BufferAttribute(cu, 2));
        collarG.setIndex(ci);
        const collar = new T.Mesh(collarG, goldMaterial);
        body.name = branch === 0 ? 'VPH source upper brown form' : 'VPH source side brown form';
        collar.name = 'VPH rooted compact Gold-to-brown proximal collar ' + branch;
        group.add(body, collar);
        return { branch, body, sourcePos, normal, pivot, loop, restQ, anchor, rings, collar, axis, repair: repair?.metadata ?? null };
    });
    const correction = createPoseFrameCorrection(group, control.goldPlan.wristQ), diagnostics = { kind: 'volumetric-palm-hand-v3-retessellated-root', sourcePhotoTriangles: indices.length / 3, observedFrontVertices: n, boundaryEdges: boundary.length, closedGold: true, backThickness: [minimum, minimum + maxExtra], limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." };
    function setPoseState(state) {
        const a = state.mode === 'rest' ? 0 : T.MathUtils.clamp(state.phase, 0, 1), blend = smooth(a);
        for (const rec of records) {
            let endpoint = new T.Quaternion();
            if (state.mode === 'stretch')
                endpoint.setFromAxisAngle(new T.Vector3(1, 0, 0), rec.branch === 0 ? -.20 : .18);
            if (state.mode === 'crossed')
                endpoint.copy(rec.restQ).premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), rec.branch === 0 ? .10 : -.10));
            const q = rec.restQ.clone().slerp(endpoint, blend), p = rec.body.geometry.getAttribute('position'), normal = rec.body.geometry.getAttribute('normal');
            if (state.mode === 'point' && a === 1) {
                p.array.set(rec.sourcePos);
                normal.array.set(rec.normal);
            }
            else
                for (let i = 0; i < p.count; i++) {
                    const v = new T.Vector3().fromArray(rec.sourcePos, i * 3).sub(rec.anchor).applyQuaternion(q).add(rec.anchor), nn = new T.Vector3().fromArray(rec.normal, i * 3).applyQuaternion(q);
                    p.setXYZ(i, v.x, v.y, v.z);
                    normal.setXYZ(i, nn.x, nn.y, nn.z);
                }
            p.needsUpdate = true;
            normal.needsUpdate = true;
            rec.body.geometry.computeBoundingSphere();
            rec.body.geometry.computeBoundingBox();
            const cp = rec.collar.geometry.getAttribute('position');
            for (let r = 0; r <= rec.rings; r++) {
                const u = r / rec.rings, s = smooth(u), end = rec.pivot.clone().sub(rec.anchor).applyQuaternion(q).add(rec.anchor), center = rec.anchor.clone().lerp(end, s), rotation = new T.Quaternion().slerp(q, s);
                for (let j = 0; j < rec.loop.length; j++) {
                    const v = r === rec.rings ? rec.loop[j].clone().sub(rec.anchor).applyQuaternion(q).add(rec.anchor) : rec.branch === 0 ? rec.loop[j].clone().sub(rec.pivot).multiplyScalar(.72 + .28 * s).add(rec.anchor.clone().lerp(rec.pivot, s)).sub(rec.anchor).applyQuaternion(q).add(rec.anchor) : r === rec.rings ? rec.loop[j].clone().sub(rec.anchor).applyQuaternion(q).add(rec.anchor) : rec.loop[j].clone().sub(rec.pivot).multiplyScalar(.72 + .28 * s).applyQuaternion(rotation).add(center);
                    cp.setXYZ(r * rec.loop.length + j, v.x, v.y, v.z);
                }
            }
            cp.needsUpdate = true;
            rec.collar.geometry.computeVertexNormals();
            rec.collar.geometry.computeBoundingSphere();
            rec.collar.geometry.computeBoundingBox();
        }
        diagnostics.frameCorrection = correction.apply(a, state.parentRestSource);
        diagnostics.mode = state.mode;
        diagnostics.fullGesturePhase = a;
        diagnostics.graspAmount = state.graspAmount ?? 0;
        diagnostics.curl = state.curl ?? 0;
        diagnostics.legacyClosure = undefined;
        group.updateWorldMatrix(true, true);
    }
    const setSourceProgress = (phase) => setPoseState({ mode: 'point', phase });
    setSourceProgress(1);
    const rawAUd = { base: { retainedMesh: front } };
    return { group, sourceAnchor: sourceHandAnchor(bounds), getPalmCarrier: () => group, getSourceGoldFront: () => front, getGeometryOwnership: () => ({ photographedGoldFront: front, inferredGoldBack: back, collateralGold: [], observedBrown: records.map(r => r.body), inferredRoots: records.map(r => r.collar) }), setPoseState, setSourceProgress, setRestProgress: (a) => setSourceProgress(1 - a), setRelaxedFingers: (a) => setSourceProgress(1 - a), setFingerPose: (kind, a = 1) => { if (kind === 'relaxed')
            setPoseState({ mode: 'rest', phase: 0 });
        else if (kind === 'source')
            setSourceProgress(a);
        else
            throw Error('Volumetric hand requires paired full mode/phase pose dispatch'); }, setCurl: (_a) => { }, getWorldBounds: (box = new T.Box3()) => box.setFromObject(group), diagnostics, rawAUd, sourceGold: front, volumeBack: back, records, sourceControl: control, jointSource: records.map(r => r.anchor.toArray()), dispose() { frontG.dispose(); backG.dispose(); for (const r of records) {
            r.body.geometry.dispose();
            r.collar.geometry.dispose();
        } frontMaterial.dispose(); goldMaterial.dispose(); } };
}
