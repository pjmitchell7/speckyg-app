import * as T from 'three';
import { createIndependentWristJointMass } from "../rig/wristAssembly.js";
import { makeSplitCoreGeometry } from "./tissueGeometry.js";
import { createFeatherGoldMaterial } from "./featherGoldMaterial.js";
import { replaceCurvedFeatherRootPrefixes } from "./featherRoots.js";
import { addShoulderGoldPlumes } from "./shoulderGoldPlumes.js";
import { withActualWingReach } from "../geometry/actualReachDiagnostics.js";
export function createAnatomicalCorePlumageV2(root, bounds, texture) { const base = createIndependentWristJointMass(root, bounds, texture, { buildGeometry: makeSplitCoreGeometry(root), createMaterial: createFeatherGoldMaterial }); return withActualWingReach(root, addShoulderGoldPlumes(root, replaceCurvedFeatherRootPrefixes(root, base, bounds), bounds, texture)); }
