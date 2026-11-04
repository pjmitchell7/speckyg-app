import * as T from 'three';
import { originalToIsolated } from "../palmGeometry/sourceTools.js";
export function addFoldedPalmWebV3(root, w, bounds, texture) {
    w.update('point', 1);
    root.updateWorldMatrix(true, true);
    const h = w.handles.find((h) => h.sign < 0).hand, poster = texture.userData.originalArtwork ?? texture;
    const H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y;
    const physical = (x, y, depth) => { const [u, v] = originalToIsolated(x, y); return new T.Vector3(depth, bounds.min.y + u / 984 * B, bounds.min.z + (1573 - v) / 1561 * H); };
    const toHand = h.group.matrixWorld.clone().invert().multiply(root.matrixWorld);
    const outline = [[178, 422], [187, 418], [199, 416], [212, 410], [220, 410], [224, 415], [221, 424], [216, 431], [204, 433], [190, 431], [180, 428]];
    const center = [201, 424], rings = 12, n = outline.length, positions = [], uv = [], indices = [];
    function add(x, y, depth) { const p = physical(x, y, depth).applyMatrix4(toHand); positions.push(...p.toArray()); uv.push(x / 473, 1 - y / 743); return positions.length / 3 - 1; }
    const depth = (x) => .250 - .00125 * (x - 178);
    const frontCenter = add(...center, depth(center[0])), backCenter = add(...center, depth(center[0]) - .012), front = [], back = [];
    for (let r = 1; r <= rings; r++) {
        const t = r / rings, frontRing = [], backRing = [];
        for (const p of outline) {
            const x = T.MathUtils.lerp(center[0], p[0], t), y = T.MathUtils.lerp(center[1], p[1], t), crown = Math.cos(t * Math.PI / 2);
            frontRing.push(add(x, y, depth(x) + .0015 * Math.sin(t * Math.PI)));
            backRing.push(add(x, y, depth(x) - .012));
        }
        front.push(frontRing);
        back.push(backRing);
    }
    for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        indices.push(frontCenter, front[0][j], front[0][k], backCenter, back[0][k], back[0][j]);
    }
    for (let r = 0; r < rings - 1; r++)
        for (let j = 0; j < n; j++) {
            const k = (j + 1) % n, a = front[r][j], b = front[r][k], c = front[r + 1][j], d = front[r + 1][k];
            indices.push(a, c, b, b, c, d);
            const e = back[r][j], f = back[r][k], g = back[r + 1][j], hh = back[r + 1][k];
            indices.push(e, f, g, f, hh, g);
        }
    for (let j = 0; j < n; j++) {
        const k = (j + 1) % n, a = front.at(-1)[j], b = front.at(-1)[k], c = back.at(-1)[j], d = back.at(-1)[k];
        indices.push(a, c, b, b, c, d);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    let volume = 0;
    const p = geometry.getAttribute('position');
    for (let k = 0; k < indices.length; k += 3) {
        const a = new T.Vector3().fromBufferAttribute(p, indices[k]), b = new T.Vector3().fromBufferAttribute(p, indices[k + 1]), c = new T.Vector3().fromBufferAttribute(p, indices[k + 2]);
        volume += a.dot(b.cross(c)) / 6;
    }
    if (volume < 0) {
        for (let k = 0; k < indices.length; k += 3)
            [indices[k + 1], indices[k + 2]] = [indices[k + 2], indices[k + 1]];
        geometry.setIndex(indices);
        volume = -volume;
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const material = new T.MeshStandardMaterial({ map: poster, roughness: .9, emissive: 0xffffff, emissiveMap: poster, emissiveIntensity: .08 }), mesh = new T.Mesh(geometry, material);
    mesh.name = 'Inferred closed folded palm web V3 with Gold-embedded crease root';
    mesh.userData.sharedWingMassContext = true;
    mesh.userData.foldedPalmWeb = true;
    h.group.add(mesh);
    root.updateWorldMatrix(true, true);
    return { ...w, foldedPalmWeb: { mesh, receipt: { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", outline, center, depthRule: 'Front SourceX=.250-.00125*(nativeX-178), plus .0015 smooth crown; back .012 deeper. Fixed analytic inclined tissue volume, no body-field clamp or posed warp.', rootControl: { native: [180, 422], sourceDepth: .243 }, priorVersions: 'V1 had Brown ownership loss/unproved root; V2 passed projected ownership but web winding exposed sidewall orientation inconsistency. Both preserved.', vertices: positions.length / 3, triangles: indices.length / 3, signedVolume: volume, limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] } } };
}
