import * as T from 'three';
import { originalToIsolated, isolatedToOriginal, sourceHandAnchor } from "../palmGeometry/sourceTools.js";
export function buildPointMassGeometry(bounds) {
    const H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y;
    const physical = (x, y, depth) => { const [u, v] = originalToIsolated(x, y); return new T.Vector3(depth, bounds.min.y + u / 984 * B, bounds.min.z + (1573 - v) / 1561 * H); };
    const native = (p) => isolatedToOriginal((p.y - bounds.min.y) / B * 984, 1573 - (p.z - bounds.min.z) / H * 1561);
    const scaleDepth = (x) => x / 1.0095916092 * H;
    const profiles = [
        [325.51, 223.6, 224.4, .064, .056],
        [331, 182, 212, .196, .128],
        [340, 170, 213, .211, .128],
        [355, 160, 222, .221, .132],
        [375, 151, 228, .234, .145],
        [393, 145, 222, .249, .157],
        [413, 141, 213, .271, .168],
        [435, 140, 218, .281, .178],
        [457, 142, 211, .283, .183],
        [477, 149, 203, .276, .190],
        [493, 164, 193, .257, .200],
        [503, 181, 185, .230, .209],
    ];
    const interp = (y, k) => {
        let i = 0;
        while (i < profiles.length - 2 && y > profiles[i + 1][0])
            i++;
        const a = profiles[i], b = profiles[i + 1], d = b[0] - a[0], u = T.MathUtils.clamp((y - a[0]) / d, 0, 1);
        const before = profiles[Math.max(0, i - 1)], after = profiles[Math.min(profiles.length - 1, i + 2)];
        const ma = (b[k] - before[k]) / (b[0] - before[0]), mb = (after[k] - a[k]) / (after[0] - a[0]);
        return (2 * u * u * u - 3 * u * u + 1) * a[k] + (u * u * u - 2 * u * u + u) * d * ma + (-2 * u * u * u + 3 * u * u) * b[k] + (u * u * u - u * u) * d * mb;
    };
    const anchor = sourceHandAnchor(bounds);
    const handLandmarks = {
        upperDigitBase: anchor.clone().add(new T.Vector3(-.016836014861, .026833880534, .140535696184)),
        sideDigitBase: anchor.clone().add(new T.Vector3(-.009777107728941505, .03752179902988326, .06261986540115948)),
        frontLobeBase: anchor.clone().add(new T.Vector3(-.003465, -.028176848827982437, .05856053600066019)),
    };
    const anchors = {
        shoulder: physical(224.014997160009, 325.506537612786, scaleDepth(.06)),
        elbow: physical(165.994708944368, 425.242010752411, scaleDepth(.111495156966781)),
        carpal: anchor.clone(),
        palm: physical(187, 426, scaleDepth(.264)),
    };
    const positions = [], uvs = [], nativeCoords = [], indices = [], weights = [], ownership = [], regionNames = ['shoulder', 'elbow', 'carpal', 'palm'];
    function append(p) {
        const n = native(p);
        positions.push(...p.toArray());
        uvs.push(n[0] / 473, 1 - n[1] / 743);
        nativeCoords.push(...n);
        const sigma = H * .083, raw = regionNames.map(name => Math.exp(-p.distanceToSquared(anchors[name]) / (2 * sigma * sigma)) + 1e-9), sum = raw.reduce((a, b) => a + b, 0), ws = raw.map(v => v / sum);
        const smooth = (x) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
        const palmAttachment = smooth((p.x - scaleDepth(.210)) / scaleDepth(.018)) * smooth((n[1] - 369) / 14);
        for (let k = 0; k < 4; k++)
            ws[k] *= 1 - palmAttachment;
        ws[3] += palmAttachment;
        weights.push(...ws);
        ownership.push(ws.reduce((s, w, i) => s + w * i / 3, 0));
    }
    const rings = 88, sides = 48, start = profiles[0][0], end = profiles[profiles.length - 1][0], sectionLedger = [];
    for (let r = 0; r <= rings; r++) {
        const y = T.MathUtils.lerp(start, end, r / rings), left = interp(y, 1), right = interp(y, 2), middle = (left + right) / 2, half = (right - left) / 2;
        const front = scaleDepth(interp(y, 3)), back = scaleDepth(interp(y, 4)), depthCentre = (front + back) / 2, depthRadius = (front - back) / 2;
        if (!(half > 0 && depthRadius > 0))
            throw Error('Nonpositive shared Gold section');
        for (let s = 0; s < sides; s++) {
            const a = s / sides * Math.PI * 2, lateral = Math.sin(a), face = Math.cos(a), nx = middle + half * lateral;
            const cheek = H * .0032 * Math.max(0, face) * Math.sin(Math.PI * r / rings) ** 2 * (.55 + .45 * lateral);
            append(physical(nx, y, depthCentre + face * depthRadius + cheek));
            if (r < rings) {
                const i = r * sides + s, j = r * sides + (s + 1) % sides, k = i + sides, l = j + sides;
                indices.push(i, k, j, j, k, l);
            }
        }
        sectionLedger.push({ r, nativeY: y, left, right, anteriorX: front, posteriorX: back, halfWidthNative: half });
    }
    for (const [r, reverse] of [[0, true], [rings, false]]) {
        const base = r * sides, p = new T.Vector3();
        for (let s = 0; s < sides; s++)
            p.add(new T.Vector3().fromArray(positions, (base + s) * 3));
        p.divideScalar(sides);
        const id = positions.length / 3;
        append(p);
        for (let s = 0; s < sides; s++) {
            const a = base + s, b = base + (s + 1) % sides;
            indices.push(id, ...(reverse ? [a, b] : [b, a]));
        }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const vertexOwnership = new Float32Array(ownership), regionWeights = new Float32Array(weights), nativeCoordinates = new Float32Array(nativeCoords);
    geometry.setAttribute('massOwnership', new T.BufferAttribute(vertexOwnership, 1));
    geometry.setAttribute('massRegionWeights', new T.BufferAttribute(regionWeights, 4));
    const receipt = {
        scope: "Reference-derived runtime geometry with inferred hidden anatomy.",
        coordinateSystem: 'Source XYZ, root-local Point. +X is source-facing depth; native473x743 photo UVs preserve original registration.',
        profiles, sections: sectionLedger, vertices: positions.length / 3, triangles: indices.length / 3,
        anchors: Object.fromEntries(regionNames.map(name => [name, { point: anchors[name].toArray(), native: native(anchors[name]) }])),
        handLandmarks: Object.fromEntries(Object.entries(handLandmarks).map(([name, p]) => [name, { point: p.toArray(), native: native(p) }])),
        landmarkStatus: { upperDigitBase: 'Measured current AUj source opening centre, not immutable anatomy.', sideDigitBase: 'Exact current AUj source thumb root, rebindable inferred anatomy.', frontLobeBase: 'Exact current AUj middle Gold lobe base, source-native155/447.' },
        ownership: 'Continuous Gaussian partition of source-space shoulder/elbow/carpal/palm anchors plus smooth anterior Gold-lobe attachment field reaching exact palm-carrier ownership atX>=.228Hreference/nativeY>=383. All four weights normalized. No nearest-branch jump.',
        preservedAppearanceTargets: 'Photographed Gold shoulder backing, dark projection separation, front Gold lobe bases and meaningful recesses; old hidden depth/back mesh and3231 count are not invariants.',
        limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."],
    };
    geometry.userData.sharedWingMass = true;
    geometry.userData.sharedWingMassConstruction = receipt;
    return { geometry, anchors, vertexOwnership, regionWeights, nativeCoordinates, handLandmarks, receipt };
}
