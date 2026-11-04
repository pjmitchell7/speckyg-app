import * as T from 'three';
import { createIntrinsicMassDeformer } from "./intrinsicMassDeformer.js";
import { capturePointCarrierFrames } from "./sharedMassDeformer.js";
const smooth = (a, b, u) => { const t = T.MathUtils.clamp((u - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mode = (u) => smooth(.28, .36, u) * (1 - smooth(.50, .58, u));
export function createLocalElbowDirectorMassDeformer(input, root, carriers, sourceFrames = capturePointCarrierFrames(root, carriers)) {
    const base = createIntrinsicMassDeformer(input, root, carriers, sourceFrames), geometry = base.geometry;
    const sourceT = input.sections.map((s, i) => input.sections[Math.min(input.sections.length - 1, i + 1)].center.clone().sub(input.sections[Math.max(0, i - 1)].center).normalize());
    const canonical = Float32Array.from(input.geometry.getAttribute('position').array), canonicalNormal = Float32Array.from(input.geometry.getAttribute('normal').array);
    let sections = [], receipt;
    function update() {
        base.update();
        const raw = base.sections, n = raw.length;
        const tangents = raw.map((s, i) => raw[Math.min(n - 1, i + 1)].center.clone().sub(raw[Math.max(0, i - 1)].center).normalize());
        let maxCompatibilityAngle = 0;
        sections = raw.map((s, i) => { const sourceAxis = new T.Vector3(0, 0, 1).applyQuaternion(input.sections[i].rotation), target = sourceAxis.applyQuaternion(new T.Quaternion().setFromUnitVectors(sourceT[i], tangents[i])), current = new T.Vector3(0, 0, 1).applyQuaternion(s.rotation), q = new T.Quaternion().setFromUnitVectors(current, target), anchorEnvelope = mode(s.station); maxCompatibilityAngle = Math.max(maxCompatibilityAngle, q.angleTo(new T.Quaternion())); q.slerp(new T.Quaternion(), 1 - anchorEnvelope); return { ...s, center: s.center.clone(), rotation: q.multiply(s.rotation) }; });
        const measured = [];
        let amplitude = 0;
        for (let i = 1; i < n - 1; i++) {
            const a = raw[i].center.clone().sub(raw[i - 1].center), b = raw[i + 1].center.clone().sub(raw[i].center), la = a.length(), lb = b.length(), curvature = 2 * a.clone().cross(b).length() / (la * lb * a.clone().add(b).length()), K = b.clone().divideScalar(lb).sub(a.clone().divideScalar(la)).normalize(), s = sections[i], N = new T.Vector3(1, 0, 0).applyQuaternion(s.rotation), S = new T.Vector3(0, 1, 0).applyQuaternion(s.rotation), A = K.dot(N), B = K.dot(S), c = Math.hypot(A, B), depth = s.halfDepth, width = s.halfWidth, extent = Math.hypot(depth * A, width * B), limit = curvature > 1e-8 ? .95 / curvature : Infinity;
            let required = 0, conflict;
            if (mode(s.station) > 0 && extent > limit) {
                if (depth * c >= limit || width <= depth)
                    conflict = 'Even minor radius cannot satisfy requested local focal margin';
                else {
                    let theta = Math.atan2(B, A);
                    while (theta < 0)
                        theta += Math.PI;
                    while (theta >= Math.PI)
                        theta -= Math.PI;
                    const allowed = Math.asin(Math.sqrt(T.MathUtils.clamp((limit * limit / (c * c) - depth * depth) / (width * width - depth * depth), 0, 1)));
                    required = Math.max(0, theta - allowed);
                    if (required > Math.PI / 2)
                        conflict = 'Positive continuous director branch would require over90degrees; scaffold conflict';
                    else
                        amplitude = Math.max(amplitude, required / mode(s.station));
                }
            }
            measured.push({ section: i, station: s.station, curvature, radius: 1 / curvature, extent, focalBefore: 1 - curvature * extent, requiredRoll: required, mode: mode(s.station), conflict, K: K.toArray() });
        }
        for (let i = 0; i < n; i++) {
            const angle = amplitude * mode(sections[i].station), axis = new T.Vector3(0, 0, 1).applyQuaternion(sections[i].rotation);
            sections[i].rotation.premultiply(new T.Quaternion().setFromAxisAngle(axis, angle));
        }
        for (const row of measured) {
            const s = sections[row.section], K = new T.Vector3().fromArray(row.K), A = K.dot(new T.Vector3(1, 0, 0).applyQuaternion(s.rotation)), B = K.dot(new T.Vector3(0, 1, 0).applyQuaternion(s.rotation));
            row.focalAfter = 1 - row.curvature * Math.hypot(s.halfDepth * A, s.halfWidth * B);
            row.actualRoll = amplitude * mode(s.station);
        }
        const p = geometry.getAttribute('position');
        if (base.receipt.identityDelta < 1e-10) {
            p.array.set(canonical);
            geometry.getAttribute('normal').array.set(canonicalNormal);
        }
        else {
            for (let i = 0; i < p.count; i++) {
                const s = sections[input.vertexSection[i]], v = new T.Vector3().fromArray(input.vertexLocal, i * 3).applyQuaternion(s.rotation).add(s.center);
                p.setXYZ(i, v.x, v.y, v.z);
            }
            geometry.computeVertexNormals();
        }
        p.needsUpdate = true;
        geometry.getAttribute('normal').needsUpdate = true;
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        return receipt = { ...base.receipt, directorTrial: { maxCompatibilityAngle, elbowMode: [.28, .36, .50, .58], amplitude, engineeringFocalMargin: .05,
                fixed: 'All section centers, halfWidth/halfDepth, local coordinates, material/UV, topology and Point geometry. Compatibility AND roll vanish outside the identical C1 elbow mode .28..58; all distal/palm frames held baseline.',
                derivation: 'Actual adjacent-center circumcircle K; solve directional ellipse support analytically, choose one continuous positive material director branch, least amplitude of ONE fixed C1 elbow mode. No parameter grid.',
                conflicts: measured.filter(r => r.conflict || r.mode > 0 && r.focalAfter < .05 - 1e-5), measured,
                limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." } };
    }
    return { geometry, update, get sections() { return sections; }, get receipt() { return receipt; }, sourceFrames };
}
