import * as T from 'three';
const names = ['shoulder', 'elbow', 'carpal', 'palm'];
const knots = [0, .36, .74, 1];
const smooth = (x) => x * x * (3 - 2 * x);
export function capturePointCarrierFrames(root, carriers) {
    root.updateWorldMatrix(true, true);
    const inverseRoot = root.matrixWorld.clone().invert();
    return Object.fromEntries(names.map(name => [name,
        inverseRoot.clone().multiply(carriers[name].matrixWorld)]));
}
export function createSharedMassDeformer(input, root, carriers, sourceFrames) {
    const position = input.geometry.getAttribute('position');
    if (!position || input.vertexOwnership.length !== position.count)
        throw new Error('Shared mass ownership count mismatch');
    if (input.regionWeights && input.regionWeights.length !== 4 * position.count)
        throw new Error('Shared mass regionWeights stride must be four');
    const geometry = input.geometry.clone(), canonical = Float32Array.from(position.array);
    const sourceNormals = input.geometry.getAttribute('normal');
    const canonicalNormals = sourceNormals ? Float32Array.from(sourceNormals.array) : undefined;
    const weights = new Float64Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
        if (input.regionWeights) {
            let sum = 0;
            for (let j = 0; j < 4; j++) {
                const w = input.regionWeights[4 * i + j];
                if (!Number.isFinite(w) || w < 0)
                    throw new Error('Invalid shared mass weight');
                weights[4 * i + j] = w;
                sum += w;
            }
            if (sum <= 0)
                throw new Error('Empty shared mass weights');
            for (let j = 0; j < 4; j++)
                weights[4 * i + j] /= sum;
        }
        else {
            const u = input.vertexOwnership[i];
            if (!Number.isFinite(u) || u < 0 || u > 1)
                throw new Error('Ownership outside [0,1]');
            let k = 0;
            while (k < 2 && u > knots[k + 1])
                k++;
            const t = smooth(T.MathUtils.clamp((u - knots[k]) / (knots[k + 1] - knots[k]), 0, 1));
            weights[4 * i + k] = 1 - t;
            weights[4 * i + k + 1] = t;
        }
    }
    const inverseSource = names.map(name => sourceFrames[name].clone().invert());
    const p = new T.Vector3(), translation = new T.Vector3(), scale = new T.Vector3();
    const real = names.map(() => new T.Quaternion()), dual = names.map(() => new T.Quaternion());
    let lastReceipt;
    function update() {
        root.updateWorldMatrix(true, true);
        const inverseRoot = root.matrixWorld.clone().invert();
        let maxIdentityDelta = 0;
        const palette = names.map((name, i) => inverseRoot.clone().multiply(carriers[name].matrixWorld).multiply(inverseSource[i]));
        for (let i = 0; i < 4; i++) {
            const m = palette[i];
            m.decompose(translation, real[i], scale);
            if (Math.max(Math.abs(scale.x - 1), Math.abs(scale.y - 1), Math.abs(scale.z - 1)) > 1e-5)
                throw new Error('Shared mass carriers must be rigid relative to root; scale the avatar parent instead');
            dual[i].set(translation.x, translation.y, translation.z, 0).multiply(real[i]);
            dual[i].set(dual[i].x * .5, dual[i].y * .5, dual[i].z * .5, dual[i].w * .5);
            for (let k = 0; k < 16; k++)
                maxIdentityDelta = Math.max(maxIdentityDelta, Math.abs(m.elements[k] - (k % 5 === 0 ? 1 : 0)));
        }
        const output = geometry.getAttribute('position');
        const canonicalIdentity = maxIdentityDelta < 1e-10;
        if (canonicalIdentity) {
            output.array.set(canonical);
            if (canonicalNormals)
                geometry.getAttribute('normal').array.set(canonicalNormals);
        }
        else {
            for (let i = 0; i < position.count; i++) {
                let dominant = 0;
                for (let j = 1; j < 4; j++)
                    if (weights[4 * i + j] > weights[4 * i + dominant])
                        dominant = j;
                let rx = 0, ry = 0, rz = 0, rw = 0, dx = 0, dy = 0, dz = 0, dw = 0;
                for (let j = 0; j < 4; j++) {
                    const w = weights[4 * i + j] * (real[j].dot(real[dominant]) < 0 ? -1 : 1);
                    rx += w * real[j].x;
                    ry += w * real[j].y;
                    rz += w * real[j].z;
                    rw += w * real[j].w;
                    dx += w * dual[j].x;
                    dy += w * dual[j].y;
                    dz += w * dual[j].z;
                    dw += w * dual[j].w;
                }
                const length = Math.hypot(rx, ry, rz, rw);
                if (length < 1e-8)
                    throw new Error('Degenerate shared mass quaternion blend');
                rx /= length;
                ry /= length;
                rz /= length;
                rw /= length;
                dx /= length;
                dy /= length;
                dz /= length;
                dw /= length;
                const dot = rx * dx + ry * dy + rz * dz + rw * dw;
                dx -= dot * rx;
                dy -= dot * ry;
                dz -= dot * rz;
                dw -= dot * rw;
                const rotation = new T.Quaternion(rx, ry, rz, rw), tq = new T.Quaternion(dx, dy, dz, dw).multiply(rotation.clone().conjugate());
                p.fromArray(canonical, i * 3).applyQuaternion(rotation).add(translation.set(2 * tq.x, 2 * tq.y, 2 * tq.z));
                if (!Number.isFinite(p.lengthSq()))
                    throw new Error('Non-finite shared mass deformation');
                output.setXYZ(i, p.x, p.y, p.z);
            }
            geometry.computeVertexNormals();
        }
        output.needsUpdate = true;
        if (geometry.getAttribute('normal'))
            geometry.getAttribute('normal').needsUpdate = true;
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        return lastReceipt = { canonicalIdentity, maxIdentityDelta, vertexCount: position.count,
            palette: palette.map(m => m.toArray()), carrierPolicy: 'Actual root-relative Point frames; palm includes Gold-hand rotation; persistent normalized dual-quaternion blend',
            scope: "Reference-derived runtime geometry with inferred hidden anatomy." };
    }
    return { geometry, update, weights, sourceFrames, get receipt() { return lastReceipt; } };
}
