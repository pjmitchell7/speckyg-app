import * as T from 'three';
import { prepareReferenceBody } from "../body/bodySupport.js";
import { createAnatomicalWingHandMassV2 } from "./wings.js";
export function createArticulatedWings(root, bounds, texture) {
    if (!texture?.userData.originalArtwork)
        throw Error('Actual original artwork required');
    const body = prepareReferenceBody(root, bounds, texture);
    const w = createAnatomicalWingHandMassV2(root, bounds, texture);
    Object.assign(w.diagnostics, { bodyRepair: body, sharedMass: w.sharedMass.receipt,
        combinedScope: "Reference-derived runtime geometry with inferred hidden anatomy." });
    return { ...w, diagnostics: w.diagnostics };
}
