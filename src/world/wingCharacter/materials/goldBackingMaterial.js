import * as T from 'three';
import { isolatedToOriginal } from "../palmGeometry/sourceTools.js";
export function buildGoldMaterialOwnership(bounds, geometry, occluders, vertexSection, sections) {
    const width = 473, height = 743, H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y, front = new Float32Array(width * height).fill(-Infinity), other = new Float32Array(width * height).fill(-Infinity), roleIds = new Int32Array(width * height).fill(-1), roles = [...new Set(occluders.map(t => t.role))];
    const project = (p) => { const n = isolatedToOriginal((p.y - bounds.min.y) / B * 984, 1573 - (p.z - bounds.min.z) / H * 1561); return { x: n[0], y: n[1], depth: p.x }; };
    function raster(positions, target, role = -1) { const [a, b, c] = positions.map(project), det = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); if (Math.abs(det) < 1e-12)
        return; const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))), x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x))), y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))), y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y))); for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
            const px = x + .5, py = y + .5, u = ((px - a.x) * (c.y - a.y) - (py - a.y) * (c.x - a.x)) / det, v = ((b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x)) / det;
            if (u >= 0 && v >= 0 && u + v <= 1) {
                const d = a.depth * (1 - u - v) + b.depth * u + c.depth * v, id = y * width + x;
                if (d > target[id]) {
                    target[id] = d;
                    if (role >= 0)
                        roleIds[id] = role;
                }
            }
        } }
    const p = geometry.getAttribute('position'), ix = geometry.index;
    for (let k = 0; k < ix.count; k += 3)
        raster([0, 1, 2].map(j => new T.Vector3().fromBufferAttribute(p, ix.getX(k + j))), front);
    for (const t of occluders)
        raster(t.positions, other, roles.indexOf(t.role));
    const mask = new Uint8Array(width * height), counts = {};
    let visibleOriginal = 0, inferred = 0;
    for (let i = 0; i < mask.length; i++)
        if (Number.isFinite(front[i])) {
            if (other[i] > front[i] + H * 1e-6) {
                mask[i] = 255;
                inferred++;
                const role = roles[roleIds[i]] ?? 'unknown';
                counts[role] = (counts[role] ?? 0) + 1;
            }
            else
                visibleOriginal++;
        }
    const goldUv = [];
    for (let i = 0; i < p.count; i++) {
        const r = vertexSection[i], s = sections[r], local = new T.Vector3().fromBufferAttribute(p, i).sub(s.center).applyQuaternion(s.rotation.clone().invert()), across = T.MathUtils.clamp(local.y / Math.max(s.halfWidth, H * .001), -1, 1);
        goldUv.push((209.5 + 4.0 * across) / 473, 1 - (351.5 + 23 * T.MathUtils.clamp(s.station, 0, 1)) / 743);
    }
    geometry.setAttribute('inferredGoldUv', new T.Float32BufferAttribute(goldUv, 2));
    return { width, height, mask, frontDepth: front, occluderDepth: other, roles, roleIds, receipt: { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", ready: true, sourceOccluderTriangles: occluders.length, inferredPixels: inferred, visibleOriginalPixels: visibleOriginal, occluderCounts: counts, goldPatchNative: { x: [205.5, 213.5], y: [351.5, 374.5] }, limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] } };
}
export function createGoldBackingMaterial(poster, geometry) {
    const data = geometry.userData.goldMaterialOwnership;
    if (!data?.receipt?.ready)
        throw Error('Actual Point Gold ownership mask required');
    const ownership = new T.DataTexture(data.mask, data.width, data.height, T.RedFormat, T.UnsignedByteType);
    ownership.minFilter = T.LinearFilter;
    ownership.magFilter = T.LinearFilter;
    ownership.generateMipmaps = false;
    ownership.needsUpdate = true;
    const material = new T.MeshStandardMaterial({ map: poster, roughness: .88, emissive: 0xffffff, emissiveMap: poster, emissiveIntensity: .08 });
    material.name = 'Source-visible Gold plus explicitly inferred disoccluded backing';
    material.onBeforeCompile = shader => {
        shader.uniforms.uGoldOwnership = { value: ownership };
        shader.vertexShader = 'attribute vec2 inferredGoldUv; varying vec2 vInferredGoldUv; varying vec2 vGoldSourceUv;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvInferredGoldUv=inferredGoldUv;vGoldSourceUv=uv;');
        shader.fragmentShader = 'uniform sampler2D uGoldOwnership; varying vec2 vInferredGoldUv; varying vec2 vGoldSourceUv;\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '\n#ifdef USE_MAP\nfloat goldOwned=texture2D(uGoldOwnership,vec2(vGoldSourceUv.x,1.0-vGoldSourceUv.y)).r;\nvec4 sampledDiffuseColor=mix(texture2D(map,vMapUv),texture2D(map,vInferredGoldUv),goldOwned);\ndiffuseColor*=sampledDiffuseColor;\n#endif\n');
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '\n#ifdef USE_EMISSIVEMAP\nfloat goldEmissionOwned=texture2D(uGoldOwnership,vec2(vGoldSourceUv.x,1.0-vGoldSourceUv.y)).r;\nvec3 goldEmission=mix(texture2D(emissiveMap,vEmissiveMapUv).rgb,texture2D(emissiveMap,vInferredGoldUv).rgb,goldEmissionOwned);\ntotalEmissiveRadiance*=goldEmission;\n#endif\n');
    };
    material.customProgramCacheKey = () => 'source-gold-occlusion-ownership-v1';
    material.userData.goldMaterialOwnership = data.receipt;
    material.addEventListener('dispose', () => ownership.dispose());
    return material;
}
