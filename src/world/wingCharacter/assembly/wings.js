import * as T from 'three';
import { createAnatomicalCorePlumageV2 } from "../plumage/plumage.js";
import { addFoldedPalmWebV3 } from "../hand/palmCrease.js";
import { installAnchoredBrownPathsV2 } from "../hand/fingerPaths.js";
import { installCrossFingerSettle } from "../hand/crossedFingers.js";
export function createAnatomicalWingHandMassV2(root, bounds, texture) {
    const base = createAnatomicalCorePlumageV2(root, bounds, texture);
    const w = addFoldedPalmWebV3(root, base, bounds, texture);
    const anchored = installAnchoredBrownPathsV2(w.handles.find((h) => h.sign < 0).hand);
    const current = { ...w, anchoredBrownPaths: anchored };
    const settled = installCrossFingerSettle(root, current);
    return { ...current, crossFingerSettle: settled };
}
