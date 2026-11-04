import type {Group,Box3,Texture} from 'three';
export type WingPose='rest'|'point'|'stretch'|'crossed';
export interface WingDiagnostics {geometryVertices:number;maxDisplacement?:number;leftReach:number[];rightReach:number[];leftWorldReach:number[];rightWorldReach:number[];maxBoneLengthError:number;[key:string]:unknown;}
export interface WingRuntime {diagnostics:WingDiagnostics;update(kind:WingPose,amount:number):unknown;setPose(kind:WingPose,amount:number):unknown;dispose():void;[key:string]:unknown;}
export function createArticulatedWings(root:Group,bounds:Box3,texture?:Texture):WingRuntime;
