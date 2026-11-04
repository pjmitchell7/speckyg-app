import * as T from 'three';
const smooth = (x) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export function installCrossFingerSettle(root, w) {
    const near = w.handles.find((h) => h.sign < 0), far = w.handles.find((h) => h.sign > 0), hand = near.hand, previous = hand.setPoseState;
    w.update('point', 1);
    root.updateMatrixWorld(true);
    const source = hand.records.map((r) => ({ rec: r, collarPositions: Float32Array.from(r.collar.geometry.getAttribute('position').array), collarNormals: Float32Array.from(r.collar.geometry.getAttribute('normal').array) }));
    w.update('crossed', 1);
    root.updateMatrixWorld(true);
    far.mesh.skeleton?.update();
    const inv = root.matrixWorld.clone().invert(), handToRoot = inv.clone().multiply(hand.group.matrixWorld), rotation = new T.Quaternion().setFromRotationMatrix(handToRoot), inverseRotation = rotation.clone().invert(), rootPoint = (o) => o.getWorldPosition(new T.Vector3()).applyMatrix4(inv), farElbow = rootPoint(far.elbow), farWrist = rootPoint(far.socket), axis = farWrist.clone().sub(farElbow).normalize(), rootRayDirection = new T.Vector3(-1, 0, 0).transformDirection(root.matrixWorld), records = [];
    for (const [i, s] of source.entries()) {
        const rec = s.rec, anchor = rec.anchor.clone().applyMatrix4(handToRoot);
        let tip = new T.Vector3(), maximum = -Infinity, tipId = 0;
        for (let j = 0; j < rec.sourcePos.length / 3; j++) {
            const p = new T.Vector3().fromArray(rec.sourcePos, j * 3), d = p.clone().sub(rec.anchor).dot(rec.axis);
            if (d > maximum) {
                maximum = d;
                tip.copy(p);
                tipId = j;
            }
        }
        const sourceTipDirection = tip.clone().sub(rec.anchor).normalize(), tipLength = tip.distanceTo(rec.anchor), guideFraction = i === 0 ? .45 : .85, guide = farElbow.clone().lerp(farWrist, guideFraction), ray = new T.Raycaster(new T.Vector3(3, guide.y, guide.z).applyMatrix4(root.matrixWorld), rootRayDirection), hits = ray.intersectObject(far.mesh, false), surface = hits[0] ? hits[0].point.clone().applyMatrix4(inv) : null;
        if (surface)
            guide.x = Math.max(guide.x, surface.x);
        guide.x += .003;
        const targetRootDirection = guide.clone().sub(anchor).normalize(), targetLocalDirection = targetRootDirection.clone().applyQuaternion(inverseRotation), target = new T.Quaternion().setFromUnitVectors(sourceTipDirection, targetLocalDirection), rest = w.anchoredBrownPaths.records[i].rest.clone();
        records.push({ ...s, rest, target, sourceTipDirection, tipLength, tipId, guideFraction, guide: guide.toArray(), guideSurface: surface?.toArray() ?? null, anchorRoot: anchor.toArray(), targetRootDirection: targetRootDirection.toArray(), targetLocalDirection: targetLocalDirection.toArray(), endpointTip: anchor.clone().addScaledVector(targetRootDirection, tipLength).toArray() });
    }
    const quaternions = [new T.Quaternion(), new T.Quaternion()];
    function apply(state) {
        if (state.mode !== 'crossed')
            return;
        const a = T.MathUtils.clamp(state.phase, 0, 1), t = smooth(a);
        for (const [i, r] of records.entries()) {
            const q = r.rest.clone().slerp(r.target, t);
            quaternions[i].copy(q);
            const rec = r.rec;
            for (const [mesh, positions, normals] of [[rec.body, rec.sourcePos, rec.normal], [rec.collar, r.collarPositions, r.collarNormals]]) {
                const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('normal');
                for (let j = 0; j < p.count; j++) {
                    const v = new T.Vector3().fromArray(positions, j * 3).sub(rec.anchor).applyQuaternion(q).add(rec.anchor), nn = new T.Vector3().fromArray(normals, j * 3).applyQuaternion(q);
                    p.setXYZ(j, v.x, v.y, v.z);
                    n.setXYZ(j, nn.x, nn.y, nn.z);
                }
                p.needsUpdate = true;
                n.needsUpdate = true;
                mesh.geometry.computeBoundingBox();
                mesh.geometry.computeBoundingSphere();
            }
        }
        hand.group.updateWorldMatrix(true, true);
        Object.assign(hand.diagnostics, { crossFingerSettle: { phase: a, quaternions: quaternions.map(q => q.toArray()), rule: "Reference-derived runtime geometry with inferred hidden anatomy." } });
    }
    hand.setPoseState = (state) => { previous(state); apply(state); };
    w.update('point', 1);
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", farElbow: farElbow.toArray(), farWrist: farWrist.toArray(), farForearmAxis: axis.toArray(), endpointHandToRoot: handToRoot.toArray(), records: records.map(r => ({ branch: r.rec.branch, anchorLocal: r.rec.anchor.toArray(), anchorRoot: r.anchorRoot, sourceTipDirection: r.sourceTipDirection.toArray(), tipLength: r.tipLength, tipVertex: r.tipId, guideFraction: r.guideFraction, guide: r.guide, guideSurface: r.guideSurface, targetRootDirection: r.targetRootDirection, targetLocalDirection: r.targetLocalDirection, endpointTip: r.endpointTip })), limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    return { apply, records, quaternions, receipt };
}
