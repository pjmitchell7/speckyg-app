import * as T from 'three';
import { createGradientSafeGoldChartFullFactoryRoot } from "../legacyWing/baseWings.js";
import { createRetessellatedRootHandV3 as createReferenceHand } from "./roundedHand.js";
export function createPairedRootV3Wings(root, bounds, texture, _handFactory) {
    const poster = texture.userData.originalArtwork ?? texture;
    const paired = (b, _t, o) => createReferenceHand(b, poster, o);
    const wings = createGradientSafeGoldChartFullFactoryRoot(root, bounds, texture, paired);
    const near = wings.handles.find(h => h.sign < 0)?.hand;
    if (!near || typeof near.setPoseState !== 'function' || typeof near.getPalmCarrier !== 'function')
        throw Error('Paired AUL requires pose-aware near-hand and actual Gold carrier capabilities');
    if (near.getPalmCarrier() !== near.group)
        throw Error('Paired AUL Gold carrier identity mismatch');
    return wings;
}
