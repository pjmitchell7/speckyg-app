import * as T from 'three';
import { createPoseFrameCorrection } from "./poseFrameCorrection.js";
import { buildSharedNativeRayPoint } from "../palmGeometry/sharedRayEdges.js";
import { sourceHandAnchor } from "../palmGeometry/sourceTools.js";
import { createReferenceHand as farControl } from "../hand/legacyHand.js";
import { buildUpperOwnership } from "./upperOwnership.js";
import { buildUpperRootOpening } from "./upperRootOpening.js";
import { buildUpperRootCage } from "./upperRootCage.js";
import { buildGoldCarrierPlan } from "./goldCarrierPlan.js";
export function createReferenceHand(bounds, texture, options = {}) {
    if (options.mirror)
        return farControl(bounds, texture, options);
    const raw = buildSharedNativeRayPoint(bounds, texture), ownership = [0, 1].map(i => buildUpperOwnership(bounds, raw, i)), openings = [0, 1].map(i => buildUpperRootOpening(bounds, raw, i)), plan = buildGoldCarrierPlan(bounds, raw, openings), roots = plan.digits.map((d, i) => buildUpperRootCage(raw, openings[i], d)), group = raw.group, records = openings.map((o, i) => { group.remove(raw.parts[i].routeMesh, raw.parts[i].terminalMesh); o.bodyMesh.name = i === 0 ? 'AUk observed upper brown body' : 'AUk observed side brown body'; ownership[i].collateralMesh.name = i === 0 ? 'AUk upper collateral Gold/covert source control' : 'AUk side collateral Gold/curled-lobe source control'; roots[i].mesh.name = i === 0 ? 'AUk upper inferred proximal root' : 'AUk side inferred proximal root'; group.add(o.bodyMesh, ownership[i].collateralMesh, roots[i].mesh); return { mesh: o.bodyMesh, position: new Float32Array(o.bodyMesh.geometry.getAttribute('position').array), normal: new Float32Array(o.bodyMesh.geometry.getAttribute('normal').array) }; });
    group.name = 'AUL pose-aware Gold carrier with two explicit brown bodies';
    const diagnostics = { pointAmount: 1, closure: 0, plan: plan.metadata, roots: roots.map(r => r.metadata), limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." };
    group.userData.aulDiagnostics = diagnostics;
    const frameCorrection = createPoseFrameCorrection(group, plan.wristQ);
    function setPoseState(state) { const p = state.mode === 'rest' ? 0 : T.MathUtils.clamp(state.phase, 0, 1), closure = 1 - T.MathUtils.smoothstep(p, .65, 1), states = plan.digits.map(d => d.pose(closure)); for (let k = 0; k < 2; k++) {
        const rec = records[k], g = rec.mesh.geometry, pos = g.getAttribute('position'), n = g.getAttribute('normal'), d = plan.digits[k], s = states[k];
        if (closure === 0) {
            pos.array.set(rec.position);
            n.array.set(rec.normal);
        }
        else
            for (let i = 0; i < pos.count; i++) {
                const v = new T.Vector3().fromArray(rec.position, i * 3).sub(d.J).applyQuaternion(s.body).add(s.joint), nn = new T.Vector3().fromArray(rec.normal, i * 3).applyQuaternion(s.body);
                pos.setXYZ(i, v.x, v.y, v.z);
                n.setXYZ(i, nn.x, nn.y, nn.z);
            }
        pos.needsUpdate = true;
        n.needsUpdate = true;
        g.computeBoundingBox();
        g.computeBoundingSphere();
        roots[k].update(s, closure);
    } diagnostics.frameCorrection = frameCorrection.apply(p, state.parentRestSource); group.updateWorldMatrix(true, true); diagnostics.mode = state.mode; diagnostics.fullGesturePhase = p; diagnostics.pointAmount = state.mode === 'point' ? p : null; diagnostics.graspAmount = state.graspAmount ?? 0; diagnostics.curl = state.curl ?? 0; diagnostics.closure = closure; diagnostics.current = states.map((s, k) => ({ branch: k, joint: s.joint.toArray(), attachment: s.attachment.toArray(), bodyQ: s.body.toArray(), proxQ: s.prox.toArray(), tip: plan.digits[k].tip.clone().sub(plan.digits[k].J).applyQuaternion(s.body).add(s.joint).toArray() })); }
    const setSourceProgress = (p) => setPoseState({ mode: 'point', phase: p });
    const getWorldBounds = (box = new T.Box3()) => { box.makeEmpty(); group.updateWorldMatrix(true, true); group.traverse(o => { if (o instanceof T.Mesh) {
        const p = o.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++)
            box.expandByPoint(new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld));
    } }); return box; };
    setSourceProgress(1);
    return { group, sourceAnchor: sourceHandAnchor(bounds), getPalmCarrier: () => group, getGeometryOwnership: () => ({ photographedGoldFront: raw.base.retainedMesh, inferredGoldBack: raw.base.backMesh, collateralGold: ownership.map(o => o.collateralMesh), observedBrown: openings.map(o => o.bodyMesh), inferredRoots: roots.map(r => r.mesh) }), getAttachmentLandmarks: () => ({ space: 'Palm-carrier local SourcePoint wrist origin', sourceAnchor: sourceHandAnchor(bounds).toArray(), goldFrame: plan.metadata.goldSelection, brown: plan.digits.map((d, k) => ({ branch: k, portal: d.P.toArray(), opening: d.B.toArray(), joint: d.J.toArray(), openingLoop: openings[k].rootLoops[0].map((p) => p.toArray()) })), goldLobeBases: plan.inward.measured.gold.map((v) => ({ name: v.name, native: v.rootNative, point: v.knuckle.toArray(), growth: v.growth.toArray() })), limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." }), setPoseState, setSourceProgress, setRestProgress: (a) => setSourceProgress(1 - a), setRelaxedFingers: (a) => setSourceProgress(1 - a), setFingerPose: (kind, a = 1) => { if (kind === 'relaxed')
            setPoseState({ mode: 'rest', phase: 0 });
        else if (kind === 'source')
            setPoseState({ mode: 'point', phase: a });
        else
            throw Error('Pose-aware hand needs full setPoseState mode/phase; scaled grasp or spread amount is not gesture phase. Use the paired AUL wing factory.'); }, setCurl: (a) => { diagnostics.legacyCurlIgnored = a; }, getWorldBounds, diagnostics, rawAUd: raw, semanticOwnership: ownership, semanticOpenings: openings, goldPlan: plan, relaxedPlan: plan, rootCages: roots, bodySources: records };
}
