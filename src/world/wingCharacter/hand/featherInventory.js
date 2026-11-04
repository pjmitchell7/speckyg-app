import * as T from 'three';
import { createPairedRootV3Wings as createInitializedGoldChartFullFactoryRoot } from "./wingBase.js";
export function createNineTracedFeatherInventory(root, bounds, texture, handFactory) {
    const w = createInitializedGoldChartFullFactoryRoot(root, bounds, texture, handFactory), near = w.handles.find(h => h.sign < 0), g = near.mesh.geometry, ix = g.index, ranges = near.mesh.userData.goldLayerPrototype.goldFeatherRanges, oldFeathers = [...near.feathers];
    if (ranges.length !== 26)
        throw Error('Expected exactly26 inferred Point-buried near goldLayout scales');
    const removedBoneIds = oldFeathers.map((f, i) => f.gold && !f.gold.sourceStandOff ? 3 + i : -1).filter(i => i >= 0);
    if (removedBoneIds.length !== 26)
        throw Error('Inferred scale/bone inventory mismatch');
    const stem = near.mesh.userData.sourceOverhangStem;
    if (!stem || stem.count !== 52)
        throw Error('Expected the added52-vertex inferred source-overhang stem');
    const removalRanges = [...ranges.map(r => ({ ...r, kind: 'inferred goldLayout scale' })), { ...stem, kind: 'inferred added source-overhang shaft' }], indices = [], removedFaces = [], removedStemFaces = [], mixed = [];
    for (let f = 0; f < ix.count / 3; f++) {
        const ids = [0, 1, 2].map(j => ix.getX(f * 3 + j)), owners = ids.map(id => removalRanges.findIndex(r => id >= r.start && id < r.start + r.count));
        if (owners.every(i => i < 0))
            indices.push(...ids);
        else if (owners[0] >= 0 && owners.every(i => i === owners[0])) {
            removedFaces.push(f);
            if (owners[0] === 26)
                removedStemFaces.push(f);
        }
        else
            mixed.push(f);
    }
    if (mixed.length)
        throw Error('Inferred scale removal would cross a real component face ' + mixed.slice(0, 8));
    g.setIndex(indices);
    const retained = oldFeathers.filter(f => !f.gold || f.gold.sourceStandOff);
    near.feathers.splice(0, near.feathers.length, ...retained);
    if (near.feathers.length !== 9)
        throw Error('Expected exactly9 traced rigid near controls');
    const removedIds = new Set(removedBoneIds), si = g.getAttribute('skinIndex');
    let activeFacesWithRemovedBinding = 0;
    for (let f = 0; f < g.index.count; f += 3)
        if ([0, 1, 2].some(j => removedIds.has(si.getX(g.index.getX(f + j)))))
            activeFacesWithRemovedBinding++;
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", sourceFactorySHA: "runtime-source", removedComponentCount: 27, removedScaleComponentCount: 26, removedFaces: removedFaces.length, removedScaleFaces: removedFaces.length - removedStemFaces.length, removedStemFaces: removedStemFaces.length, removedOriginalFaceIds: removedFaces, removedRanges: removalRanges, removedBoneIds, remainingTracedRigidControls: near.feathers.map((f, i) => ({ retainedOrdinal: i, originalBoneId: oldFeathers.indexOf(f) + 3, name: f.bone.name, nativeRoot: f.nativeRoot.toArray(), sourceLength: f.length, classification: i === 0 ? 'source-traced gold overhang' : i <= 4 ? 'source-traced red flight' : 'source-traced green covert', depthStatus: "Reference-derived runtime geometry with inferred hidden anatomy." })), activeFacesWithRemovedBinding, unusedScaleVerticesAndSkeletonBonesPreserved: true, farWingRuntimeUnchanged: true, limits: "Interim reference-derived model; hidden anatomy and animation continue to be refined." };
    Object.assign(near.mesh.userData.goldLayerPrototype, { LEGACY_INFERRED_SCALES_REMOVED_FROM_RUNTIME: true, actualScaleSurfaceFaces: 0 });
    Object.assign(near.mesh.userData.sourceOverhangStem, { LEGACY_INFERRED_STEM_REMOVED_FROM_RUNTIME: true, actualSurfaceFaces: 0 });
    near.mesh.userData.tracedFeatherInventory = receipt;
    return { ...w, tracedFeatherInventory: receipt };
}
