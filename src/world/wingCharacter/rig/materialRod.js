import * as T from 'three';
import { createDepthPreservingCrossRig } from "./depthPreservingCrossRig.js";
const smooth = (a) => { a = T.MathUtils.clamp(a, 0, 1); return a * a * (3 - 2 * a); };
const frame = (c, q) => new T.Matrix4().compose(c, q, new T.Vector3(1, 1, 1));
export function createIndependentWristJointRod(input, root, carriers, captured) {
    const sourceFrames = Object.fromEntries(Object.entries(captured).map(([k, m]) => [k, m.clone()]));
    sourceFrames.shoulder.setPosition(input.anchors.shoulder);
    const socket = input.wristSocket;
    if (!socket)
        throw Error('ExplicitembeddedWristgeometryrequired');
    sourceFrames.carpal.setPosition(socket.joint);
    const n = input.sections.length, cut = input.sections.findIndex(s => s.station >= .78), src = input.sections.map(s => s.center), h = src.slice(1, cut + 1).map((p, i) => p.distanceTo(src[i])), edges = h.map((v, i) => src[i + 1].clone().sub(src[i]).divideScalar(v)), geometry = input.geometry.clone(), canonical = Float32Array.from(geometry.getAttribute('position').array), normal = Float32Array.from(geometry.getAttribute('normal').array), A = input.anchors.shoulder;
    const old = createDepthPreservingCrossRig(root, carriers, sourceFrames, input.anchors.palm, { shoulder: input.sections[0].rotation, elbow: input.sections[40].rotation, carpal: input.sections[70].rotation }), rest = old.state('rest', 0).palette.palm, restQ = new T.Quaternion().setFromRotationMatrix(rest), openAxis = new T.Vector3(.26, -.96, -.10).normalize(), restEdges = edges.map(e => e.clone().applyQuaternion(restQ)), turns = restEdges.map(e => new T.Quaternion().setFromUnitVectors(e, openAxis)), sourceTangents = src.map((p, i) => src[Math.min(cut, i + 1)].clone().sub(src[Math.max(0, i - 1)]).normalize());
    function calibration(axis, normal) { const z = axis.clone().normalize(), x = normal.clone().addScaledVector(z, -normal.dot(z)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x).normalize(), z)); }
    const openGoldQ = calibration(new T.Vector3(0, -.96, -.10), new T.Vector3(1, 0, 0)).multiply(calibration(socket.handAxis, socket.frontNormal).invert()).normalize();
    function coherentFrames(points, initial) {
        const tangents = points.map((p, i) => points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize());
        let normal = initial.clone().addScaledVector(tangents[0], -initial.dot(tangents[0])).normalize();
        if (normal.lengthSq() < .5)
            throw Error('Degenerate coherent rod initial normal');
        return tangents.map((t, i) => { if (i) {
            if (tangents[i - 1].dot(t) < -1 + 1e-10)
                throw Error('Antiparallel adjacent material tangents');
            normal.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangents[i - 1], t));
        } normal.addScaledVector(t, -normal.dot(t)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(normal, t.clone().cross(normal).normalize(), t)); });
    }
    function backwardFrames(points, endNormal) { const tangents = points.map((p, i) => points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize()), qs = new Array(points.length); let n = endNormal.clone().addScaledVector(tangents.at(-1), -endNormal.dot(tangents.at(-1))).normalize(); for (let i = points.length - 1; i >= 0; i--) {
        const t = tangents[i];
        if (i < points.length - 1)
            n.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangents[i + 1], t));
        n.addScaledVector(t, -n.dot(t)).normalize();
        qs[i] = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(n, t.clone().cross(n).normalize(), t));
    } return qs; }
    const sourceWristNormal = socket.frontNormal.clone().addScaledVector(sourceTangents[cut], -socket.frontNormal.dot(sourceTangents[cut])).normalize(), sourceDirectorFrames = backwardFrames(src.slice(0, cut + 1), sourceWristNormal);
    const skeleton = new T.Group();
    skeleton.name = 'Length-preserving near material sub-joint chain';
    root.add(skeleton);
    const joints = Array.from({ length: cut + 1 }, (_, i) => { const b = new T.Bone(); b.name = 'Near material rod ' + i; return b; });
    skeleton.add(joints[0]);
    for (let i = 1; i < joints.length; i++)
        joints[i - 1].add(joints[i]);
    const wristJoint = new T.Bone();
    wristJoint.name = 'Independent actual rotary wrist inside Gold palm';
    joints[cut].add(wristJoint);
    const wristBindFrame = frame(src[cut], input.sections[cut].rotation);
    const pivot = new T.Vector3().setFromMatrixPosition(sourceFrames.shoulder), forwardQ = new T.Quaternion().fromArray(old.receipt.crossForwardRotation), sourceChest = socket.goldCentroid.clone().sub(pivot), crossQ = calibration(new T.Vector3(.24, .07, -.17), new T.Vector3(1, 0, 0)).multiply(calibration(sourceChest, socket.frontNormal).invert()).normalize();
    const elbowId = 40, upperSource = src[elbowId].clone().sub(A).normalize(), upperGoal = new T.Vector3(.93, -.12, -.35).normalize(), upperGoalQ = new T.Quaternion().setFromUnitVectors(upperSource, upperGoal), crossGoldQ = calibration(new T.Vector3(0, 1, .08), new T.Vector3(1, 0, 0)).multiply(calibration(socket.handAxis, socket.frontNormal).invert()).normalize(), crossAxis = new T.Vector3(.40, .91, -.08).normalize();
    const sourceLowerFrames = coherentFrames(src.slice(elbowId, cut + 1), new T.Vector3(1, 0, 0).applyQuaternion(input.sections[elbowId].rotation));
    function crossShape(a) { const phase = smooth((a - .48) / .52), upperQ = a <= .48 ? restQ.clone().slerp(forwardQ, smooth(a / .48)) : forwardQ.clone().slerp(upperGoalQ, phase), goldQ = a <= .48 ? upperQ.clone() : forwardQ.clone().slerp(crossGoldQ, phase), centers = [A.clone()]; for (let i = 0; i < cut; i++) {
        let e = edges[i].clone().applyQuaternion(upperQ);
        if (i >= elbowId) {
            const opening = phase * smooth((i - elbowId) / 13), q = new T.Quaternion().setFromUnitVectors(e, crossAxis);
            e.applyQuaternion(new T.Quaternion().slerp(q, opening));
            const neck = edges[i].clone().applyQuaternion(goldQ), w = phase * smooth((i - 55) / 18);
            e.lerp(neck, w).normalize();
        }
        centers.push(centers[i].clone().addScaledVector(e, h[i]));
    } return { centers, upperQ, goldQ, phase }; }
    function lowerRaw(f) { const fs = coherentFrames(f.centers.slice(elbowId), new T.Vector3(1, 0, 0).applyQuaternion(input.sections[elbowId].rotation).applyQuaternion(f.upperQ)); return fs.map((q, i) => q.clone().multiply(sourceLowerFrames[i].clone().invert()).normalize()); }
    function twistFor(f, raw) { const tangent = f.centers[cut].clone().sub(f.centers[cut - 1]).normalize(), actual = socket.frontNormal.clone().applyQuaternion(raw.at(-1)), desired = socket.frontNormal.clone().applyQuaternion(f.goldQ); actual.addScaledVector(tangent, -actual.dot(tangent)).normalize(); desired.addScaledVector(tangent, -desired.dot(tangent)).normalize(); return Math.atan2(tangent.dot(actual.clone().cross(desired)), actual.dot(desired)); }
    const finalCross = crossShape(1), finalCrossTwist = twistFor(finalCross, lowerRaw(finalCross));
    const sourceRootNormal = new T.Vector3(1, 0, 0).applyQuaternion(sourceDirectorFrames[0]);
    const restRootTangent = sourceTangents[0].clone().applyQuaternion(restQ);
    function stretchShape(a) { const t = smooth(a), goldQ = restQ.clone().slerp(openGoldQ, t), centers = [A.clone()]; for (let i = 0; i < cut; i++) {
        const arm = restEdges[i].clone().applyQuaternion(new T.Quaternion().slerp(turns[i], t)), neck = edges[i].clone().applyQuaternion(goldQ), w = smooth((i - 52) / 20), e = arm.lerp(neck, w).normalize();
        if (e.lengthSq() < .5)
            throw Error('Wristguidecancel');
        centers.push(centers[i].clone().addScaledVector(e, h[i]));
    } return { centers, goldQ }; }
    function stretchRaw(a) { const f = stretchShape(a), tangent = f.centers[1].clone().sub(f.centers[0]).normalize(), rootDelta = new T.Quaternion().setFromUnitVectors(restRootTangent, tangent).multiply(restQ), normal = sourceRootNormal.clone().applyQuaternion(rootDelta), forward = coherentFrames(f.centers, normal), backward = backwardFrames(f.centers, sourceWristNormal.clone().applyQuaternion(f.goldQ)), endT = f.centers[cut].clone().sub(f.centers[cut - 1]).normalize(), actual = new T.Vector3(1, 0, 0).applyQuaternion(forward[cut]), desired = new T.Vector3(1, 0, 0).applyQuaternion(backward[cut]), angle = Math.atan2(endT.dot(actual.clone().cross(desired)), actual.dot(desired)); return { ...f, forward, backward, angle }; }
    let sections = [], receipt;
    function update(kind = 'point', amount = 1) {
        const a = kind === 'rest' ? 0 : T.MathUtils.clamp(amount, 0, 1), t = smooth(a);
        let palette;
        if (kind === 'stretch' && a > 0) {
            const f = stretchRaw(a), centers = f.centers, poseDirectorFrames = f.forward, deltas = poseDirectorFrames.map((q, i) => q.clone().multiply(sourceDirectorFrames[i].clone().invert()).normalize()), goldDelta = f.backward[cut].clone().multiply(sourceDirectorFrames[cut].clone().invert()).normalize(), gold = frame(centers[cut], goldDelta).multiply(new T.Matrix4().makeTranslation(...src[cut].clone().negate().toArray()));
            sections = input.sections.map((s, i) => ({ ...s, center: i <= cut ? centers[i] : s.center.clone().applyMatrix4(gold), rotation: i <= cut ? deltas[i].clone().multiply(s.rotation) : goldDelta.clone().multiply(s.rotation) }));
            const transform = (i) => frame(centers[i], deltas[i]).multiply(new T.Matrix4().makeTranslation(...src[i].clone().negate().toArray()));
            palette = { shoulder: transform(0), elbow: transform(40), carpal: gold.clone(), palm: gold };
        }
        else if (kind === 'crossed' && a > 0) {
            const f = crossShape(a), raw = lowerRaw(f);
            let twist = twistFor(f, raw), reference = finalCrossTwist * f.phase;
            while (twist - reference > Math.PI)
                twist -= Math.PI * 2;
            while (twist - reference < -Math.PI)
                twist += Math.PI * 2;
            const deltas = input.sections.map((s, i) => { if (i <= elbowId)
                return f.upperQ.clone(); const k = Math.min(i, cut), tangent = f.centers[Math.min(cut, k + 1)].clone().sub(f.centers[Math.max(elbowId, k - 1)]).normalize(), roll = twist * smooth((k - elbowId) / (cut - elbowId)); return new T.Quaternion().setFromAxisAngle(tangent, roll).multiply(raw[k - elbowId]).normalize(); }), gold = frame(f.centers[cut], deltas[cut]).multiply(new T.Matrix4().makeTranslation(...src[cut].clone().negate().toArray()));
            sections = input.sections.map((s, i) => ({ ...s, center: i <= cut ? f.centers[i] : s.center.clone().applyMatrix4(gold), rotation: deltas[i].clone().multiply(s.rotation) }));
            const transform = (i) => frame(f.centers[i], deltas[i]).multiply(new T.Matrix4().makeTranslation(...src[i].clone().negate().toArray()));
            palette = { shoulder: transform(0), elbow: transform(elbowId), carpal: gold.clone(), palm: gold };
        }
        else {
            let r;
            if (kind === 'crossed' && a > 0)
                r = a <= .48 ? restQ.clone().slerp(forwardQ, smooth(a / .48)) : forwardQ.clone().slerp(crossQ, smooth((a - .48) / .52));
            else
                r = new T.Quaternion().setFromRotationMatrix(old.state(kind, a).palette.palm);
            const g = new T.Matrix4().makeTranslation(...pivot.toArray()).multiply(new T.Matrix4().makeRotationFromQuaternion(r)).multiply(new T.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
            palette = { shoulder: g.clone(), elbow: g.clone(), carpal: g.clone(), palm: g };
            sections = input.sections.map(s => ({ ...s, center: s.center.clone().applyMatrix4(g), rotation: r.clone().multiply(s.rotation) }));
        }
        for (const k of ['shoulder', 'elbow', 'carpal', 'palm']) {
            const o = carriers[k], desired = root.matrixWorld.clone().multiply(palette[k]).multiply(sourceFrames[k]);
            o.parent?.updateWorldMatrix(true, false);
            const local = (o.parent ? o.parent.matrixWorld.clone().invert() : new T.Matrix4()).multiply(desired);
            local.decompose(o.position, o.quaternion, o.scale);
            o.updateMatrix();
            o.updateWorldMatrix(false, true);
        }
        for (let i = 0; i < joints.length; i++) {
            const target = frame(sections[i].center, sections[i].rotation), previous = i ? frame(sections[i - 1].center, sections[i - 1].rotation) : new T.Matrix4();
            previous.invert().multiply(target).decompose(joints[i].position, joints[i].quaternion, joints[i].scale);
            joints[i].updateMatrix();
        }
        skeleton.updateMatrixWorld(true);
        const rootInverse = root.matrixWorld.clone().invert(), actualBoneMatrices = joints.map(j => rootInverse.clone().multiply(j.matrixWorld));
        const wristTarget = palette.palm.clone().multiply(wristBindFrame), wristLocal = actualBoneMatrices[cut].clone().invert().multiply(wristTarget);
        wristLocal.decompose(wristJoint.position, wristJoint.quaternion, wristJoint.scale);
        wristJoint.updateMatrix();
        wristJoint.updateWorldMatrix(true, false);
        const actualWristPalette = rootInverse.clone().multiply(wristJoint.matrixWorld).multiply(wristBindFrame.clone().invert());
        palette.carpal.copy(actualWristPalette);
        palette.palm.copy(actualWristPalette);
        for (const k of ['carpal', 'palm']) {
            const o = carriers[k], desired = root.matrixWorld.clone().multiply(palette[k]).multiply(sourceFrames[k]);
            o.parent?.updateWorldMatrix(true, false);
            const local = (o.parent ? o.parent.matrixWorld.clone().invert() : new T.Matrix4()).multiply(desired);
            local.decompose(o.position, o.quaternion, o.scale);
            o.updateMatrix();
            o.updateWorldMatrix(false, true);
        }
        const p = geometry.getAttribute('position');
        if (kind === 'point' && amount === 1) {
            p.array.set(canonical);
            geometry.getAttribute('normal').array.set(normal);
        }
        else {
            for (let i = 0; i < p.count; i++) {
                const id = input.vertexSection[i], s = sections[id], v = new T.Vector3().fromArray(input.vertexLocal, i * 3);
                if (id <= cut)
                    v.applyMatrix4(actualBoneMatrices[id]);
                else
                    v.applyQuaternion(s.rotation).add(s.center);
                p.setXYZ(i, v.x, v.y, v.z);
            }
            geometry.computeVertexNormals();
        }
        p.needsUpdate = true;
        geometry.getAttribute('normal').needsUpdate = true;
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        const ratios = h.map((v, i) => sections[i].center.distanceTo(sections[i + 1].center) / v);
        receipt = { independentWristJointControl: { rule: "Reference-derived runtime geometry with inferred hidden anatomy." }, crossConstruction: { rigidUpperThrough: elbowId, upperGoal: upperGoal.toArray(), crossAxis: crossAxis.toArray(), finalCrossTwist, endpoint: sections[cut].center.toArray() }, directorRule: "Reference-derived runtime geometry with inferred hidden anatomy.", kind, amount, palette: Object.fromEntries(Object.entries(palette).map(([k, v]) => [k, v.toArray()])), edgeStretchRange: [Math.min(...ratios), Math.max(...ratios)], sourceRebind: { A: A.toArray() }, materialJoints: joints.length, actualBoneMatrixSkinning: true, actualMaterialEdgeLengthError: Math.max(...actualBoneMatrices.slice(1).map((m, i) => Math.abs(new T.Vector3().setFromMatrixPosition(m).distanceTo(new T.Vector3().setFromMatrixPosition(actualBoneMatrices[i])) - h[i]))), legacyMetricScope: "Reference-derived runtime geometry with inferred hidden anatomy.", rig: { lengths: [A.distanceTo(new T.Vector3().setFromMatrixPosition(sourceFrames.elbow)), new T.Vector3().setFromMatrixPosition(sourceFrames.elbow).distanceTo(new T.Vector3().setFromMatrixPosition(sourceFrames.carpal))] }, limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." };
        return receipt;
    }
    return { geometry, sourceFrames, update, get sections() { return sections; }, get receipt() { return receipt; }, materialRod: { skeleton, joints, sourceEdgeLengths: h, wristJoint, wristBindFrame } };
}
