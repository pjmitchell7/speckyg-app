import type {Group,Box3,Texture} from 'three';
import {createArticulatedWings as createWingCharacter} from './wingCharacter/index.js';

/** Reference-derived 3D wings, material joints and gesture-aware hands. */
export function createArticulatedWings(root:Group,bounds:Box3,texture?:Texture){
 const wings=createWingCharacter(root,bounds,texture);
 const diagnostics=Object.assign(wings.diagnostics,{maxDisplacement:wings.diagnostics.maxDisplacement??0});
 return {...wings,diagnostics};
}
