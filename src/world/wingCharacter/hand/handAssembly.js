import * as T from 'three';
import { createWholeFeatherEnvelope } from "./featherEnvelope.js";
import { createRetessellatedRootHandV3 as createReferenceHand } from "./roundedHand.js";
import { buildPointCageGeometry } from "../supportCage/pointCageGeometry.js";
import { capturePointCarrierFrames } from "../supportCage/sharedMassDeformer.js";
import { createIntrinsicMassDeformer } from "../supportCage/intrinsicMassDeformer.js";
import { createLocalElbowDirectorMassDeformer } from "../supportCage/localElbowDirectorMassDeformer.js";
export function createRootV3IntrinsicWingMass(root, bounds, texture, options = {}) {
    const poster = texture.userData.originalArtwork ?? texture;
    const hand = ((b, _t, o) => createReferenceHand(b, poster, o));
    const base = createWholeFeatherEnvelope(root, bounds, texture, hand);
    base.update('point', 1);
    root.updateMatrixWorld(true);
    const h = base.handles.find(h => h.sign < 0);
    if (!h.hand)
        throw new Error('Shared mass needs the actual Gold hand carrier');
    const actualHand = h.hand;
    const carriers = { shoulder: h.shoulder, elbow: h.elbow, carpal: h.socket, palm: h.hand.group };
    h.hand.group.userData.sharedWingMassHand = true;
    const sourceFrames = capturePointCarrierFrames(root, carriers);
    const sourceFront = actualHand.rawAUd?.base.retainedMesh;
    if (!sourceFront)
        throw new Error('Interface mass requires actual paired AUL Gold front');
    const fg = sourceFront.geometry, fi = fg.index, flag = fg.getAttribute('sourcePhotoFront'), fuv = fg.getAttribute('uv');
    if (!flag || !fuv)
        throw new Error('Actual Gold front lacks ownership/UV');
    const inverseRoot = root.matrixWorld.clone().invert(), toRoot = inverseRoot.multiply(sourceFront.matrixWorld);
    const triangles = [];
    for (let k = 0; k < fi.count; k += 3) {
        const ids = [fi.getX(k), fi.getX(k + 1), fi.getX(k + 2)];
        if (!ids.every(i => flag.getX(i) > .5))
            continue;
        triangles.push({ positions: ids.map(i => sourceFront.getVertexPosition(i, new T.Vector3()).applyMatrix4(toRoot)), uv: ids.map(i => new T.Vector2().fromBufferAttribute(fuv, i)), sourceFace: k / 3 });
    }
    if (triangles.length !== 5944)
        throw new Error(`Unexpected actual source Gold front triangle count ${triangles.length}`);
    const sourceOccluders = triangles.map(t => ({ positions: t.positions, role: 'photographedGoldFront' }));
    const ownership = actualHand.getGeometryOwnership();
    const occluderMeshes = ownership.observedBrown.map(mesh => ({ mesh, role: 'observedBrown' }));
    root.traverse(o => { if (o instanceof T.Mesh && o.name === 'geometry_0')
        occluderMeshes.push({ mesh: o, role: 'nativeBody' }); });
    for (const { mesh, role } of occluderMeshes) {
        const index = mesh.geometry.index;
        if (!index)
            throw Error('Actual source occluder requires indexed geometry');
        const frame = root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        for (let k = 0; k < index.count; k += 3)
            sourceOccluders.push({ positions: [0, 1, 2].map(j => mesh.getVertexPosition(index.getX(k + j), new T.Vector3()).applyMatrix4(frame)), role });
    }
    const interfaceInput = { triangles, palmFrame: sourceFrames.palm.clone(), sourceOccluders };
    const input = (options.buildGeometry ?? buildPointCageGeometry)(bounds, interfaceInput);
    const deform = (options.createDeformer ?? createLocalElbowDirectorMassDeformer)(input, root, carriers, sourceFrames);
    const originalCoreFaces = base.wholeObjects.coreMesh.geometry.index.count / 3;
    base.wholeObjects.coreMesh.geometry.setIndex([]);
    const retiredLobes = base.wholeObjects.featherMeshes.slice(9).map(mesh => { const faces = mesh.geometry.index.count / 3; mesh.geometry.setIndex([]); return { name: mesh.name, faces }; });
    let retainedFrontFaces = 0, retiredHandFaces = 0;
    const oldBack = actualHand.rawAUd?.base.backMesh, front = actualHand.rawAUd?.base.retainedMesh;
    if (oldBack) {
        retiredHandFaces += oldBack.geometry.index.count / 3;
        oldBack.geometry.setIndex([]);
    }
    if (front) {
        const g = front.geometry, flag = g.getAttribute('sourcePhotoFront'), ix = g.index, kept = [];
        if (!flag)
            throw new Error('Missing explicit sourcePhotoFront ownership');
        for (let k = 0; k < ix.count; k += 3) {
            const ids = [ix.getX(k), ix.getX(k + 1), ix.getX(k + 2)];
            if (ids.every(i => flag.getX(i) > .5)) {
                kept.push(...ids);
                retainedFrontFaces++;
            }
            else
                retiredHandFaces++;
        }
        g.setIndex(kept);
    }
    const material = options.createMaterial?.(poster, deform.geometry) ?? new T.MeshStandardMaterial({ map: poster, roughness: .88, emissive: 0xffffff, emissiveMap: poster, emissiveIntensity: .08 });
    const mesh = new T.Mesh(deform.geometry, material);
    mesh.name = 'Intrinsic material-cage shared Point mound to open wing mass';
    mesh.userData.sharedWingMass = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    const update = (kind, amount) => { const diagnostics = base.update(kind, amount); deform.update(kind, amount); root.updateMatrixWorld(true); return diagnostics; };
    update('point', 1);
    return { ...base, update, setPose: update, pairedVolumetric: { hand: actualHand, ownership: actualHand.getGeometryOwnership(), source: "Reference-derived runtime geometry with inferred hidden anatomy.", limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." }, sharedMass: { mesh, input, deform, carriers, sourceFrames, interfaceInput,
            receipt: { sourceFrontTriangles: triangles.length, actualPointGoldTrianglesCollected: true, appearanceConformanceStatus: input.receipt?.appearance ?? null, originalCoreFaces, retiredLobes, retiredHandFaces, retainedFrontFaces,
                domain: 'Same persistent Point U-cage; orderedmaterialsections, coherent shoulder/elbow/distalwholeGoldcarrier; no spatialweightfield',
                limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." } },
        dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); base.dispose(); } };
}
