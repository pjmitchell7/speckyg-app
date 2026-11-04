import * as T from 'three';
const smooth = (x) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export function installAnchoredBrownPathsV2(hand) {
    if (!hand.records?.length || hand.records.length !== 2)
        throw Error('Actual V3 near hand records required');
    const previous = hand.setPoseState;
    previous({ mode: 'point', phase: 1 });
    const restDirections = [new T.Vector3(-.65, -.55, -.52).normalize(), new T.Vector3(-.65, .70, -.30).normalize()], waypointDirections = [new T.Vector3(-.80, -.50, .30).normalize(), new T.Vector3(-.80, .55, .20).normalize()];
    const records = hand.records.map((rec, i) => ({ rec, rest: new T.Quaternion().setFromUnitVectors(rec.axis, restDirections[i]), waypoint: new T.Quaternion().setFromUnitVectors(rec.axis, waypointDirections[i]), collarPositions: Float32Array.from(rec.collar.geometry.getAttribute('position').array), collarNormals: Float32Array.from(rec.collar.geometry.getAttribute('normal').array) }));
    const quaternions = [new T.Quaternion(), new T.Quaternion()];
    function branchQ(r, phase, mode) {
        if (mode === 'rest' || mode === 'crossed')
            return r.rest.clone();
        if (phase === 1)
            return new T.Quaternion();
        if (phase === 0)
            return r.rest.clone();
        const t = smooth(phase), end = new T.Quaternion(), a = r.rest.clone().slerp(r.waypoint, t), b = r.waypoint.clone().slerp(end, t);
        return a.slerp(b, t);
    }
    function apply(state) {
        const phase = state.mode === 'rest' ? 0 : T.MathUtils.clamp(state.phase, 0, 1);
        for (const [i, r] of records.entries()) {
            const q = branchQ(r, phase, state.mode), rec = r.rec;
            quaternions[i].copy(q);
            for (const [mesh, source, normals] of [[rec.body, rec.sourcePos, rec.normal], [rec.collar, r.collarPositions, r.collarNormals]]) {
                const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.getAttribute('normal');
                if (state.mode === 'point' && phase === 1 || state.mode === 'stretch' && phase === 1) {
                    p.array.set(source);
                    n.array.set(normals);
                }
                else
                    for (let j = 0; j < p.count; j++) {
                        const v = new T.Vector3().fromArray(source, j * 3).sub(rec.anchor).applyQuaternion(q).add(rec.anchor), nn = new T.Vector3().fromArray(normals, j * 3).applyQuaternion(q);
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
        Object.assign(hand.diagnostics, { anchoredBrownPaths: { mode: state.mode, phase, quaternions: quaternions.map(q => q.toArray()), scope: "Reference-derived runtime geometry with inferred hidden anatomy." } });
    }
    hand.setPoseState = (state) => { previous(state); apply(state); };
    hand.setSourceProgress = (phase) => hand.setPoseState({ mode: 'point', phase });
    hand.setRestProgress = (amount) => hand.setSourceProgress(1 - amount);
    hand.setRelaxedFingers = hand.setRestProgress;
    hand.setFingerPose = (kind, amount = 1) => { if (kind === 'relaxed')
        hand.setPoseState({ mode: 'rest', phase: 0 });
    else if (kind === 'source')
        hand.setSourceProgress(amount);
    else
        throw Error('Actual full mode/phase dispatch required'); };
    hand.setPoseState({ mode: 'point', phase: 1 });
    return { apply, setPoseState: hand.setPoseState, quaternions, records, receipt: { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", sourceAxes: records.map(r => r.rec.axis.toArray()), anchors: records.map(r => r.rec.anchor.toArray()), restDirections: restDirections.map(v => v.toArray()), waypointDirections: waypointDirections.map(v => v.toArray()), point: 'Exact original source arrays; Stretch endpoint also Source-shaped hand.', limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] } };
}
