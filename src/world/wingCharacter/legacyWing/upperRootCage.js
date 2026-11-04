import * as T from 'three';
const smooth = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
function order(loop, normal) { const c = loop.reduce((v, p) => v.add(p), new T.Vector3()).divideScalar(loop.length), n = loop.reduce((v, p, i) => v.add(p.clone().sub(c).cross(loop[(i + 1) % loop.length].clone().sub(c))), new T.Vector3()); let points = loop.map(p => p.clone()); if (n.dot(normal) < 0)
    points.reverse(); const start = points.reduce((best, p, i) => p.x > points[best].x ? i : best, 0); points = [...points.slice(start), ...points.slice(0, start)]; const lengths = [0]; for (let i = 0; i < points.length; i++)
    lengths.push(lengths.at(-1) + points[i].distanceTo(points[(i + 1) % points.length])); const fractions = lengths.map(v => v / lengths.at(-1)); return { points, fractions, sample: (u) => { let i = 0; while (i < points.length - 1 && u > fractions[i + 1])
        i++; return points[i].clone().lerp(points[(i + 1) % points.length], (u - fractions[i]) / (fractions[i + 1] - fractions[i])); } }; }
export function buildUpperRootCage(raw, opening, plan) {
    const start = order(raw.base.base.portals[plan.branch ?? 0].points, raw.base.base.portals[plan.branch ?? 0].normal), end = order(opening.rootLoops[0], opening.rootAreaNormal), stations = [...new Set([...start.fractions, ...end.fractions].filter(v => v < 1 - 1e-10).map(v => Math.round(v * 1e12) / 1e12))].sort((a, b) => a - b), M = stations.length, R = 12, P = plan.P, B = plan.B, guide = plan.inward.measured.rays[plan.branch ?? 0].hinge, center = new T.QuadraticBezierCurve3(P, guide, B), positions = [], uv = [], photo = [], inferred = [], nail = [], gold = [], dark = [], param = [], indices = [];
    for (let r = 0; r <= R; r++) {
        const u = r / R, delta = center.getPoint(u).sub(P.clone().lerp(B, u));
        for (const s of stations) {
            const p = start.sample(s).lerp(end.sample(s), u).add(delta);
            positions.push(...p.toArray());
            uv.push(405 / 473, 1 - 400 / 743);
            photo.push(0);
            inferred.push(1);
            nail.push(smooth(u, .65, 1));
            gold.push(405 / 473, 1 - 400 / 743);
            dark.push(183 / 473, 1 - 360 / 743);
            param.push(u);
        }
    }
    for (let r = 0; r < R; r++)
        for (let i = 0; i < M; i++) {
            const a = r * M + i, b = r * M + (i + 1) % M, c = (r + 1) * M + i, d = (r + 1) * M + (i + 1) % M;
            indices.push(a, b, c, b, d, c);
        }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('sourcePhotoFront', new T.Float32BufferAttribute(photo, 1));
    g.setAttribute('inferredSurface', new T.Float32BufferAttribute(inferred, 1));
    g.setAttribute('inferredNail', new T.Float32BufferAttribute(nail, 1));
    g.setAttribute('inferredGoldUv', new T.Float32BufferAttribute(gold, 2));
    g.setAttribute('inferredNailUv', new T.Float32BufferAttribute(dark, 2));
    g.setAttribute('inferredBoundaryUv', new T.Float32BufferAttribute(gold, 2));
    g.setAttribute('inferredBoundaryBlend', new T.Float32BufferAttribute(param.map(() => 0), 1));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, raw.parts[0].original.material);
    mesh.name = 'AUj reconstructed hidden two-joint Gold-to-brown root flesh';
    mesh.frustumCulled = false;
    const source = new Float32Array(positions), normals = new Float32Array(g.getAttribute('normal').array);
    function update(state, closure) { const bones = [{ q: new T.Quaternion(), t: new T.Vector3() }, { q: state.prox, t: P.clone().sub(P.clone().applyQuaternion(state.prox)) }, { q: state.body, t: state.joint.clone().sub(plan.J.clone().applyQuaternion(state.body)) }]; const pos = g.getAttribute('position'), n = g.getAttribute('normal'); if (closure === 0) {
        pos.array.set(source);
        n.array.set(normals);
    }
    else
        for (let i = 0; i < param.length; i++) {
            const u = param[i], a = smooth(u, .0, .25), b = smooth(u, .45, 1), weights = [1 - a, a * (1 - b), a * b], real = new T.Quaternion(0, 0, 0, 0), dual = new T.Quaternion(0, 0, 0, 0), reference = bones[weights.indexOf(Math.max(...weights))].q;
            for (let j = 0; j < 3; j++) {
                const q = bones[j].q.clone(), d = new T.Quaternion(bones[j].t.x, bones[j].t.y, bones[j].t.z, 0).multiply(q);
                const sign = reference.dot(q) < 0 ? -1 : 1, w = weights[j] * sign;
                real.set(real.x + w * q.x, real.y + w * q.y, real.z + w * q.z, real.w + w * q.w);
                dual.set(dual.x + w * d.x * .5, dual.y + w * d.y * .5, dual.z + w * d.z * .5, dual.w + w * d.w * .5);
            }
            const length = real.length();
            real.set(real.x / length, real.y / length, real.z / length, real.w / length);
            dual.set(dual.x / length, dual.y / length, dual.z / length, dual.w / length);
            const dot = real.dot(dual);
            dual.set(dual.x - dot * real.x, dual.y - dot * real.y, dual.z - dot * real.z, dual.w - dot * real.w);
            const translation = dual.clone().multiply(real.clone().invert()), p = new T.Vector3().fromArray(source, i * 3).applyQuaternion(real).add(new T.Vector3(translation.x, translation.y, translation.z).multiplyScalar(2)), nn = new T.Vector3().fromArray(normals, i * 3).applyQuaternion(real);
            pos.setXYZ(i, p.x, p.y, p.z);
            n.setXYZ(i, nn.x, nn.y, nn.z);
        } pos.needsUpdate = true; n.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); }
    return { mesh, source, normals, param, stations, update, metadata: { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", rows: R + 1, stations: M, vertices: param.length, triangles: indices.length / 3, guide: guide.toArray(), rootAttachment: 'all actual original ring vertices included via union of normalized boundary-arclength stations; new collinear edge stations require final shared-edge conformity, not claimed closed manifold', sourceGirths: { portalVertices: start.points.length, bodyVertices: end.points.length }, limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." } };
}
