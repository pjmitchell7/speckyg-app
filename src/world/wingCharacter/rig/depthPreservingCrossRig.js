import * as T from 'three';
const smooth = (a) => { a = T.MathUtils.clamp(a, 0, 1); return a * a * (3 - 2 * a); };
const around = (pivot, q) => new T.Matrix4().makeTranslation(...pivot.toArray()).multiply(new T.Matrix4().makeRotationFromQuaternion(q)).multiply(new T.Matrix4().makeTranslation(...pivot.clone().negate().toArray()));
export function createDepthPreservingCrossRig(root, carriers, source, palmPoint, material) {
    const A = new T.Vector3().setFromMatrixPosition(source.shoulder), E = new T.Vector3().setFromMatrixPosition(source.elbow), W = new T.Vector3().setFromMatrixPosition(source.carpal), upper = E.clone().sub(A), lower = W.clone().sub(E), l1 = upper.length(), l2 = lower.length(), sourceReach = W.clone().sub(A);
    const restQ = new T.Quaternion().setFromUnitVectors(sourceReach.clone().normalize(), new T.Vector3(.08, -.18, -1).normalize());
    function directionFrame(v) { const z = v.clone().normalize(), x = new T.Vector3(1, 0, 0).addScaledVector(z, -z.x).normalize(), y = z.clone().cross(x).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); }
    const crossQ = directionFrame(new T.Vector3(.16, .14, -.09)).multiply(directionFrame(palmPoint.clone().sub(A)).invert()), restReach = sourceReach.clone().applyQuaternion(restQ), openReach = new T.Vector3(.20, -.96, -.14).normalize().multiplyScalar((l1 + l2) * .90), arc = new T.Quaternion().setFromUnitVectors(restReach.clone().normalize(), openReach.clone().normalize());
    const materialFrame = (axis, depth) => { const z = axis.clone().normalize(), x = depth.clone().addScaledVector(z, -depth.dot(z)).normalize(), y = z.clone().cross(x).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)).normalize(); };
    const openQ = materialFrame(openReach, new T.Vector3(1, 0, 0)).multiply(material.carpal.clone().invert()).normalize(), upperN = new T.Vector3(1, 0, 0).applyQuaternion(material.shoulder), lowerN = new T.Vector3(1, 0, 0).applyQuaternion(material.elbow), upperSourceFrame = materialFrame(upper, upperN), lowerSourceFrame = materialFrame(lower, lowerN);
    function materialNormal(source, t) { const rest = source.clone().applyQuaternion(restQ), path = new T.Quaternion().setFromUnitVectors(rest, new T.Vector3(1, 0, 0)); return rest.applyQuaternion(new T.Quaternion().slerp(path, t)); }
    const restElbow = E.clone().sub(A).applyQuaternion(restQ), restPole = restElbow.clone().addScaledVector(restReach, -restElbow.dot(restReach) / restReach.lengthSq()).normalize();
    const forwardQ = directionFrame(new T.Vector3(.34, -.08, -.16)).multiply(directionFrame(sourceReach).invert()).normalize();
    const forwardPalm = palmPoint.clone().sub(A).applyQuaternion(forwardQ), crossTurn = Math.atan2(-.09, .14) - Math.atan2(forwardPalm.z, forwardPalm.y), frontCrossQ = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), crossTurn).multiply(forwardQ).normalize();
    function crossPath(a) { const split = .48; return a <= split ? restQ.clone().slerp(forwardQ, smooth(a / split)) : forwardQ.clone().slerp(frontCrossQ, smooth((a - split) / (1 - split))); }
    function state(kind, amount) {
        const a = kind === 'rest' ? 0 : T.MathUtils.clamp(amount, 0, 1), t = smooth(a);
        if (kind !== 'stretch' || a === 0) {
            const r = kind === 'point' ? restQ.clone().slerp(new T.Quaternion(), t) : kind === 'crossed' ? crossPath(a) : restQ.clone(), g = around(A, r), palette = Object.fromEntries(['shoulder', 'elbow', 'carpal', 'palm'].map(k => [k, g.clone()]));
            return { palette, E: E.clone().applyMatrix4(g), W: W.clone().applyMatrix4(g), foldedRigid: true, amount: a, kind };
        }
        const step = new T.Quaternion().slerp(arc, t), reach = restReach.clone().normalize().applyQuaternion(step).multiplyScalar(T.MathUtils.lerp(restReach.length(), openReach.length(), t)), target = A.clone().add(reach), axis = reach.clone().normalize(), transportedPole = restPole.clone().applyQuaternion(step), pole = transportedPole.lerp(new T.Vector3(0, 0, -1), t).addScaledVector(axis, -transportedPole.dot(axis)).normalize();
        const d = reach.length(), along = (l1 * l1 + d * d - l2 * l2) / (2 * d), height = Math.sqrt(Math.max(0, l1 * l1 - along * along)), elbow = A.clone().addScaledVector(axis, along).addScaledVector(pole, height), reference = restQ.clone().slerp(openQ, t), uq = materialFrame(elbow.clone().sub(A), materialNormal(upperN, t)).multiply(upperSourceFrame.clone().invert()).normalize(), lq = materialFrame(target.clone().sub(elbow), materialNormal(lowerN, t)).multiply(lowerSourceFrame.clone().invert()).normalize();
        const up = around(A, uq), low = new T.Matrix4().makeTranslation(...elbow.toArray()).multiply(new T.Matrix4().makeRotationFromQuaternion(lq)).multiply(new T.Matrix4().makeTranslation(...E.clone().negate().toArray())), gold = new T.Matrix4().makeTranslation(...target.toArray()).multiply(new T.Matrix4().makeRotationFromQuaternion(reference)).multiply(new T.Matrix4().makeTranslation(...W.clone().negate().toArray()));
        return { palette: { shoulder: up, elbow: low, carpal: gold.clone(), palm: gold }, E: elbow, W: target, foldedRigid: false, amount: a, kind };
    }
    function apply(s) { for (const key of ['shoulder', 'elbow', 'carpal', 'palm']) {
        const object = carriers[key], desired = root.matrixWorld.clone().multiply(s.palette[key]).multiply(source[key]);
        object.parent?.updateWorldMatrix(true, false);
        const local = (object.parent ? object.parent.matrixWorld.clone().invert() : new T.Matrix4()).multiply(desired);
        local.decompose(object.position, object.quaternion, object.scale);
        object.updateMatrix();
        object.updateWorldMatrix(false, true);
    } }
    return { state, apply, receipt: { sourceA: A.toArray(), sourceE: E.toArray(), sourceW: W.toArray(), lengths: [l1, l2], restRotation: restQ.toArray(), openRotation: openQ.toArray(), legacyCrossRotation: crossQ.toArray(), crossRotation: frontCrossQ.toArray(), crossDepthPreservingTurn: crossTurn, crossForwardRotation: forwardQ.toArray(), crossPath: 'Two C1 whole-chain rotation segments through forward/down waypoint at phase .48; shoulder pivot fixed, all bone lengths exact', openReach: openReach.toArray(), scope: "Reference-derived runtime geometry with inferred hidden anatomy." } };
}
