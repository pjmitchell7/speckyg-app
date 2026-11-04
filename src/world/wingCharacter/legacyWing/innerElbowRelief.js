import * as THREE from 'three';
export function createInnerElbowRelief(curve) {
    const samples = 1024, dt = 1e-4, tau = .35, L = .30, raw = [], directions = [], bounds = [];
    function curvature(t) { const h = Math.min(dt, t * .4, (1 - t) * .4); if (h < 1e-8)
        return new THREE.Vector3(); const p = curve.getPoint(t), a = curve.getPoint(t - h), b = curve.getPoint(t + h), d = b.clone().sub(a).multiplyScalar(.5 / h), dd = b.clone().add(a).addScaledVector(p, -2).multiplyScalar(1 / (h * h)), speed = d.length(); if (speed < 1e-10)
        return new THREE.Vector3(); const tangent = d.divideScalar(speed); return dd.addScaledVector(tangent, -dd.dot(tangent)).divideScalar(speed * speed); }
    for (let i = 0; i <= samples; i++)
        raw.push(curvature(i / samples));
    for (let i = 0; i <= samples; i++) {
        let bound = 0;
        const direction = new THREE.Vector3();
        for (let j = Math.max(0, i - 4); j <= Math.min(samples, i + 4); j++) {
            const weight = 5 - Math.abs(j - i);
            direction.addScaledVector(raw[j], weight);
            bound = Math.max(bound, raw[j].length());
        }
        directions.push(direction.normalize());
        bounds.push(bound * 1.015);
    }
    const smooth = (x) => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    function profile(t) { const s = THREE.MathUtils.clamp(t, 0, 1) * samples, i = Math.min(samples - 1, Math.floor(s)), a = smooth(s - i), K = THREE.MathUtils.lerp(bounds[i], bounds[i + 1], a), n = directions[i].clone().lerp(directions[i + 1], a).normalize(), window = smooth((t - .25) / .13) * smooth((.82 - t) / .12); const tangent = curve.getTangent(t).normalize(); n.addScaledVector(tangent, -n.dot(tangent)).normalize(); return { K, n, window }; }
    function apply(t, center, point) { const { K, n, window } = profile(t), offset = point.clone().sub(center), z = K * n.dot(offset), saturated = z <= tau ? z : tau + L * (1 - Math.exp(-(z - tau) / L)), distance = K > 1e-12 ? window * (z - saturated) / K : 0, changed = point.clone().addScaledVector(n, -distance); return { point: changed, original: point.clone(), center: center.clone(), offset, K, n, window, z, saturated, reliefDistance: distance, actualCurvature: curvature(t), metadata: { tau, L, samples, dt, scope: "Reference-derived runtime geometry with inferred hidden anatomy." } }; }
    return { apply, profile, curvature, metadata: { tau, L, samples, dt, window: [.25, .38, .70, .82], boundSafety: 1.015, method: "Reference-derived runtime geometry with inferred hidden anatomy." } };
}
