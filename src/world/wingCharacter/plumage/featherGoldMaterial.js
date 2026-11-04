import * as T from 'three';
import { createGoldBackingMaterial } from "../materials/goldBackingMaterial.js";
export function createFeatherGoldMaterial(poster, g) {
    Object.assign(g.userData.goldMaterialOwnership.receipt, { goldPatchNative: { x: [235, 261], y: [306, 331] }, hiddenFeatherMaterial: 'Authored Gold hue/luminance floor and procedural shaft/barbs. Source-Gold patch supplies bounded luminance only; no raw photographed Brown/context RGB on hidden/backside material.' });
    const material = createGoldBackingMaterial(poster, g), baseCompile = material.onBeforeCompile;
    material.name = 'Source-visible Gold and authored shaded hidden feather Gold';
    material.onBeforeCompile = (shader, renderer) => {
        baseCompile(shader, renderer);
        shader.vertexShader = 'attribute vec2 featherUnit; attribute float sourceFacing; varying vec2 vFeatherUnit; varying float vSourceFacing;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvFeatherUnit=featherUnit;vSourceFacing=sourceFacing;');
        shader.fragmentShader = 'varying vec2 vFeatherUnit; varying float vSourceFacing;\n' + shader.fragmentShader;
        const mask = 'texture2D(uGoldOwnership,vec2(vGoldSourceUv.x,1.0-vGoldSourceUv.y)).r';
        shader.fragmentShader = shader.fragmentShader.replace('float goldOwned=' + mask + ';', 'float goldOwned=max(' + mask + ',1.0-vSourceFacing);').replace('float goldEmissionOwned=' + mask + ';', 'float goldEmissionOwned=max(' + mask + ',1.0-vSourceFacing);');
        shader.fragmentShader = shader.fragmentShader.replace('diffuseColor*=sampledDiffuseColor;', `float featherLuma=clamp(dot(texture2D(map,vInferredGoldUv).rgb,vec3(.2126,.7152,.0722)),.35,.95);
 vec3 authoredFeatherGold=mix(vec3(.49,.245,.035),vec3(.98,.74,.19),featherLuma);
 float featherBarbs=.94+.035*sin(vFeatherUnit.y*185.0+abs(vFeatherUnit.x)*75.0);
 float featherShaft=.95+.05*exp(-pow(vFeatherUnit.x*8.0,2.0));
 sampledDiffuseColor.rgb=mix(sampledDiffuseColor.rgb,authoredFeatherGold*featherBarbs*featherShaft,goldOwned);
 diffuseColor*=sampledDiffuseColor;`);
        shader.fragmentShader = shader.fragmentShader.replace('totalEmissiveRadiance*=goldEmission;', 'goldEmission=mix(goldEmission,vec3(.79,.50,.12)*.65,goldEmissionOwned);\ntotalEmissiveRadiance*=goldEmission;');
    };
    material.customProgramCacheKey = () => 'anatomical-source-safe-hidden-feather-gold-v1';
    return material;
}
export function addCoreGoldAttributes(g, input) { const p = g.getAttribute('position'), unit = [], facing = [], safe = []; for (let i = 0; i < p.count; i++) {
    const r = input.vertexSection[i], local = new T.Vector3().fromArray(input.vertexLocal, i * 3), across = T.MathUtils.clamp(local.y / Math.max(input.sections[r].halfWidth, .001), -1, 1), t = input.sections[r].station;
    unit.push(across, t);
    facing.push(1);
    safe.push((235 + 26 * (across * .5 + .5)) / 473, 1 - (306 + 25 * t) / 743);
} g.setAttribute('featherUnit', new T.Float32BufferAttribute(unit, 2)); g.setAttribute('sourceFacing', new T.Float32BufferAttribute(facing, 1)); g.setAttribute('inferredGoldUv', new T.Float32BufferAttribute(safe, 2)); }
