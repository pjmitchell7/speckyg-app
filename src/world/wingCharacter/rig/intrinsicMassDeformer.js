import * as T from 'three';
import { capturePointCarrierFrames } from "../supportCage/sharedMassDeformer.js";
const regions = ['shoulder', 'elbow', 'carpal', 'palm'];
export function createIntrinsicMassDeformer(input, root, carriers, sourceFrames = capturePointCarrierFrames(root, carriers)) {
    const count = input.geometry.getAttribute('position').count;
    if (input.vertexSection.length !== count || input.vertexLocal.length !== count * 3)
        throw Error('Intrinsic cage vertex coordinate count');
    const stations = regions.map(r => input.anchorStations[r]);
    if (stations.some((u, i) => !Number.isFinite(u) || (i > 0 && u <= stations[i - 1])))
        throw Error('Intrinsic anchor stations must be strictly ordered');
    const geometry = input.geometry.clone(), canonical = Float32Array.from(input.geometry.getAttribute('position').array), canonicalNormal = Float32Array.from(input.geometry.getAttribute('normal').array);
    const sourcePoints = regions.map(r => input.anchors[r].clone()), inverseSource = Object.fromEntries(regions.map(r => [r, sourceFrames[r].clone().invert()]));
    function curve(points, u) {
        let k = 0;
        while (k < 2 && u > stations[k + 1])
            k++;
        const lo = stations[k], hi = stations[k + 1], d = hi - lo, t = T.MathUtils.clamp((u - lo) / d, 0, 1), slope = (i) => i === 0 ? points[1].clone().sub(points[0]).divideScalar(stations[1] - stations[0]) : i === 3 ? points[3].clone().sub(points[2]).divideScalar(stations[3] - stations[2]) : points[i + 1].clone().sub(points[i - 1]).divideScalar(stations[i + 1] - stations[i - 1]);
        const a = points[k], b = points[k + 1], m = slope(k), n = slope(k + 1);
        const center = a.clone().multiplyScalar(2 * t ** 3 - 3 * t * t + 1).addScaledVector(m, (t ** 3 - 2 * t * t + t) * d).addScaledVector(b, -2 * t ** 3 + 3 * t * t).addScaledVector(n, (t ** 3 - t * t) * d);
        const tangent = a.clone().multiplyScalar((6 * t * t - 6 * t) / d).addScaledVector(m, 3 * t * t - 4 * t + 1).addScaledVector(b, (-6 * t * t + 6 * t) / d).addScaledVector(n, 3 * t * t - 2 * t);
        if (tangent.lengthSq() < 1e-16)
            throw Error(`Degenerate ordered cage tangent at ${u}`);
        return { center, tangent: tangent.normalize() };
    }
    function frames(points, initialNormal, terminalNormal) {
        const samples = input.sections.map(s => curve(points, s.station));
        let normal = initialNormal.clone().addScaledVector(samples[0].tangent, -initialNormal.dot(samples[0].tangent)).normalize();
        if (normal.lengthSq() < .5)
            throw Error('Degenerate cage initial normal');
        const result = samples.map((s, i) => { if (i)
            normal.applyQuaternion(new T.Quaternion().setFromUnitVectors(samples[i - 1].tangent, s.tangent)); normal.addScaledVector(s.tangent, -normal.dot(s.tangent)).normalize(); return { center: s.center, tangent: s.tangent, normal: normal.clone(), rotation: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(normal, s.tangent.clone().cross(normal).normalize(), s.tangent)) }; });
        if (terminalNormal) {
            const end = result.at(-1), desired = terminalNormal.clone().addScaledVector(end.tangent, -terminalNormal.dot(end.tangent)).normalize();
            if (desired.lengthSq() < .5)
                throw Error('Degenerate cage terminal normal');
            const angle = Math.atan2(end.tangent.dot(end.normal.clone().cross(desired)), end.normal.dot(desired));
            for (let i = 0; i < result.length; i++) {
                const u = T.MathUtils.clamp((input.sections[i].station - stations[2]) / (stations[3] - stations[2]), 0, 1), s = u * u * (3 - 2 * u), q = new T.Quaternion().setFromAxisAngle(result[i].tangent, angle * s);
                result[i].rotation.premultiply(q);
                result[i].normal.applyQuaternion(q);
            }
        }
        return result;
    }
    const initialNormal = new T.Vector3(1, 0, 0).applyQuaternion(input.sections[0].rotation), sourceBase = frames(sourcePoints, initialNormal), lastSource = sourceBase.at(-1);
    let receipt, currentSections = [];
    function update() {
        root.updateWorldMatrix(true, true);
        const inverseRoot = root.matrixWorld.clone().invert(), palette = Object.fromEntries(regions.map(r => [r, inverseRoot.clone().multiply(carriers[r].matrixWorld).multiply(inverseSource[r])]));
        let identityDelta = 0;
        for (const r of regions)
            for (let i = 0; i < 16; i++)
                identityDelta = Math.max(identityDelta, Math.abs(palette[r].elements[i] - (i % 5 === 0 ? 1 : 0)));
        const points = sourcePoints.map((p, i) => p.clone().applyMatrix4(palette[i >= 2 ? 'palm' : regions[i]]));
        const shoulderQ = new T.Quaternion().setFromRotationMatrix(palette.shoulder), palmQ = new T.Quaternion().setFromRotationMatrix(palette.palm), base = frames(points, initialNormal.clone().applyQuaternion(shoulderQ), lastSource.normal.clone().applyQuaternion(palmQ));
        currentSections = input.sections.map((s, i) => { const delta = base[i].rotation.clone().multiply(sourceBase[i].rotation.clone().invert()); return { ...s, center: base[i].center.clone().add(s.center.clone().sub(sourceBase[i].center).applyQuaternion(delta)), rotation: delta.multiply(s.rotation) }; });
        const output = geometry.getAttribute('position');
        if (identityDelta < 1e-10) {
            output.array.set(canonical);
            geometry.getAttribute('normal').array.set(canonicalNormal);
        }
        else
            for (let i = 0; i < count; i++) {
                const section = currentSections[input.vertexSection[i]];
                if (!section)
                    throw Error('Missing intrinsic material section');
                const p = new T.Vector3().fromArray(input.vertexLocal, i * 3).applyQuaternion(section.rotation).add(section.center);
                if (!Number.isFinite(p.lengthSq()))
                    throw Error('Nonfinite intrinsic mass');
                output.setXYZ(i, p.x, p.y, p.z);
            }
        output.needsUpdate = true;
        if (identityDelta >= 1e-10)
            geometry.computeVertexNormals();
        geometry.getAttribute('normal').needsUpdate = true;
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        return receipt = { identityDelta, vertices: count, sections: currentSections.length, anchors: points.map(p => p.toArray()), domain: 'Ordered shoulder→elbow→carpal→palm transported material sections; carpal+palm share actual whole Gold carrier. Source section residuals retained. No projection/distance skin weights.', limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." };
    }
    return { geometry, update, get sections() { return currentSections; }, get receipt() { return receipt; }, sourceFrames };
}
