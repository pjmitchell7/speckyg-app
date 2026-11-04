import * as T from 'three';
import { originalToIsolated, isolatedToOriginal } from "../palmGeometry/sourceTools.js";
import { makeGoldFrontAppearanceSampler } from "./goldFrontAppearance.js";
export function buildPointCageGeometry(bounds, input) {
    const H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, depth = (x) => x / 1.0095916092 * H;
    const physical = (x, y, d) => { const [u, v] = originalToIsolated(x, y); return new T.Vector3(depth(d), bounds.min.y + u / 984 * B, bounds.min.z + (1573 - v) / 1561 * H); };
    const native = (p) => isolatedToOriginal((p.y - bounds.min.y) / B * 984, 1573 - (p.z - bounds.min.z) / H * 1561);
    const controls = [
        [224.015, 325.507, .060, .003, .003],
        [207, 333, .105, .028, .014],
        [188, 350, .140, .045, .023],
        [163, 394, .145, .049, .025],
        [157, 432, .135, .051, .022],
        [160, 464, .135, .052, .019],
        [169, 489, .160, .046, .013],
        [177, 493, .210, .040, .012],
        [182, 475, .246, .043, .013],
        [185, 439, .246, .046, .015],
        [192, 393, .236, .021, .012],
    ];
    const points = controls.map(c => physical(c[0], c[1], c[2])), path = new T.CatmullRomCurve3(points, false, 'centripetal'), rings = 100, sides = 40;
    const profile = (station, k) => { const q = station * (controls.length - 1), i = Math.min(controls.length - 2, Math.floor(q)), f = q - i, a = controls[i][k], b = controls[i + 1][k], before = controls[Math.max(0, i - 1)][k], after = controls[Math.min(controls.length - 1, i + 2)][k], ma = (b - before) / 2, mb = (after - a) / 2; return Math.max(H * .001, (2 * f * f * f - 3 * f * f + 1) * a + (f * f * f - 2 * f * f + f) * ma + (-2 * f * f * f + 3 * f * f) * b + (f * f * f - f * f) * mb) * H; };
    const sections = [], positions = [], uvs = [], nativeCoords = [], vertexSection = [], vertexLocal = [], indices = [];
    let previousTangent = path.getTangent(0).normalize(), normal = new T.Vector3(1, 0, 0).addScaledVector(previousTangent, -previousTangent.x).normalize();
    if (normal.lengthSq() < 1e-12)
        normal.set(0, 0, 1).addScaledVector(previousTangent, -previousTangent.z).normalize();
    for (let r = 0; r <= rings; r++) {
        const station = r / rings, center = path.getPoint(station), tangent = path.getTangent(station).normalize();
        if (r)
            normal.applyQuaternion(new T.Quaternion().setFromUnitVectors(previousTangent, tangent));
        normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
        const side = tangent.clone().cross(normal).normalize();
        normal.copy(side).cross(tangent).normalize();
        const rotation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(normal, side, tangent)), halfWidth = profile(station, 3), halfDepth = profile(station, 4);
        sections.push({ station, center: center.clone(), rotation: rotation.clone(), halfWidth, halfDepth });
        for (let s = 0; s < sides; s++) {
            const a = s / sides * Math.PI * 2, local = new T.Vector3(Math.cos(a) * halfDepth, Math.sin(a) * halfWidth, 0), p = local.clone().applyQuaternion(rotation).add(center), n = native(p);
            positions.push(...p.toArray());
            uvs.push(n[0] / 473, 1 - n[1] / 743);
            nativeCoords.push(...n);
            vertexSection.push(r);
            vertexLocal.push(...local.toArray());
            if (r < rings) {
                const i = r * sides + s, j = r * sides + (s + 1) % sides, k = i + sides, l = j + sides;
                indices.push(i, j, k, j, l, k);
            }
        }
        previousTangent.copy(tangent);
    }
    for (const [r, reverse] of [[0, true], [rings, false]]) {
        const id = positions.length / 3, p = sections[r].center, n = native(p);
        positions.push(...p.toArray());
        uvs.push(n[0] / 473, 1 - n[1] / 743);
        nativeCoords.push(...n);
        vertexSection.push(r);
        vertexLocal.push(0, 0, 0);
        const base = r * sides;
        for (let s = 0; s < sides; s++) {
            const a = base + s, b = base + (s + 1) % sides;
            indices.push(id, ...(reverse ? [b, a] : [a, b]));
        }
    }
    const appearance = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", changedVertices: 0 };
    if (input?.triangles.length) {
        const sampler = makeGoldFrontAppearanceSampler(bounds, input);
        let maximumRecess = 0;
        for (let i = 0; i < positions.length / 3; i++) {
            const section = sections[vertexSection[i]];
            if (section.station <= .7)
                continue;
            const p = new T.Vector3().fromArray(positions, i * 3);
            if (p.x <= section.center.x)
                continue;
            const n = native(p), sample = sampler.sample(n[0], n[1]);
            if (!sample)
                continue;
            const taper = Math.min(1, (section.station - .7) / .1), blend = taper * taper * (3 - 2 * taper), clearance = H * .0008 * (sample.inside ? Math.min(1, sample.boundaryDistance / 2.5) ** 2 * (3 - 2 * Math.min(1, sample.boundaryDistance / 2.5)) : 0);
            const recess = Math.max(0, p.x - (sample.depth - clearance)) * sample.influence * blend;
            if (recess <= 0)
                continue;
            p.x -= recess;
            positions[i * 3] = p.x;
            const local = p.clone().sub(section.center).applyQuaternion(section.rotation.clone().invert());
            vertexLocal.splice(i * 3, 3, ...local.toArray());
            maximumRecess = Math.max(maximumRecess, recess);
            appearance.changedVertices++;
        }
        Object.assign(appearance, { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", maximumRecess, sampler: sampler.receipt });
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const anchors = { shoulder: points[0].clone(), elbow: points[4].clone(), carpal: points[7].clone(), palm: points[10].clone() }, anchorStations = { shoulder: 0, elbow: .4, carpal: .7, palm: 1 };
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", coordinateSystem: 'Source root-local Point. Local section basis[Xdepthnormal,Ywidthside,Ztangent], coherent parallel transport.', controls, anchorStations, anchors: Object.fromEntries(Object.entries(anchors).map(([k, p]) => [k, { point: p.toArray(), native: native(p) }])), sections: sections.map(s => ({ station: s.station, center: s.center.toArray(), rotation: s.rotation.toArray(), halfWidth: s.halfWidth, halfDepth: s.halfDepth })), rings: rings + 1, sides, vertices: positions.length / 3, triangles: indices.length / 3, materialRule: 'Every ring has one unique intrinsic station; no Gold-projection or Euclidean-carrier weighting and no down/up material branches merged by nativeY.', limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    receipt.appearance = appearance;
    geometry.userData.sharedWingMass = true;
    geometry.userData.intrinsicCage = receipt;
    return { geometry, sections, vertexSection: new Int32Array(vertexSection), vertexLocal: new Float32Array(vertexLocal), nativeCoordinates: new Float32Array(nativeCoords), anchors, anchorStations, receipt };
}
