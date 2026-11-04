import { RELAXED_NEAR_REST_U } from "./restPose.js";
import { localRootRefinementNativeDomains } from "./localRootRefinementNativeDomains.js";
import { createInnerElbowRelief } from "./innerElbowRelief.js";
import { continuousNativeCharts } from "./continuousNativeCharts.js";
import * as THREE from 'three';
import { createContinuousChart } from "./roundedContinuousChartSupport.js";
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const clamp = THREE.MathUtils.clamp;
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const CROSS_CONTACT_TARGETS = { near: [.74, .50, .31], far: [.54, .45, .245] };
export const CROSS_POLE_PARAMETERS = { near: [1.3, -.65, -.8], far: [.9, .65, -.8] };
export const CROSS_GRASP_AMOUNTS = { near: .30, far: .30 };
export const sourceWingRemovalPolygons = {
    left: [[335, 701], [311, 750], [285, 799], [264, 850], [249, 909], [238, 975], [228, 1060], [232, 1130], [248, 1191], [287, 1246], [322, 1180], [344, 1109], [340, 1049], [334, 981], [322, 920], [329, 852], [351, 779], [374, 720]],
    right: [[849, 703], [884, 735], [913, 782], [932, 833], [944, 890], [946, 951], [934, 1012], [915, 1060], [887, 1108], [853, 1159], [844, 1108], [842, 1038], [848, 979], [847, 911], [845, 839], [841, 771]],
};
export function inSourceWingMask(u, h) {
    const x = u * 984, y = 1573 - h * 1561;
    return Object.values(sourceWingRemovalPolygons).some(polygon => {
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const a = polygon[i], b = polygon[j];
            if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
                inside = !inside;
        }
        return inside;
    });
}
export function createGradientSafeGoldChartFullFactoryRoot(root, bounds, texture, handFactory, domainOverride) {
    const width = bounds.max.y - bounds.min.y, height = bounds.max.z - bounds.min.z;
    const point = (u, h, d) => new THREE.Vector3(d, bounds.min.y + u * width, bounds.min.z + h * height);
    const layerMap = texture.userData.originalArtwork;
    if (!layerMap?.image)
        throw Error('Original-poster wing construction requires its preloaded originalArtwork texture.');
    const image = layerMap.image;
    if (image.width !== 473 || image.height !== 743)
        throw Error('The untouched original poster must be 473×743 pixels.');
    const uv = (x, y) => new THREE.Vector2(x / image.width, 1 - y / image.height);
    const material = new THREE.MeshStandardMaterial({ map: layerMap, color: 0xffffff, roughness: .96, metalness: 0, emissive: 0xffffff, emissiveMap: layerMap, emissiveIntensity: .08 });
    material.name = 'Untouched original-poster wing feather colour';
    material.defaultAttributeValues = { speckyNativeUv: [0, 0], speckyGoldUv: [0, 0], speckyGoldRule: [0, 0] };
    material.customProgramCacheKey = () => 'speckyg-coherent-gold-chart-explicit-gradients-v2';
    material.onBeforeCompile = shader => {
        const varyings = 'varying vec2 vSpeckyNativeUv; varying vec2 vSpeckyGoldUv; varying vec2 vSpeckyGoldRule;\n';
        shader.vertexShader = 'attribute vec2 speckyNativeUv; attribute vec2 speckyGoldUv; attribute vec2 speckyGoldRule;\n' + varyings + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvSpeckyNativeUv=speckyNativeUv; vSpeckyGoldUv=speckyGoldUv; vSpeckyGoldRule=speckyGoldRule;');
        const selector = `vec4 speckySampleGold(sampler2D atlas, vec2 fallbackUv){
      vec2 fallbackDx=dFdx(fallbackUv),fallbackDy=dFdy(fallbackUv);
      vec2 nativeDx=dFdx(vSpeckyNativeUv),nativeDy=dFdy(vSpeckyNativeUv);
      vec2 goldDx=dFdx(vSpeckyGoldUv),goldDy=dFdy(vSpeckyGoldUv);
      if(vSpeckyGoldRule.x<0.5)return textureGrad(atlas,fallbackUv,fallbackDx,fallbackDy);
      vec2 p=vec2(vSpeckyNativeUv.x*473.0,(1.0-vSpeckyNativeUv.y)*743.0);
      bool direct=vSpeckyGoldRule.y>0.5&&((p.y<390.0&&p.x<167.0)||(p.y>=390.0&&p.x<139.0));
      return textureGrad(atlas,direct?vSpeckyNativeUv:vSpeckyGoldUv,direct?nativeDx:goldDx,direct?nativeDy:goldDy);
    }\n`;
        shader.fragmentShader = varyings + selector + shader.fragmentShader;
        const map = THREE.ShaderChunk.map_fragment, emissive = THREE.ShaderChunk.emissivemap_fragment;
        if (!map.includes('texture2D( map, vMapUv )') || !emissive.includes('texture2D( emissiveMap, vEmissiveMapUv )'))
            throw Error('Installed shader chunk contract changed');
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', map.replace('texture2D( map, vMapUv )', 'speckySampleGold( map, vMapUv )')).replace('#include <emissivemap_fragment>', emissive.replace('texture2D( emissiveMap, vEmissiveMapUv )', 'speckySampleGold( emissiveMap, vEmissiveMapUv )'));
    };
    const pieces = [];
    const overhangSourceControls = [];
    const axillaryFans = new Map();
    function makeAxillaryFan(sign) {
        const leaves = [];
        for (let row = 0; row < 2; row++)
            for (let order = 0; order < 7; order++) {
                const length = height * [.074, .100, .132, .157, .141, .110, .083][order] * (row ? .56 : 1), breadth = height * (row ? .016 : .021) * (1 + (order % 3 - 1) * .07), depth = height * .0025;
                const positions = [], uvs = [], indices = [], rings = 28, sides = 16;
                for (let ring = 0; ring <= rings; ring++) {
                    const t = ring / rings, width = Math.pow(Math.sin(Math.PI * (.012 + .976 * t)), .58) * breadth * (.78 + .18 * Math.sin(t * Math.PI)), camber = Math.sin(t * Math.PI) * length * .065 - t * t * length * .014, sweep = t * t * length * .12 * (order - 3) / 3;
                    for (let side = 0; side < sides; side++) {
                        const angle = side / sides * Math.PI * 2, lateral = Math.sin(angle), front = Math.cos(angle);
                        positions.push(camber + front * depth * Math.sin((.07 + .86 * t) * Math.PI), sweep + lateral * width, t * length);
                        const rows = [[0, 140, 474, 3], [.24, 141, 504, 3], [.46, 148, 529, 5], [.73, 152, 553, 5], [1, 150, 582, 2]], segment = Math.min(rows.length - 2, rows.findIndex((r, i) => i < rows.length - 1 && t <= rows[i + 1][0])), lo = rows[Math.max(0, segment)], hi = rows[Math.max(0, segment) + 1], f = clamp((t - lo[0]) / (hi[0] - lo[0]), 0, 1), x = THREE.MathUtils.lerp(lo[1], hi[1], f), y = THREE.MathUtils.lerp(lo[2], hi[2], f), span = THREE.MathUtils.lerp(lo[3], hi[3], f);
                        const tex = uv(x + lateral * span, y);
                        uvs.push(tex.x, tex.y);
                        if (ring < rings) {
                            const a = ring * sides + side, b = ring * sides + (side + 1) % sides, c = a + sides, d = b + sides;
                            indices.push(a, b, c, b, d, c);
                        }
                    }
                }
                for (const [ring, reverse] of [[0, true], [rings, false]]) {
                    const center = positions.length / 3, mid = [0, 0, 0], midUv = [0, 0];
                    for (let side = 0; side < sides; side++) {
                        const id = ring * sides + side;
                        for (let axis = 0; axis < 3; axis++)
                            mid[axis] += positions[id * 3 + axis] / sides;
                        for (let axis = 0; axis < 2; axis++)
                            midUv[axis] += uvs[id * 2 + axis] / sides;
                    }
                    positions.push(...mid);
                    uvs.push(...midUv);
                    for (let side = 0; side < sides; side++) {
                        const a = ring * sides + side, b = ring * sides + (side + 1) % sides;
                        if (reverse)
                            indices.push(center, b, a);
                        else
                            indices.push(center, a, b);
                    }
                }
                const geometry = new THREE.BufferGeometry();
                geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
                geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
                geometry.setIndex(indices);
                geometry.computeVertexNormals();
                const mesh = new THREE.Mesh(geometry, material);
                mesh.name = 'Inferred ' + (sign < 0 ? 'near' : 'far') + ' axillary feather ' + row + '-' + order;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                mesh.userData.axillary = { row, order, length, closed: true, inferred: true };
                root.add(mesh);
                leaves.push({ mesh, row, order, length });
            }
        axillaryFans.set(sign, leaves);
    }
    const handles = [];
    const crossedWrist = (sign) => { const [u, h, d] = sign < 0 ? CROSS_CONTACT_TARGETS.near : CROSS_CONTACT_TARGETS.far; return point(u, h, d); };
    const crossedGraspAmount = (sign) => sign < 0 ? CROSS_GRASP_AMOUNTS.near : CROSS_GRASP_AMOUNTS.far;
    const crossedPole = (sign) => { const p = sign < 0 ? CROSS_POLE_PARAMETERS.near : CROSS_POLE_PARAMETERS.far; return new THREE.Vector3(p[0], p[1], p[2]); };
    const crossedHandFrames = new Map();
    const vertex = new THREE.Vector3(), local = new THREE.Vector3();
    const makeGeometry = (positions, uvs, indices, parameters, stretchPositions, soleBone, restPositions, crossedPositions) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        g.setIndex(indices);
        g.computeVertexNormals();
        const ids = [], weights = [];
        for (const t of parameters) {
            const lower = smooth((t - .36) / .26);
            if (soleBone === undefined) {
                ids.push(0, 1, 0, 0);
                weights.push(1 - lower, lower, 0, 0);
            }
            else {
                ids.push(soleBone, 0, 0, 0);
                weights.push(1, 0, 0, 0);
            }
        }
        g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ids, 4));
        g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
        g.morphAttributes.position = [];
        g.morphAttributes.normal = [];
        for (const [name, points] of [['stretch', stretchPositions], ['rest', restPositions], ['crossed', crossedPositions]]) {
            const position = new THREE.Float32BufferAttribute(points ?? positions, 3);
            position.name = name;
            g.morphAttributes.position.push(position);
            if (points) {
                const target = new THREE.BufferGeometry();
                target.setIndex(indices);
                target.setAttribute('position', position);
                target.computeVertexNormals();
                g.morphAttributes.normal.push(target.getAttribute('normal'));
                target.dispose();
            }
            else
                g.morphAttributes.normal.push(g.getAttribute('normal').clone());
        }
        return g;
    };
    const registration = { a: .4581643618041383, b: .020890622514096586, c: -.020612006234022134, d: .4643574537671056, tx: -.05883955612131331, ty: 14.050514121273608 };
    const toArtwork = (p) => {
        const x = p.x - registration.tx, y = p.y - registration.ty, denominator = registration.a * registration.d - registration.b * registration.c;
        return new THREE.Vector2((registration.d * x - registration.b * y) / denominator, (-registration.c * x + registration.a * y) / denominator);
    };
    function sourceStrip(t, lateral) {
        const rows = [[355, 401, 413], [375, 400, 422], [395, 401, 426], [415, 402, 429], [435, 402, 426], [455, 401, 421]], n = clamp(t, 0, 1) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(n)), f = n - i;
        return uv(THREE.MathUtils.lerp(THREE.MathUtils.lerp(rows[i][1], rows[i + 1][1], f), THREE.MathUtils.lerp(rows[i][2], rows[i + 1][2], f), clamp((lateral + 1) / 2, 0, 1)), THREE.MathUtils.lerp(rows[i][0], rows[i + 1][0], f));
    }
    const inferredGoldPatches = [[400, 374, 422, 414], [402, 395, 426, 438], [403, 411, 427, 451]];
    const inferredGoldUv = (pattern, t, lateral) => { const patch = inferredGoldPatches[pattern % inferredGoldPatches.length]; return uv(THREE.MathUtils.lerp(patch[0], patch[2], clamp((lateral + 1) / 2, 0, 1)), THREE.MathUtils.lerp(patch[1], patch[3], clamp(t, 0, 1))); };
    function solve(A, target, L1, L2, pole) {
        const direction = target.clone().sub(A), d = clamp(direction.length(), Math.abs(L1 - L2) + 1e-5, L1 + L2 - 1e-5);
        direction.normalize();
        const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d), altitude = Math.sqrt(Math.max(0, L1 * L1 - along * along));
        const perpendicular = pole.clone().addScaledVector(direction, -pole.dot(direction));
        if (perpendicular.lengthSq() < 1e-8)
            perpendicular.set(1, 0, 0).addScaledVector(direction, -direction.x);
        perpendicular.normalize();
        return { elbow: A.clone().addScaledVector(direction, along).addScaledVector(perpendicular, altitude), wrist: A.clone().addScaledVector(direction, d) };
    }
    function transportedPole(A, restTarget, poseTarget, currentTarget, restPole, posePole, amount) {
        const restDirection = restTarget.clone().sub(A).normalize(), poseDirection = poseTarget.clone().sub(A).normalize(), currentDirection = currentTarget.clone().sub(A).normalize();
        const restPerpendicular = restPole.clone().addScaledVector(restDirection, -restPole.dot(restDirection)).normalize();
        const endpointPerpendicular = posePole.clone().addScaledVector(poseDirection, -posePole.dot(poseDirection)).normalize();
        const endpointTransport = restPerpendicular.clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(restDirection, poseDirection));
        const twist = Math.atan2(poseDirection.dot(endpointTransport.clone().cross(endpointPerpendicular)), clamp(endpointTransport.dot(endpointPerpendicular), -1, 1));
        return restPerpendicular.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(restDirection, currentDirection)).applyAxisAngle(currentDirection, twist * amount);
    }
    function interpolateWrist(A, restTarget, poseTarget, amount) {
        const restOffset = restTarget.clone().sub(A), poseOffset = poseTarget.clone().sub(A), distance = THREE.MathUtils.lerp(restOffset.length(), poseOffset.length(), amount);
        const restDirection = restOffset.normalize(), poseDirection = poseOffset.normalize(), turn = new THREE.Quaternion().setFromUnitVectors(restDirection, poseDirection);
        return restDirection.applyQuaternion(new THREE.Quaternion().slerp(turn, amount)).multiplyScalar(distance).add(A);
    }
    function orientationFrame(direction, normal) {
        const forward = direction.clone().normalize(), front = normal.clone().addScaledVector(forward, -normal.dot(forward));
        if (front.lengthSq() < 1e-10)
            front.set(0, 0, 1).addScaledVector(forward, -forward.z);
        front.normalize();
        const side = forward.clone().cross(front).normalize();
        return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(front, side, forward));
    }
    for (const sign of [-1, 1]) {
        pieces.length = 0;
        const feathers = [];
        let sourceOverhangControl;
        let sourceOverhangStem;
        const A = point(sign < 0 ? .465 : .825, .565, sign < 0 ? .060 : .035), restTarget = point(sign < 0 ? RELAXED_NEAR_REST_U : .890, .370, .130), L1 = height * .167, L2 = height * .163;
        const rest = solve(A, restTarget, L1, L2, sign < 0 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-1, sign * .1, 0)), E = rest.elbow, W = rest.wrist;
        const sourcePose = sign < 0 ? solve(A, point(.345, .344, .25), L1, L2, new THREE.Vector3(-.7, -.5, -.05)) : rest;
        const sourceUpper = new THREE.Quaternion().setFromUnitVectors(E.clone().sub(A).normalize(), sourcePose.elbow.clone().sub(A).normalize());
        const sourceLower = new THREE.Quaternion().setFromUnitVectors(W.clone().sub(E).normalize(), sourcePose.wrist.clone().sub(sourcePose.elbow).normalize());
        const upperSkin = new THREE.Matrix4().makeTranslation(...A.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(sourceUpper)).multiply(new THREE.Matrix4().makeTranslation(...A.clone().negate().toArray()));
        const lowerSkin = new THREE.Matrix4().makeTranslation(...sourcePose.elbow.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(sourceLower)).multiply(new THREE.Matrix4().makeTranslation(...E.clone().negate().toArray()));
        const inverseBind = (t) => { const lower = smooth((t - .36) / .26), matrix = new THREE.Matrix4(); for (let n = 0; n < 16; n++)
            matrix.elements[n] = upperSkin.elements[n] * (1 - lower) + lowerSkin.elements[n] * lower; return matrix.invert(); };
        const stretchTarget = A.clone().add(new THREE.Vector3(.065, sign * height * .262, -height * .025)), stretchOffset = stretchTarget.clone().sub(A);
        if (stretchOffset.length() > (L1 + L2) * .98)
            stretchTarget.copy(A).add(stretchOffset.setLength((L1 + L2) * .98));
        const stretchPose = solve(A, stretchTarget, L1, L2, new THREE.Vector3(0, 0, -1));
        const stretchQ1 = new THREE.Quaternion().setFromUnitVectors(E.clone().sub(A).normalize(), stretchPose.elbow.clone().sub(A).normalize()), stretchQ2 = new THREE.Quaternion().setFromUnitVectors(W.clone().sub(E).normalize(), stretchPose.wrist.clone().sub(stretchPose.elbow).normalize());
        const stretchUpperSkin = new THREE.Matrix4().makeTranslation(...A.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(stretchQ1)).multiply(new THREE.Matrix4().makeTranslation(...A.clone().negate().toArray()));
        const stretchLowerSkin = new THREE.Matrix4().makeTranslation(...stretchPose.elbow.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(stretchQ2)).multiply(new THREE.Matrix4().makeTranslation(...E.clone().negate().toArray()));
        const inverseStretchBind = (t) => { const lower = smooth((t - .36) / .26), matrix = new THREE.Matrix4(); for (let n = 0; n < 16; n++)
            matrix.elements[n] = stretchUpperSkin.elements[n] * (1 - lower) + stretchLowerSkin.elements[n] * lower; return matrix.invert(); };
        const crossedTarget = crossedWrist(sign), crossedOffset = crossedTarget.clone().sub(A);
        if (crossedOffset.length() > (L1 + L2) * .98)
            crossedTarget.copy(A).add(crossedOffset.setLength((L1 + L2) * .98));
        const crossedPose = solve(A, crossedTarget, L1, L2, crossedPole(sign));
        const crossQ1 = new THREE.Quaternion().setFromUnitVectors(E.clone().sub(A).normalize(), crossedPose.elbow.clone().sub(A).normalize()), crossQ2 = new THREE.Quaternion().setFromUnitVectors(W.clone().sub(E).normalize(), crossedPose.wrist.clone().sub(crossedPose.elbow).normalize());
        const crossUpperSkin = new THREE.Matrix4().makeTranslation(...A.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(crossQ1)).multiply(new THREE.Matrix4().makeTranslation(...A.clone().negate().toArray()));
        const crossLowerSkin = new THREE.Matrix4().makeTranslation(...crossedPose.elbow.toArray()).multiply(new THREE.Matrix4().makeRotationFromQuaternion(crossQ2)).multiply(new THREE.Matrix4().makeTranslation(...E.clone().negate().toArray()));
        const inverseCrossedBind = (t) => { const lower = smooth((t - .36) / .26), matrix = new THREE.Matrix4(); for (let n = 0; n < 16; n++)
            matrix.elements[n] = crossUpperSkin.elements[n] * (1 - lower) + crossLowerSkin.elements[n] * lower; return matrix.invert(); };
        function anatomicalCurve(pose) {
            const shoulder = A.clone().add(pose === stretchPose ? new THREE.Vector3(-height * .025, -sign * height * .012, height * .005) : new THREE.Vector3(-height * .015, -sign * height * .008, height * .010)), curve = new THREE.CatmullRomCurve3([shoulder, pose.elbow, pose.wrist], false, 'centripetal'), frames = [];
            let tangent = curve.getTangent(0).normalize(), normal = new THREE.Vector3(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
            if (normal.lengthSq() < 1e-10)
                normal.set(0, 1, 0).addScaledVector(tangent, -tangent.y).normalize();
            for (let i = 0; i <= 48; i++) {
                const next = curve.getTangent(i / 48).normalize();
                normal.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(tangent, next)).addScaledVector(next, -normal.dot(next)).normalize();
                const side = next.clone().cross(normal).normalize();
                frames.push(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(normal, side, next)));
                tangent = next;
            }
            return { curve, frame(t) { const n = clamp(t, 0, 1) * 48, i = Math.min(47, Math.floor(n)), q = frames[i].clone().slerp(frames[i + 1], n - i); return { normal: new THREE.Vector3(1, 0, 0).applyQuaternion(q), side: new THREE.Vector3(0, 1, 0).applyQuaternion(q) }; } };
        }
        const anatomicalCurves = { stretch: anatomicalCurve(stretchPose), rest: anatomicalCurve(rest), crossed: anatomicalCurve(crossedPose) };
        const innerElbowRelief = createInnerElbowRelief(anatomicalCurves.rest.curve);
        const connectorRings = 24, connectorRadial = 16, connectorCapCenters = [], connectorCoordinates = [];
        {
            const path = new THREE.CatmullRomCurve3([A, sourcePose.elbow, sourcePose.wrist], false, 'centripetal');
            const breadth = [.007, .036, .048, .044, .037, .030], depth = [.005, .021, .024, .021, .017, .014];
            const profile = (values, t) => { const n = t * (values.length - 1), i = Math.min(values.length - 2, Math.floor(n)); return THREE.MathUtils.lerp(values[i], values[i + 1], n - i); };
            const positions = [], uvs = [], indices = [], parameters = [], frontAxis = new THREE.Vector3(1, 0, 0);
            const frame = (t) => { const center = path.getPoint(t), tangent = path.getTangent(t).normalize(), side = tangent.clone().cross(frontAxis).normalize(); if (side.y * sign < 0)
                side.negate(); const normal = side.clone().cross(tangent).normalize(); if (normal.x < 0)
                normal.negate(); return { center, tangent, side, normal }; };
            const put = (source, t, lateral, front = 0) => { connectorCoordinates.push({ t, lateral, front }); source.applyMatrix4(inverseBind(t)); positions.push(...source.toArray()); const tex = sourceStrip(t, lateral); uvs.push(tex.x, tex.y); parameters.push(t); };
            for (let ring = 0; ring <= connectorRings; ring++) {
                const t = ring / connectorRings, f = frame(t), radiusY = width * profile(breadth, t), radiusX = height * profile(depth, t);
                for (let segment = 0; segment <= connectorRadial; segment++) {
                    const angle = segment / connectorRadial * Math.PI * 2, lateral = Math.sin(angle), front = Math.cos(angle);
                    put(f.center.clone().addScaledVector(f.side, lateral * radiusY).addScaledVector(f.normal, front * radiusX * (front > 0 ? 1 : .85)), t, lateral, front);
                    if (ring < connectorRings && segment < connectorRadial) {
                        const a = ring * (connectorRadial + 1) + segment, b = a + connectorRadial + 1;
                        indices.push(a, b, a + 1, b, b + 1, a + 1);
                    }
                }
            }
            for (const [ring, t, reverse] of [[0, 0, false], [connectorRings, 1, true]]) {
                const centerIndex = positions.length / 3;
                connectorCapCenters.push(centerIndex);
                put(frame(t).center, t, 0);
                for (let segment = 0; segment < connectorRadial; segment++) {
                    const a = ring * (connectorRadial + 1) + segment, b = a + 1;
                    if (reverse)
                        indices.push(centerIndex, b, a);
                    else
                        indices.push(centerIndex, a, b);
                }
            }
            if (sign < 0)
                for (let i = 0; i < indices.length; i += 3)
                    [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
            pieces.push(makeGeometry(positions, uvs, indices, parameters));
        }
        const contourTessellation = [];
        function sourceFeather(outline, depth, bulge, t, texturePoint, stretchSurface, rigidLeaf, restSurface, crossedSurface, interiorRings = 4, constrainedDomain = false) {
            let soleBone;
            if (rigidLeaf) {
                if (typeof t !== 'number' || t < .62)
                    throw Error('Rigid feather bases must use the distal reference transform.');
                const bindPoint = (p) => { const native = new THREE.Vector2(...p), art = toArtwork(native); return point(art.x / 984, (1573 - art.y) / 1561, typeof depth === 'number' ? depth : depth(native)).applyMatrix4(inverseBind(t)); };
                const root = bindPoint(rigidLeaf.root), tip = bindPoint(rigidLeaf.tip), normal = new THREE.Vector3(1, 0, 0).applyQuaternion(sourceLower.clone().invert()), bone = new THREE.Bone();
                bone.name = `Rigid ${sign < 0 ? 'near' : 'far'} feather ${feathers.length}`;
                const order = rigidLeaf.covert ? feathers.filter(f => f.covert && !f.gold).length : feathers.filter(f => !f.covert && !f.gold).length, length = tip.distanceTo(root);
                bone.name = rigidLeaf.gold ? `Layered ${sign < 0 ? 'near' : 'far'} gold covert ${feathers.filter(f => f.gold).length}` : bone.name;
                soleBone = 3 + feathers.length;
                feathers.push({ bone, root, nativeRoot: new THREE.Vector2(...rigidLeaf.root), sourceFrame: orientationFrame(tip.sub(root), normal), along: rigidLeaf.along, drop: rigidLeaf.drop, front: rigidLeaf.front, trail: rigidLeaf.trail, covert: rigidLeaf.covert ?? false, order, gold: rigidLeaf.gold, length });
            }
            const boundary = outline.map(p => new THREE.Vector2(...p));
            if (THREE.ShapeUtils.area(boundary) > 0)
                boundary.reverse();
            const center = boundary.reduce((s, p) => s.add(p), new THREE.Vector2()).multiplyScalar(1 / boundary.length), samples = [];
            for (let n = 0; n < boundary.length; n++) {
                const a = boundary[n], b = boundary[(n + 1) % boundary.length], divisions = Math.max(1, Math.ceil(a.distanceTo(b) / 12));
                for (let part = 0; part < divisions; part++)
                    samples.push(a.clone().lerp(b, part / divisions));
            }
            if (constrainedDomain) {
                const table = (domainOverride ?? localRootRefinementNativeDomains).find(t => t.sign === sign) ?? continuousNativeCharts.map(t => ({ sign: t.sign, vertices: t.native, frontTriangles: t.triangles, targetMetric: { base: 'AP native chart, AR cap-at-W; no greedy AR table' } })).find(t => t.sign === sign);
                const vertices = table.vertices.map(p => new THREE.Vector2(...p)), triangles = table.frontTriangles.map(f => [...f]), refined = { receipt: table.targetMetric };
                const area = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
                const pointInside = (p) => { let inside = false; for (let i = 0, j = boundary.length - 1; i < boundary.length; j = i++) {
                    const a = boundary[i], b = boundary[j];
                    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x)
                        inside = !inside;
                } return inside; };
                const cross = (a, b, c) => area(a, b, c), properSegment = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < -1e-10 && cross(c, d, a) * cross(c, d, b) < -1e-10, strictInside = (p, f) => { const a = cross(vertices[f[0]], vertices[f[1]], p), b = cross(vertices[f[1]], vertices[f[2]], p), c = cross(vertices[f[2]], vertices[f[0]], p); return a > 1e-7 && b > 1e-7 && c > 1e-7 || a < -1e-7 && b < -1e-7 && c < -1e-7; };
                let triangleArea = 0, minNativeArea = Infinity, outside = 0, overlaps = 0;
                const boxes = triangles.map(f => new THREE.Box2().setFromPoints(f.map(i => vertices[i]))), nativeEdges = new Map();
                for (const f of triangles) {
                    const a = Math.abs(area(vertices[f[0]], vertices[f[1]], vertices[f[2]])) / 2;
                    triangleArea += a;
                    minNativeArea = Math.min(minNativeArea, a);
                    if (!pointInside(vertices[f[0]].clone().add(vertices[f[1]]).add(vertices[f[2]]).multiplyScalar(1 / 3)))
                        outside++;
                    for (let e = 0; e < 3; e++) {
                        const a = f[e], b = f[(e + 1) % 3], k = a < b ? a + ',' + b : b + ',' + a;
                        nativeEdges.set(k, (nativeEdges.get(k) ?? 0) + 1);
                    }
                }
                for (let i = 0; i < triangles.length; i++)
                    for (let j = i + 1; j < triangles.length; j++) {
                        if (!boxes[i].intersectsBox(boxes[j]))
                            continue;
                        const a = triangles[i], b = triangles[j];
                        let hit = false;
                        for (let e = 0; e < 3; e++)
                            for (let f = 0; f < 3; f++)
                                if (properSegment(vertices[a[e]], vertices[a[(e + 1) % 3]], vertices[b[f]], vertices[b[(f + 1) % 3]]))
                                    hit = true;
                        if (a.some(id => strictInside(vertices[id], b)) || b.some(id => strictInside(vertices[id], a)))
                            hit = true;
                        if (hit)
                            overlaps++;
                    }
                const polygonArea = Math.abs(THREE.ShapeUtils.area(boundary)), invalidEdges = [...nativeEdges.values()].filter(n => n !== 1 && n !== 2).length, nativeValidation = { polygonArea, triangleArea, areaError: Math.abs(polygonArea - triangleArea), minTriangleArea: minNativeArea, outsideTriangles: outside, properOverlappingPairs: overlaps, invalidEdges };
                if (minNativeArea < 1e-9 || outside || overlaps || invalidEdges || nativeValidation.areaError > 1e-5)
                    throw Error('Invalid constrained native domain: ' + JSON.stringify(nativeValidation));
                const distanceToBoundary = (p) => { let distance = Infinity; for (let n = 0; n < boundary.length; n++) {
                    const a = boundary[n], b = boundary[(n + 1) % boundary.length], ab = b.clone().sub(a), q = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1);
                    distance = Math.min(distance, p.distanceTo(a.clone().addScaledVector(ab, q)));
                } return distance; };
                const distances = vertices.map(distanceToBoundary), maxDistance = Math.max(...nativeChart.data.native.map(p => distanceToBoundary(new THREE.Vector2(...p)))), positions = [], stretchPositions = [], restPositions = [], crossedPositions = [], uvs = [], parameters = [], nativePositions = [], indices = [], vertexOffset = pieces.reduce((sum, g) => sum + g.getAttribute('position').count, 0), frontCount = vertices.length;
                for (const front of [true, false])
                    for (let n = 0; n < vertices.length; n++) {
                        const p = vertices[n], r = clamp(1 - distances[n] / maxDistance, 0, 1), thickness = .00015 + bulge * (1 - r * r), parameter = typeof t === 'number' ? t : t(p), artwork = toArtwork(p), canonical = point(artwork.x / 984, (1573 - artwork.y) / 1561, (typeof depth === 'number' ? depth : depth(p)) + (front ? thickness : -thickness * .65)), source = canonical.clone().applyMatrix4(inverseBind(parameter));
                        positions.push(...source.toArray());
                        nativePositions.push(p.x, p.y);
                        const stretch = stretchSurface ? stretchSurface(p, r, front, canonical).applyMatrix4(inverseStretchBind(parameter)) : source, rest = restSurface ? restSurface(p, r, front, canonical) : source, cross = crossedSurface ? crossedSurface(p, r, front, canonical).applyMatrix4(inverseCrossedBind(parameter)) : source;
                        stretchPositions.push(...stretch.toArray());
                        restPositions.push(...rest.toArray());
                        crossedPositions.push(...cross.toArray());
                        const tex = texturePoint ? texturePoint(p, front) : uv(p.x, p.y);
                        uvs.push(tex.x, tex.y);
                        parameters.push(parameter);
                    }
                const oriented = triangles.map(f => area(vertices[f[0]], vertices[f[1]], vertices[f[2]]) < 0 ? f : [f[0], f[2], f[1]]);
                for (const f of oriented)
                    indices.push(...f);
                const frontIndexCount = indices.length;
                for (const [a, b, c] of oriented)
                    indices.push(a + frontCount, c + frontCount, b + frontCount);
                const edges = new Map();
                for (const f of oriented)
                    for (let e = 0; e < 3; e++) {
                        const a = f[e], b = f[(e + 1) % 3], key = a < b ? a + ',' + b : b + ',' + a, item = edges.get(key);
                        if (item)
                            item.count++;
                        else
                            edges.set(key, { a, b, count: 1 });
                    }
                const boundaryEdges = [...edges.values()].filter(e => e.count === 1);
                const rimVertex = (id) => { const next = positions.length / 3; for (const a of [positions, stretchPositions, restPositions, crossedPositions])
                    a.push(a[id * 3], a[id * 3 + 1], a[id * 3 + 2]); nativePositions.push(nativePositions[id * 2], nativePositions[id * 2 + 1]); const p = vertices[id % frontCount], tex = texturePoint ? texturePoint(p, false) : uv(p.x, p.y); uvs.push(tex.x, tex.y); parameters.push(parameters[id]); return next; };
                for (const { a, b } of boundaryEdges) {
                    const fa = rimVertex(a), ba = rimVertex(a + frontCount), fb = rimVertex(b), bb = rimVertex(b + frontCount);
                    indices.push(fa, ba, fb, fb, ba, bb);
                }
                const geometry = makeGeometry(positions, uvs, indices, parameters, stretchPositions, soleBone, restPositions, crossedPositions);
                geometry.userData.nativePositions = nativePositions;
                geometry.userData.frontVertexCount = frontCount;
                geometry.userData.frontIndexCount = frontIndexCount;
                geometry.userData.nativeDomain = { method: "Reference-derived runtime geometry with inferred hidden anatomy.", targetMetric: refined.receipt, maxEdgePixels: 6, vertices: vertices.map(p => p.toArray()), frontTriangles: oriented, boundaryEdges: boundaryEdges.map(e => [e.a, e.b]), originalContour: outline.map(p => [...p]), validation: nativeValidation, canonicalBulge: 'normalized minimum distance to exact native contour; boundary unchanged; inferred interior', maxBoundaryDistance: maxDistance };
                const corners = outline.map(p => vertices.findIndex(v => v.x === p[0] && v.y === p[1]));
                if (corners.some(i => i < 0))
                    throw Error('Original contour corner lost.');
                contourTessellation.push({ tracedVertices: outline.map(p => [p[0], p[1]]), sampledBoundary: boundaryEdges.length, frontBoundaryIndices: corners.map(i => vertexOffset + i), backBoundaryIndices: corners.map(i => vertexOffset + frontCount + i), start: vertexOffset, count: positions.length / 3 });
                if (sign < 0 && texturePoint === goldenTexture)
                    geometry.userData.coherentGoldChart = true;
                pieces.push(geometry);
                return;
            }
            const radial = samples.length, rings = interiorRings + 1, vertexOffset = pieces.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
            const positions = [], stretchPositions = [], restPositions = [], crossedPositions = [], uvs = [], indices = [], parameters = [], nativePositions = [], sides = [];
            for (const front of [true, false]) {
                const rows = [];
                const put = (p, r) => { const i = positions.length / 3, thickness = .00015 + bulge * (1 - r * r), parameter = typeof t === 'number' ? t : t(p), artwork = toArtwork(p), canonical = point(artwork.x / 984, (1573 - artwork.y) / 1561, (typeof depth === 'number' ? depth : depth(p)) + (front ? thickness : -thickness * .65)), source = canonical.clone().applyMatrix4(inverseBind(parameter)); positions.push(...source.toArray()); nativePositions.push(p.x, p.y); const target = stretchSurface ? stretchSurface(p, r, front, canonical).applyMatrix4(inverseStretchBind(parameter)) : source, restTarget = restSurface ? restSurface(p, r, front, canonical) : source, crossTarget = crossedSurface ? crossedSurface(p, r, front, canonical).applyMatrix4(inverseCrossedBind(parameter)) : source; stretchPositions.push(...target.toArray()); restPositions.push(...restTarget.toArray()); crossedPositions.push(...crossTarget.toArray()); const tex = texturePoint ? texturePoint(p, front) : uv(p.x, p.y); uvs.push(tex.x, tex.y); parameters.push(parameter); return i; };
                const centerId = put(center, 0);
                rows.push(centerId);
                for (let ring = 1; ring <= rings; ring++) {
                    const r = ring / rings, start = positions.length / 3;
                    rows.push(start);
                    for (const edge of samples)
                        put(center.clone().lerp(edge, r), r);
                }
                const triangle = (a, b, c) => { if (front)
                    indices.push(a, b, c);
                else
                    indices.push(a, c, b); };
                for (let n = 0; n < radial; n++)
                    triangle(centerId, rows[1] + n, rows[1] + (n + 1) % radial);
                for (let ring = 1; ring < rings; ring++)
                    for (let n = 0; n < radial; n++) {
                        const j = (n + 1) % radial, a = rows[ring] + n, b = rows[ring + 1] + n, c = rows[ring + 1] + j, d = rows[ring] + j;
                        triangle(a, b, c);
                        triangle(a, c, d);
                    }
                sides.push(rows);
            }
            const front = sides[0].at(-1), back = sides[1].at(-1);
            const cornerIndices = outline.map(p => { const index = samples.findIndex(sample => sample.x === p[0] && sample.y === p[1]); if (index < 0)
                throw Error('A traced native contour corner was lost.'); return index; });
            contourTessellation.push({ tracedVertices: outline.map(p => [p[0], p[1]]), sampledBoundary: radial, frontBoundaryIndices: cornerIndices.map(i => vertexOffset + front + i), backBoundaryIndices: cornerIndices.map(i => vertexOffset + back + i), start: vertexOffset, count: 0 });
            const rimVertex = (id, edge) => { const next = positions.length / 3; for (const data of [positions, stretchPositions, restPositions, crossedPositions])
                data.push(data[id * 3], data[id * 3 + 1], data[id * 3 + 2]); nativePositions.push(nativePositions[id * 2], nativePositions[id * 2 + 1]); const tex = texturePoint ? texturePoint(edge, false) : uv(edge.x, edge.y); uvs.push(tex.x, tex.y); parameters.push(parameters[id]); return next; };
            for (let n = 0; n < radial; n++) {
                const j = (n + 1) % radial, a = rimVertex(front + n, samples[n]), b = rimVertex(back + n, samples[n]), c = rimVertex(front + j, samples[j]), d = rimVertex(back + j, samples[j]);
                indices.push(a, b, c, c, b, d);
            }
            const geometry = makeGeometry(positions, uvs, indices, parameters, stretchPositions, soleBone, restPositions, crossedPositions);
            contourTessellation.at(-1).count = positions.length / 3;
            geometry.userData.nativePositions = nativePositions;
            geometry.userData.frontVertexCount = 1 + rings * radial;
            geometry.userData.frontIndexCount = (rings * 2 - 1) * radial * 3;
            if (sign < 0 && texturePoint === goldenTexture)
                geometry.userData.coherentGoldChart = true;
            pieces.push(geometry);
        }
        const shell = sign < 0 ? [
            [176, 335], [168, 345], [161, 357], [155, 368], [148, 382], [141, 397],
            [135, 411], [129, 425], [125, 441], [122, 457], [125, 455], [122, 470],
            [126, 468], [124, 486], [138, 494], [152, 497], [173, 487], [192, 470],
            [211, 444], [221, 419], [212, 398], [203, 375], [193, 350], [185, 339],
        ] : [
            [389, 328], [397, 333], [405, 340], [414, 348], [422, 357], [420, 358],
            [426, 368], [430, 376], [427, 377], [432, 388], [435, 395], [431, 395],
            [434, 407], [437, 417], [433, 416], [435, 431], [434, 444], [431, 456],
            [426, 471], [423, 485], [417, 500], [408, 515], [398, 524], [391, 516],
            [394, 501], [397, 483], [397, 466], [397, 448], [397, 427], [395, 407],
            [393, 388], [391, 370], [387, 352],
        ];
        const nativeChart = createContinuousChart(sign);
        const goldenTexture = (native, front) => {
            const p = toArtwork(native), t = clamp((p.y - 710) / 380, 0, 1), lateral = sign < 0 ? clamp((p.x - 243) / 223 * 2 - 1, -1, 1) : clamp((p.x - 839) / 108 * 2 - 1, -1, 1);
            if (front && sign < 0 && ((native.y < 390 && native.x < 167) || (native.y >= 390 && native.x < 139)))
                return uv(native.x, native.y);
            return sourceStrip(t, lateral);
        };
        const shellParameter = (p) => nativeChart.skinParameter(p);
        const shellDepth = (p) => (sign < 0 ? .100 : .060) + .045 * smooth((toArtwork(p).y - 745) / 240);
        const shellMinY = Math.min(...shell.map(p => p[1])), shellMaxY = Math.max(...shell.map(p => p[1]));
        function goldProfile(pose, t) {
            if (pose === 'stretch') {
                const breadth = [.006, .022, .026, .023, .017, .011], depth = [.004, .016, .019, .017, .013, .009], n = clamp(t, 0, 1) * (breadth.length - 1), i = Math.min(breadth.length - 2, Math.floor(n)), f = n - i;
                return { endRound: 1, breadth: height * THREE.MathUtils.lerp(breadth[i], breadth[i + 1], f), depth: height * THREE.MathUtils.lerp(depth[i], depth[i + 1], f) };
            }
            const endRound = .5 + .5 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), .45), profile = pose === 'rest' ? [.008, .043, .047, .040, .032, .026] : pose === 'crossed' ? [.008, .033, .038, .035, .030, .026] : [.008, .030, .037, .032, .021, .009], n = t * (profile.length - 1), i = Math.min(profile.length - 2, Math.floor(n));
            return { endRound, breadth: height * THREE.MathUtils.lerp(profile[i], profile[i + 1], n - i) * endRound, depth: height * (pose === 'rest' ? .035 : .032) * endRound };
        }
        function stretchSpread(t, lateral, side) {
            return 0;
        }
        const shoulderJetDelta = .02;
        function originalShoulderCoefficients(pose, s) { const t = clamp(s, 0, 1), map = anatomicalCurves[pose], frame = map.frame(t), p = goldProfile(pose, t), C = map.curve.getPoint(t); if (s < 0)
            C.addScaledVector(map.curve.getTangent(0).normalize(), s * map.curve.getLength());
        else if (s > 1)
            C.addScaledVector(map.curve.getTangent(1).normalize(), (s - 1) * map.curve.getLength()); return { C, B: frame.side.clone().multiplyScalar(p.breadth), D: frame.normal.clone().multiplyScalar(p.depth), N: frame.normal.clone() }; }
        const coefficientKeys = ['C', 'B', 'D', 'N'];
        const shoulderJets = new Map();
        for (const pose of ['rest', 'stretch', 'crossed']) {
            const a = originalShoulderCoefficients(pose, 0), b = originalShoulderCoefficients(pose, shoulderJetDelta), da = { C: anatomicalCurves[pose].curve.getTangent(0).normalize().multiplyScalar(anatomicalCurves[pose].curve.getLength()), B: new THREE.Vector3(), D: new THREE.Vector3(), N: new THREE.Vector3() }, h = 1e-5, m2 = originalShoulderCoefficients(pose, shoulderJetDelta - 2 * h), m1 = originalShoulderCoefficients(pose, shoulderJetDelta - h), p1 = originalShoulderCoefficients(pose, shoulderJetDelta + h), p2 = originalShoulderCoefficients(pose, shoulderJetDelta + 2 * h), db = {};
            for (const key of coefficientKeys)
                db[key] = m2[key].clone().addScaledVector(m1[key], -8).addScaledVector(p1[key], 8).addScaledVector(p2[key], -1).multiplyScalar(1 / (12 * h));
            shoulderJets.set(pose, { a, b, da, db });
        }
        function shoulderJetCoefficients(pose, s) { const j = shoulderJets.get(pose), r = s / shoulderJetDelta, r2 = r * r, r3 = r2 * r, out = {}; for (const key of coefficientKeys)
            out[key] = j.a[key].clone().multiplyScalar(2 * r3 - 3 * r2 + 1).addScaledVector(j.da[key], (r3 - 2 * r2 + r) * shoulderJetDelta).addScaledVector(j.b[key], -2 * r3 + 3 * r2).addScaledVector(j.db[key], (r3 - r2) * shoulderJetDelta); return out; }
        const chartSurface = (pose, q, frontFraction) => {
            const station = nativeChart.station(q), t = clamp(station, 0, 1), map = anatomicalCurves[pose], frame = map.frame(t), profile = goldProfile(pose, t), tangent = map.curve.getTangent(t).normalize(), center = map.curve.getPoint(t), radial = Math.sqrt(Math.max(0, 1 - q.x * q.x - q.y * q.y));
            if (station < 0)
                center.addScaledVector(map.curve.getTangent(0).normalize(), station * map.curve.getLength());
            else if (station > 1)
                center.addScaledVector(map.curve.getTangent(1).normalize(), (station - 1) * map.curve.getLength());
            const front = frontFraction >= 0 ? frontFraction : frontFraction * .76, epsilon = frontFraction > 0 ? .00015 : frontFraction < 0 ? -.00015 : 0;
            const axisCenter = center.clone(), originalPoint = center.addScaledVector(frame.side, q.y * profile.breadth).addScaledVector(frame.normal, front * radial * profile.depth + epsilon), jet = sign > 0 && station > 0 && station < shoulderJetDelta ? shoulderJetCoefficients(pose, station) : undefined, rawPoint = jet ? jet.C.clone().addScaledVector(jet.B, q.y).addScaledVector(jet.D, front * radial).addScaledVector(jet.N, epsilon) : originalPoint, relief = sign < 0 && pose === 'rest' ? innerElbowRelief.apply(t, axisCenter, rawPoint) : undefined;
            return { point: relief?.point ?? rawPoint, normal: frame.normal, tangent, station, chart: q.clone(), relief, shoulderJet: jet, originalPoint };
        };
        const plumageAnchor = (pose, t, lateral, frontFraction) => chartSurface(pose, nativeChart.atStation(t, lateral), frontFraction);
        const plumageBindAnchor = (pose, t, lateral, frontFraction) => { const q = nativeChart.atStation(t, lateral), native = nativeChart.inverse(q), parameter = nativeChart.skinParameter(native), p = chartSurface(pose, q, frontFraction).point; if (pose === 'stretch')
            p.applyMatrix4(inverseStretchBind(parameter));
        else if (pose === 'crossed')
            p.applyMatrix4(inverseCrossedBind(parameter)); return { point: p, parameter }; };
        const goldFrame = (pose, spec, length) => {
            const angle = spec.angle, lateral = Math.sin(angle) * .83, front = Math.cos(angle) * .83, map = anatomicalCurves[pose], anchor = plumageAnchor(pose, spec.t, lateral, front), frame = map.frame(spec.t), normal = frame.normal.clone().multiplyScalar(Math.cos(angle)).addScaledVector(frame.side, Math.sin(angle)).normalize(), tipT = spec.t + length / map.curve.getLength();
            const tip = plumageAnchor(pose, Math.min(1, tipT), pose === 'stretch' && spec.t < .65 ? clamp(lateral + (frame.side.z < 0 ? .25 : -.25), -1, 1) : lateral, front).point;
            if (tipT > 1)
                tip.addScaledVector(map.curve.getTangent(1).normalize(), (tipT - 1) * map.curve.getLength());
            const axis = tip.sub(anchor.point).addScaledVector(normal, length * .025).addScaledVector(frame.side, length * spec.sweep).normalize();
            if (pose === 'stretch' && Math.cos(spec.angle) > 0) {
                normal.copy(frame.normal);
                if (spec.t < .65) {
                    const sweepDirection = new THREE.Vector3(-.015, sign * THREE.MathUtils.lerp(.82, .45, clamp(spec.t / .65, 0, 1)), -THREE.MathUtils.lerp(.57, .89, clamp(spec.t / .65, 0, 1))).normalize();
                    axis.copy(sweepDirection).addScaledVector(normal, .035).normalize();
                }
                else {
                    axis.copy(map.curve.getTangent(spec.t)).add(new THREE.Vector3(0, sign * .10, -.32)).normalize().addScaledVector(normal, .025).normalize();
                }
            }
            return { point: anchor.point, normal, axis, lateral, front };
        };
        const goldSurface = (pose, layer) => (p, r, front) => { const q = nativeChart.forward(p), surface = chartSurface(pose, q, front ? 1 : -1); if (layer) {
            const profile = goldProfile(pose, clamp(surface.station, 0, 1)), thickness = .00015 + height * .004 * (1 - r * r);
            surface.point.addScaledVector(surface.normal, (pose === 'stretch' ? -height * .012 : pose === 'crossed' ? -height * .010 : height * .0035 * profile.endRound) + (front ? thickness : -thickness * .65));
        } return surface.point; };
        sourceFeather(shell, shellDepth, height * .018, shellParameter, (p, front) => sign < 0 ? goldenTexture(p, front) : front ? uv(p.x, p.y) : goldenTexture(p, false), goldSurface('stretch', false), undefined, goldSurface('rest', false), goldSurface('crossed', false), 4, true);
        const mainGoldGeometry = pieces.at(-1), mainGoldOffset = pieces[0].getAttribute('position').count;
        if (sign < 0)
            mainGoldGeometry.userData.coherentGoldChart = true;
        if (sign < 0) {
            const goldenLobes = [
                [[161, 359], [170, 352], [168, 370], [158, 390], [145, 413], [140, 414], [142, 401], [153, 376]],
                [[148, 386], [158, 382], [155, 404], [141, 430], [131, 444], [130, 437], [137, 414]],
                [[136, 418], [145, 419], [141, 444], [128, 465], [123, 468], [125, 455]],
                [[128, 451], [137, 452], [134, 478], [125, 491], [123, 482]],
            ];
            goldenLobes.forEach((polygon, n) => {
                if (n !== 3) {
                    sourceFeather(polygon, p => shellDepth(p) + .018, height * .004, shellParameter, goldenTexture, goldSurface('stretch', true), undefined, goldSurface('rest', true), goldSurface('crossed', true));
                    return;
                }
                const root = [132, 454], tip = [125, 491], q = nativeChart.forward(new THREE.Vector2(...root)), station = nativeChart.station(q), lateral = q.y / Math.sqrt(1 - q.x * q.x);
                if (station < 0 || station > 1 || Math.abs(lateral) > 1)
                    throw Error('Invalid local overhang root');
                const angle = Math.asin(lateral / .83);
                if (!Number.isFinite(angle))
                    throw Error('Overhang root outside feather placement lateral range');
                const componentStart = pieces.reduce((n, g) => n + g.getAttribute('position').count, 0);
                sourceFeather(polygon, p => shellDepth(p) + .018, height * .004, .8, goldenTexture, undefined, { root, tip, along: 0, drop: 0, front: 0, trail: 0, covert: true, gold: { t: station, angle, sweep: 0, sourceStandOff: true } });
                sourceOverhangControl = feathers.at(-1);
                const component = pieces.at(-1), native = component.userData.nativePositions, frontCount = component.userData.frontVertexCount, radial = (frontCount - 1) / 5, expected = [];
                for (let id = 0; id < component.getAttribute('position').count; id++) {
                    const p = new THREE.Vector2(native[id * 2], native[id * 2 + 1]), front = id < frontCount || (id >= 2 * frontCount && (id - 2 * frontCount) % 4 % 2 === 0), local = id < 2 * frontCount ? id % frontCount : -1, r = local < 0 ? 1 : local === 0 ? 0 : Math.ceil(local / radial) / 5, thickness = .00015 + height * .004 * (1 - r * r), art = toArtwork(p);
                    expected.push(point(art.x / 984, (1573 - art.y) / 1561, shellDepth(p) + .018 + (front ? thickness : -thickness * .65)).toArray());
                }
                overhangSourceControls.push({ sign, start: componentStart, expected });
            });
        }
        if (sign < 0) {
            const flights = [
                [[130, 516], [141, 511], [147, 527], [146, 550], [141, 575], [137, 589], [134, 590], [132, 577], [132, 560], [130, 545]],
                [[143, 516], [154, 508], [167, 512], [169, 534], [164, 547], [160, 568], [153, 588], [149, 592], [146, 586], [146, 574], [146, 555], [145, 539]],
                [[162, 506], [177, 501], [186, 511], [188, 531], [187, 537], [183, 560], [176, 575], [172, 579], [168, 575], [165, 566], [164, 547]],
                [[179, 502], [193, 498], [205, 504], [205, 514], [204, 527], [201, 540], [195, 550], [191, 551], [187, 544], [185, 528]],
            ];
            const flightRoots = [[135.5, 513.5], [148.5, 512], [169.5, 503.5], [186, 500]], flightTips = [[134, 590], [149, 592], [172, 579], [191, 551]];
            flights.forEach((polygon, n) => sourceFeather(polygon, .098 + n * .006, height * (.0045 + n * .0004), .8, undefined, undefined, { root: flightRoots[n], tip: flightTips[n], along: .90 - n * .18, drop: .40 + n * .18, front: height * .022, trail: height * .010 }));
            const coverts = [
                [[125, 468], [131, 465], [136, 478], [137, 493], [133, 516], [129, 526], [126, 519], [126, 497]],
                [[134, 479], [143, 479], [148, 493], [149, 510], [143, 525], [138, 530], [134, 524], [133, 507]],
                [[148, 487], [157, 488], [163, 500], [162, 516], [157, 530], [152, 533], [148, 525], [146, 508]],
                [[162, 492], [173, 494], [180, 501], [179, 508], [173, 515], [168, 513], [163, 505]],
            ];
            const covertRoots = [[128, 466.5], [138.5, 479], [152.5, 487.5], [167.5, 493]], covertTips = [[129, 526], [138, 530], [152, 533], [173, 515]];
            coverts.forEach((polygon, n) => sourceFeather(polygon, .132 + n * .003, height * .004, .8, undefined, undefined, { root: covertRoots[n], tip: covertTips[n], along: .12 + n * .20, drop: .20 + n * .10, front: height * .029, trail: height * .005, covert: true }));
        }
        else {
            const flights = [
                [[359, 539], [372, 531], [385, 528], [386, 542], [378, 552], [368, 565], [360, 577], [351, 588], [342, 597], [336, 600], [337, 592], [344, 580], [351, 566], [356, 550]],
                [[385, 510], [399, 503], [406, 510], [401, 525], [393, 538], [389, 542], [384, 545], [383, 552], [379, 560], [376, 568], [372, 569], [372, 559], [375, 542], [379, 526]],
                [[409, 460], [419, 460], [418, 477], [413, 493], [407, 510], [401, 525], [396, 530], [394, 522], [395, 502], [404, 480]],
            ];
            const redBack = (p, front) => front && (p.y > 539 || p.x > 397) ? uv(p.x, p.y) : uv(173 + clamp((p.x - 336) / 83, 0, 1) * 7, 537 + clamp((p.y - 460) / 140, 0, 1) * 10);
            const flightRoots = [[365.5, 535], [392, 506.5], [414, 460]], flightTips = [[336, 600], [372, 569], [396, 530]];
            flights.forEach((polygon, n) => sourceFeather(polygon, .062 + n * .008, height * .0045, .8, redBack, undefined, { root: flightRoots[n], tip: flightTips[n], along: .90 - n * .22, drop: .44 + n * .20, front: height * .022, trail: height * .010 }));
            const goldCoverts = [
                [[399, 350], [413, 355], [422, 368], [427, 382], [424, 385], [412, 374], [402, 363]],
                [[400, 377], [413, 382], [426, 395], [431, 412], [428, 420], [421, 409], [408, 398], [400, 387]],
                [[402, 404], [413, 413], [426, 432], [428, 448], [421, 460], [415, 449], [406, 433], [400, 416]],
            ];
            goldCoverts.forEach((polygon, n) => { const minY = Math.min(...polygon.map(p => p[1])), maxY = Math.max(...polygon.map(p => p[1])); sourceFeather(polygon, shellDepth, height * .00035, shellParameter, p => inferredGoldUv(n, (p.y - minY) / (maxY - minY), (p.x - 414) / 16), goldSurface('stretch', true), undefined, goldSurface('rest', true), goldSurface('crossed', true)); });
        }
        const roundedGoldOutline = [[-.11, 0], [-.55, .13], [-.93, .33], [-1, .55], [-.87, .76], [-.57, .92], [-.20, 1], [.15, 1.01], [.52, .94], [.77, .79], [.85, .57], [.72, .33], [.44, .14], [.12, 0]];
        const goldUvPatches = inferredGoldPatches;
        const goldLayout = [
            [.035, -1.05, 60, 40, -.025], [.060, -.32, 64, 42, .015], [.095, .42, 66, 39, -.02], [.125, 1.10, 62, 38, .025],
            [.205, -1.10, 68, 42, -.03], [.240, -.34, 71, 44, .02], [.275, .40, 69, 42, -.015], [.300, 1.13, 67, 40, .03],
            [.370, -1.06, 70, 43, -.025], [.400, -.34, 72, 44, .02], [.435, .43, 69, 42, -.02], [.465, 1.12, 68, 41, .025],
            [.540, -1.10, 66, 41, -.03], [.575, -.31, 68, 42, .015], [.605, .42, 66, 40, -.02], [.635, 1.09, 64, 39, .025],
            [.700, -1.07, 58, 38, -.025], [.735, -.36, 60, 39, .015], [.775, .41, 56, 36, -.02], [.810, 1.14, 53, 35, .025],
            [.110, 2.80, 63, 40, .02], [.250, -2.65, 69, 42, -.025], [.390, 2.75, 70, 40, .02],
            [.530, -2.70, 65, 40, -.025], [.670, 2.80, 59, 37, .02], [.790, -2.65, 50, 35, -.02],
        ];
        function horizontalSpan(polygon, y) {
            const crossing = [];
            for (let n = 0; n < polygon.length; n++) {
                const a = polygon[n], b = polygon[(n + 1) % polygon.length];
                if (y < Math.min(a[1], b[1]) - 1e-7 || y > Math.max(a[1], b[1]) + 1e-7)
                    continue;
                if (Math.abs(a[1] - b[1]) < 1e-7)
                    crossing.push(a[0], b[0]);
                else
                    crossing.push(THREE.MathUtils.lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
            }
            return { left: Math.min(...crossing), right: Math.max(...crossing) };
        }
        const goldFeatherRanges = [];
        goldLayout.forEach(([t, angle, lengthPixels, widthPixels, sweep], n) => {
            const startY = 370 + (n * 7 % 18) + n * .05;
            const hiddenFrame = (y) => { const span = horizontalSpan(shell, y), half = Math.min(widthPixels / 2, (span.right - span.left) * .40), fraction = (y - startY) / lengthPixels; return { center: (span.left + span.right) / 2 + widthPixels * (fraction - .5) * .10, half }; };
            const outline = roundedGoldOutline.map(([x, y]) => { const hiddenY = startY + y / 1.01 * lengthPixels, hidden = hiddenFrame(hiddenY); return [hidden.center + x * hidden.half, hiddenY]; });
            const texturePoint = (p) => { const fraction = clamp((p.y - startY) / lengthPixels, 0, 1), hidden = hiddenFrame(p.y), lateral = clamp((p.x - hidden.center) / hidden.half, -1, 1); return inferredGoldUv(n, fraction, lateral); };
            const rootY = startY + lengthPixels * .04, tipY = startY + lengthPixels, root = [hiddenFrame(rootY).center, rootY], tip = [hiddenFrame(tipY).center, tipY], start = pieces.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
            sourceFeather(outline, p => shellDepth(p) + height * (.0001 + .0023 * Math.sin(clamp((p.y - startY) / lengthPixels, 0, 1) * Math.PI)), height * .004, .8, texturePoint, undefined, { root, tip, along: 0, drop: 0, front: 0, trail: 0, covert: true, gold: { t, angle, sweep } }, undefined, undefined, 2);
            const leaf = pieces.at(-1), control = feathers.at(-1), native = leaf.userData.nativePositions, frontCount = leaf.userData.frontVertexCount, minY = Math.min(...outline.map(v => v[1])), maxY = Math.max(...outline.map(v => v[1])), leafLength = height * (t < .65 ? .072 + .019 * Math.sin((n % 7 + .4) * .73) : .059 + .010 * Math.sin(n * .8)), halfWidth = height * (t < .65 ? .0105 + .002 * Math.sin(n * 1.9) : .0085 + .0015 * Math.sin(n * 1.3)), leafDepth = height * (t < .65 ? .0028 : .0023), target = [];
            for (let id = 0; id < leaf.getAttribute('position').count; id++) {
                const pixelY = native[id * 2 + 1], fraction = clamp((pixelY - minY) / (maxY - minY), 0, 1), span = horizontalSpan(outline, pixelY), half = Math.max(.001, (span.right - span.left) / 2), lateral = clamp((native[id * 2] - (span.left + span.right) / 2) / half, -1, 1), front = id < frontCount || (id >= frontCount * 2 && (id - frontCount * 2) % 4 % 2 === 0), rounded = Math.pow(Math.sin(Math.PI * (.008 + .984 * fraction)), .65), width = halfWidth * rounded * (.92 - .10 * fraction), camber = leafLength * (.055 * Math.sin(Math.PI * fraction) + .014 * fraction * fraction), sweep = leafLength * .045 * Math.sin(n * 2.3) * fraction * fraction, thickness = height * .00018 + leafDepth * (1 - lateral * lateral) * Math.sin(Math.PI * (.04 + .92 * fraction));
                const local = new THREE.Vector3(camber + (front ? thickness : -thickness * .70), -lateral * width + sweep, (fraction - .04) * leafLength).applyQuaternion(control.sourceFrame).add(control.root);
                target.push(...local.toArray());
            }
            const attribute = new THREE.Float32BufferAttribute(target, 3);
            attribute.name = 'stretch';
            leaf.morphAttributes.position[0] = attribute;
            const crossedAttribute = attribute.clone();
            crossedAttribute.name = 'crossed';
            leaf.morphAttributes.position[2] = crossedAttribute;
            const normalGeometry = new THREE.BufferGeometry();
            normalGeometry.setIndex(leaf.index);
            normalGeometry.setAttribute('position', attribute);
            normalGeometry.computeVertexNormals();
            leaf.morphAttributes.normal[0] = normalGeometry.getAttribute('normal').clone();
            leaf.morphAttributes.normal[2] = normalGeometry.getAttribute('normal').clone();
            normalGeometry.dispose();
            goldFeatherRanges.push({ start, count: pieces.at(-1).getAttribute('position').count, root, outline, t, angle, sourcePattern: n % goldUvPatches.length });
        });
        const nativeCoordinates = mainGoldGeometry.userData.nativePositions, frontVertexCount = mainGoldGeometry.userData.frontVertexCount, frontIndexCount = mainGoldGeometry.userData.frontIndexCount, mainIndices = mainGoldGeometry.index, nativeAnchorCache = new Map(), sourceDepthCache = new Map();
        function nativeAnchor(p) {
            const key = `${p.x},${p.y}`, cached = nativeAnchorCache.get(key);
            if (cached)
                return cached;
            for (let n = 0; n < frontIndexCount; n += 3) {
                const ids = [mainIndices.getX(n), mainIndices.getX(n + 1), mainIndices.getX(n + 2)], a = ids[0] * 2, b = ids[1] * 2, c = ids[2] * 2, ax = nativeCoordinates[a], ay = nativeCoordinates[a + 1], bx = nativeCoordinates[b], by = nativeCoordinates[b + 1], cx = nativeCoordinates[c], cy = nativeCoordinates[c + 1], d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
                if (Math.abs(d) < 1e-12)
                    continue;
                const wa = ((by - cy) * (p.x - cx) + (cx - bx) * (p.y - cy)) / d, wb = ((cy - ay) * (p.x - cx) + (ax - cx) * (p.y - cy)) / d, wc = 1 - wa - wb;
                if (Math.min(wa, wb, wc) >= -1e-7) {
                    const result = { ids, weights: [wa, wb, wc] };
                    if (nativeAnchorCache.size < 256)
                        nativeAnchorCache.set(key, result);
                    return result;
                }
            }
            throw Error('A gold feather root left the native support envelope.');
        }
        const canonicalSurface = (anchor, back) => {
            const result = new THREE.Vector3(), position = mainGoldGeometry.getAttribute('position'), weight = mainGoldGeometry.getAttribute('skinWeight');
            for (let n = 0; n < 3; n++) {
                const id = anchor.ids[n] + (back ? frontVertexCount : 0), p = new THREE.Vector3().fromBufferAttribute(position, id), lower = weight.getY(id);
                result.addScaledVector(p.clone().applyMatrix4(upperSkin).lerp(p.applyMatrix4(lowerSkin), lower), anchor.weights[n]);
            }
            return result;
        };
        const goldSurfaceRoot = (spec, nativeRoot, bindRoot, pointAmount, axillaryAmount = 0) => {
            const lateral = Math.sin(spec.angle) * .83, front = Math.cos(spec.angle) * .83, native = nativeChart.inverse(nativeChart.atStation(spec.t, lateral)).lerp(nativeRoot, pointAmount), anchor = nativeAnchor(native), round = Math.sqrt(1 - lateral * lateral), baseMix = clamp((.76 + (front >= 0 ? front : front * .76) / round) / 1.76, 0, 1), key = `${nativeRoot.x},${nativeRoot.y}`;
            let sourceMix = sourceDepthCache.get(key);
            if (sourceMix === undefined) {
                const sourceAnchor = nativeAnchor(nativeRoot), sourceFront = canonicalSurface(sourceAnchor, false), sourceBack = canonicalSurface(sourceAnchor, true), sourceRoot = bindRoot.clone().applyMatrix4(lowerSkin);
                const ratio = (sourceRoot.x - sourceBack.x) / (sourceFront.x - sourceBack.x);
                sourceMix = spec.sourceStandOff ? ratio : clamp(ratio, 0, 1);
                sourceDepthCache.set(key, sourceMix);
            }
            const frontPoint = new THREE.Vector3(), backPoint = new THREE.Vector3(), sample = new THREE.Vector3();
            for (let n = 0; n < 3; n++) {
                mesh.getVertexPosition(mainGoldOffset + anchor.ids[n], sample);
                frontPoint.addScaledVector(sample, anchor.weights[n]);
                mesh.getVertexPosition(mainGoldOffset + anchor.ids[n] + frontVertexCount, sample);
                backPoint.addScaledVector(sample, anchor.weights[n]);
            }
            return backPoint.lerp(frontPoint, THREE.MathUtils.lerp(THREE.MathUtils.lerp(baseMix, .985, axillaryAmount), sourceMix, pointAmount));
        };
        const connector = pieces[0], connectorTarget = [];
        for (const { t, lateral, front } of connectorCoordinates) {
            const map = anatomicalCurves.stretch, frame = map.frame(t), profile = goldProfile('stretch', t), p = map.curve.getPoint(t).addScaledVector(frame.side, lateral * (sign < 0 ? 1 : -1) * Math.max(height * .0015, profile.breadth * .72)).addScaledVector(frame.normal, front * Math.max(height * .0015, profile.depth * .72));
            connectorTarget.push(...p.applyMatrix4(inverseStretchBind(t)).toArray());
        }
        const targetAttribute = new THREE.Float32BufferAttribute(connectorTarget, 3);
        targetAttribute.name = 'stretch';
        connector.morphAttributes.position[0] = targetAttribute;
        const targetGeometry = new THREE.BufferGeometry();
        targetGeometry.setIndex(connector.index);
        targetGeometry.setAttribute('position', targetAttribute);
        targetGeometry.computeVertexNormals();
        connector.morphAttributes.normal[0] = targetGeometry.getAttribute('normal').clone();
        targetGeometry.dispose();
        const crossedConnectorTarget = [];
        for (const { t, lateral, front } of connectorCoordinates) {
            const map = anatomicalCurves.crossed, frame = map.frame(t), profile = goldProfile('crossed', t), p = map.curve.getPoint(t).addScaledVector(frame.side, lateral * (sign < 0 ? 1 : -1) * Math.max(height * .0015, profile.breadth * .72)).addScaledVector(frame.normal, front * Math.max(height * .0015, profile.depth * .72));
            crossedConnectorTarget.push(...p.applyMatrix4(inverseCrossedBind(t)).toArray());
        }
        const crossedConnectorAttribute = new THREE.Float32BufferAttribute(crossedConnectorTarget, 3);
        crossedConnectorAttribute.name = 'crossed';
        connector.morphAttributes.position[2] = crossedConnectorAttribute;
        const crossedConnectorGeometry = new THREE.BufferGeometry();
        crossedConnectorGeometry.setIndex(connector.index);
        crossedConnectorGeometry.setAttribute('position', crossedConnectorAttribute);
        crossedConnectorGeometry.computeVertexNormals();
        connector.morphAttributes.normal[2] = crossedConnectorGeometry.getAttribute('normal').clone();
        crossedConnectorGeometry.dispose();
        if (sourceOverhangControl) {
            const f = sourceOverhangControl, anchor = nativeAnchor(f.nativeRoot), front = canonicalSurface(anchor, false), back = canonicalSurface(anchor, true), leafEnd = f.root.clone().applyMatrix4(lowerSkin), bodyStart = front.clone().lerp(back, .5).lerp(leafEnd, .05), length = bodyStart.distanceTo(leafEnd), radius = height * .0003;
            if (!Number.isFinite(length) || length <= radius * 2)
                throw Error('Invalid authored feather root shaft');
            const cylinder = new THREE.CylinderGeometry(radius, radius, length, 8, 1, false), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), leafEnd.clone().sub(bodyStart).normalize()), mid = bodyStart.clone().add(leafEnd).multiplyScalar(.5), inverse = inverseBind(.8);
            cylinder.applyQuaternion(q).translate(mid.x, mid.y, mid.z).applyMatrix4(inverse);
            const p = cylinder.getAttribute('position'), positions = Array.from(p.array), tex = goldenTexture(f.nativeRoot, true), uvs = [];
            for (let i = 0; i < p.count; i++)
                uvs.push(tex.x, tex.y);
            const ownBone = 3 + feathers.indexOf(f), stem = makeGeometry(positions, uvs, Array.from(cylinder.index.array), Array(p.count).fill(.8), undefined, ownBone), start = pieces.reduce((n, g) => n + g.getAttribute('position').count, 0);
            sourceOverhangStem = { start, count: p.count, ownBone, sourceBindStart: bodyStart.clone().applyMatrix4(inverse).toArray(), sourceBindEnd: leafEnd.clone().applyMatrix4(inverse).toArray(), radius, length, initialSourceBodyMix: .5, bodyEndShaftInset: .05, scope: "Reference-derived runtime geometry with inferred hidden anatomy." };
            pieces.push(stem);
            cylinder.dispose();
        }
        let coherentGoldPieces = 0, coherentGoldVertices = 0;
        for (const g of pieces) {
            const count = g.getAttribute('position').count, original = g.getAttribute('uv'), native = new Float32Array(count * 2), gold = new Float32Array(count * 2), rule = new Float32Array(count * 2), marked = g.userData.coherentGoldChart === true, coords = g.userData.nativePositions, frontCount = g.userData.frontVertexCount;
            if (marked && (!coords || coords.length !== count * 2 || !frontCount))
                throw Error('Missing gold material coordinates');
            if (marked) {
                coherentGoldPieces++;
                coherentGoldVertices += count;
            }
            for (let i = 0; i < count; i++) {
                if (marked) {
                    const p = new THREE.Vector2(coords[i * 2], coords[i * 2 + 1]), n = uv(p.x, p.y), inferred = goldenTexture(p, false);
                    native.set(n.toArray(), i * 2);
                    gold.set(inferred.toArray(), i * 2);
                    rule[i * 2] = 1;
                    rule[i * 2 + 1] = i < frontCount ? 1 : 0;
                }
                else {
                    native[i * 2] = gold[i * 2] = original.getX(i);
                    native[i * 2 + 1] = gold[i * 2 + 1] = original.getY(i);
                }
            }
            g.setAttribute('speckyNativeUv', new THREE.BufferAttribute(native, 2));
            g.setAttribute('speckyGoldUv', new THREE.BufferAttribute(gold, 2));
            g.setAttribute('speckyGoldRule', new THREE.BufferAttribute(rule, 2));
        }
        const geometry = mergeGeometries(pieces, false);
        pieces.forEach(g => g.dispose());
        geometry.computeBoundingSphere();
        const mesh = new THREE.SkinnedMesh(geometry, material);
        mesh.name = sign < 0 ? 'Source-contour left wing' : 'Source-contour right wing';
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.userData.interaction = 'wing';
        mesh.userData.evaluateNativeTarget = (pose, p, front = 1) => chartSurface(pose, nativeChart.forward(p), front).point;
        mesh.userData.continuousChart = nativeChart;
        mesh.userData.evaluateReliefNative = (pose, p, front = 1) => chartSurface(pose, nativeChart.forward(p), front);
        mesh.userData.innerElbowRelief = innerElbowRelief.metadata;
        mesh.userData.shoulderJet = { delta: shoulderJetDelta, scope: "Reference-derived runtime geometry with inferred hidden anatomy.", jets: [...shoulderJets].map(([pose, j]) => ({ pose, ...j })) };
        mesh.userData.evaluateShoulderJetCoefficients = (pose, s) => ({ original: originalShoulderCoefficients(pose, s), jet: s > 0 && s < shoulderJetDelta ? shoulderJetCoefficients(pose, s) : originalShoulderCoefficients(pose, s) });
        mesh.userData.evaluateAnatomicalStation = (pose, t, lateral = 0, front = 0) => chartSurface(pose, nativeChart.atStation(t, lateral), front).point;
        mesh.userData.mainGold = { diagnosticOnly: true, continuousChart: nativeChart.metadata, offset: mainGoldOffset, count: mainGoldGeometry.getAttribute('position').count, frontVertexCount, frontIndexCount, nativeCoordinates: [...nativeCoordinates], nativeDomain: mainGoldGeometry.userData.nativeDomain };
        mesh.userData.continuousConnector = { capCenterVertices: connectorCapCenters, rings: connectorRings, radial: connectorRadial, hiddenAnatomy: 'inferred', nativeGoldenUv: [405, 375, 412, 430] };
        mesh.userData.stretchPlumage = { goldEnvelope: 'anatomical support under individual gold plumage', feathers: 'closed rigid gold layers plus folded source red/green feather stacks', rigidFeatherCount: feathers.length, goldFeatherCount: goldLayout.length };
        mesh.userData.goldLayerPrototype = { canonical: 'inferred closed volumes inside native source shell', attachment: 'barycentric actual posed gold front/back volume', goldFeatherRanges, roundedGoldOutline, goldUvPatches, tipLiftFraction: .025, buriedShoulder: A.toArray(), fixedBoneFractions: [.167, .163] };
        mesh.userData.tessellationPrototype = { connectorRings, connectorRadial, featherInteriorRings: 4, goldFeatherInteriorRings: 2, maxNativeBoundaryEdgePixels: 12, contours: contourTessellation };
        const positionAttribute = geometry.getAttribute('position'), weightAttribute = geometry.getAttribute('skinWeight'), indexAttribute = geometry.getAttribute('skinIndex');
        let performanceRadius = height * .70;
        for (let i = 0; i < positionAttribute.count; i++)
            for (const positions of [positionAttribute, ...geometry.morphAttributes.position]) {
                vertex.fromBufferAttribute(positions, i);
                const bone = indexAttribute.getX(i);
                if (bone >= 3) {
                    const f = feathers[bone - 3];
                    performanceRadius = Math.max(performanceRadius, L1 + Math.max(f.root.distanceTo(E), L2 + height * .10) + vertex.distanceTo(f.root));
                }
                else {
                    const lower = weightAttribute.getY(i);
                    performanceRadius = Math.max(performanceRadius, (1 - lower) * vertex.distanceTo(A) + lower * (L1 + vertex.distanceTo(E)));
                }
            }
        mesh.boundingSphere = new THREE.Sphere(A.clone(), performanceRadius * 1.02 + 1e-5);
        mesh.userData.performanceBounds = { method: "Reference-derived runtime geometry with inferred hidden anatomy.", radius: mesh.boundingSphere.radius };
        const shoulder = new THREE.Bone(), elbow = new THREE.Bone(), socket = new THREE.Bone();
        shoulder.name = sign < 0 ? 'Source left shoulder' : 'Source right shoulder';
        elbow.name = 'Anatomical elbow';
        socket.name = 'Reference hand wrist socket';
        shoulder.position.copy(A);
        elbow.position.copy(E).sub(A);
        socket.position.copy(W).sub(E);
        shoulder.add(elbow);
        elbow.add(socket);
        feathers.forEach(f => elbow.add(f.bone));
        mesh.add(shoulder);
        root.add(mesh);
        root.updateMatrixWorld(true);
        const skeleton = new THREE.Skeleton([shoulder, elbow, socket, ...feathers.map(f => f.bone)]);
        mesh.bind(skeleton);
        const hand = handFactory?.(bounds, texture, { mirror: sign > 0 });
        if (hand)
            socket.add(hand.group);
        mesh.userData.coherentGoldCharts = { pieces: coherentGoldPieces, vertices: coherentGoldVertices, scope: "Reference-derived runtime geometry with inferred hidden anatomy." };
        mesh.userData.sourceOverhangStem = sourceOverhangStem;
        mesh.userData.overhangSourceControl = overhangSourceControls.find(c => c.sign === sign);
        handles.push({ sign, mesh, shoulder, elbow, socket, A, E, W, restUpper: E.clone().sub(A).normalize(), restLower: W.clone().sub(E).normalize(), L1, L2, hand, feathers, plumageAnchor, plumageBindAnchor, goldFrame, goldSurfaceRoot });
    }
    const diagnostics = { construction: "Reference-derived articulated wing geometry", geometryVertices: handles.reduce((n, h) => n + h.mesh.geometry.getAttribute('position').count, 0), leftReach: [0, 0, 0], rightReach: [0, 0, 0], leftWorldReach: [0, 0, 0], rightWorldReach: [0, 0, 0], maxBoneLengthError: 0, pose: 'rest', amount: 0 };
    const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), desiredHand = new THREE.Quaternion(), interpolatedHand = new THREE.Quaternion(), restHand = new THREE.Quaternion(), axisX = new THREE.Vector3(1, 0, 0), axisY = new THREE.Vector3(0, 1, 0), axisZ = new THREE.Vector3(0, 0, 1);
    function update(kind, amount) {
        const requestedAmount = kind === 'rest' ? 0 : clamp(amount, 0, 1);
        diagnostics.pose = kind;
        diagnostics.amount = requestedAmount;
        diagnostics.maxBoneLengthError = 0;
        for (const h of handles) {
            const a = kind === 'point' && h.sign > 0 ? 0 : kind === 'crossed' && requestedAmount > 0 && requestedAmount < 1 ? requestedAmount + (h.sign > 0 ? .14 : -.14) * Math.sin(Math.PI * requestedAmount) : requestedAmount;
            const restTarget = point(h.sign < 0 ? RELAXED_NEAR_REST_U : .890, .370, .130), target = restTarget.clone(), restPole = h.sign < 0 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-1, h.sign * .1, 0);
            let pole = restPole.clone(), handAngle = Math.PI, curl = .35;
            if (kind === 'point' && h.sign < 0) {
                target.copy(point(.345, .344, .25));
                pole.set(-.7, -.5, -.05);
                handAngle = 0;
                curl = .35 * (1 - a);
            }
            else if (kind === 'stretch') {
                target.copy(h.A).add(new THREE.Vector3(.065, h.sign * height * .262, -height * .025));
                pole.set(0, 0, -1);
                handAngle = -h.sign * THREE.MathUtils.degToRad(75);
                curl = THREE.MathUtils.lerp(.35, .25, a);
            }
            else if (kind === 'crossed') {
                target.copy(crossedWrist(h.sign));
                pole.copy(crossedPole(h.sign));
                handAngle = h.sign * Math.PI / 2;
                curl = THREE.MathUtils.lerp(.35, 1, a);
            }
            const poseOffset = target.clone().sub(h.A), maximumReach = (h.L1 + h.L2) * .98;
            if (poseOffset.length() > maximumReach)
                target.copy(h.A).add(poseOffset.setLength(maximumReach));
            const poseTarget = target.clone();
            target.copy(interpolateWrist(h.A, restTarget, poseTarget, a));
            if (kind === 'crossed' && a > 0 && a < 1) {
                const clearance = Math.sin(Math.PI * a) ** 2;
                target.x += height * (h.sign < 0 ? .140 : .055) * clearance;
                target.z += height * (h.sign < 0 ? .120 : .070) * clearance;
                const reach = target.clone().sub(h.A);
                if (reach.length() > maximumReach)
                    target.copy(h.A).add(reach.setLength(maximumReach));
            }
            pole = transportedPole(h.A, restTarget, poseTarget, target, restPole, pole, a);
            const solved = solve(h.A, target, h.L1, h.L2, pole);
            const upper = solved.elbow.clone().sub(h.A).normalize(), lower = solved.wrist.clone().sub(solved.elbow).normalize();
            q1.setFromUnitVectors(h.restUpper, upper);
            q2.setFromUnitVectors(h.restLower, lower);
            h.shoulder.quaternion.copy(q1);
            h.elbow.quaternion.copy(q1).invert().multiply(q2);
            restHand.setFromAxisAngle(axisZ, -h.sign * THREE.MathUtils.degToRad(40)).multiply(new THREE.Quaternion().setFromAxisAngle(axisX, Math.PI));
            desiredHand.setFromAxisAngle(axisX, handAngle);
            if (kind === 'rest' || (kind === 'point' && h.sign > 0))
                desiredHand.copy(restHand);
            else if (kind === 'crossed') {
                const frame = crossedHandFrames.get(h.sign);
                if (frame)
                    desiredHand.copy(frame);
                else
                    desiredHand.premultiply(new THREE.Quaternion().setFromAxisAngle(h.sign < 0 ? axisZ : axisY, h.sign < 0 ? Math.PI * .12 : Math.PI));
            }
            interpolatedHand.copy(restHand).slerp(desiredHand, a);
            h.socket.quaternion.copy(q2).invert().multiply(interpolatedHand);
            h.hand?.setCurl(curl);
            const poseAware = h.hand;
            if (typeof poseAware?.setPoseState === 'function')
                poseAware.setPoseState({ mode: kind, phase: kind === 'rest' ? 0 : a, parentRestSource: restHand.toArray(), curl, graspAmount: kind === 'crossed' ? a * crossedGraspAmount(h.sign) : 0 });
            else
                h.hand?.setFingerPose?.(kind === 'point' && h.sign < 0 ? 'source' : kind === 'stretch' ? 'spread' : kind === 'crossed' ? 'grasp' : 'relaxed', kind === 'rest' || (kind === 'point' && h.sign > 0) ? 0 : kind === 'crossed' ? a * crossedGraspAmount(h.sign) : a);
            const progress = smooth(a), influences = h.mesh.morphTargetInfluences;
            influences[0] = kind === 'stretch' ? progress : 0;
            influences[1] = 1 - progress;
            influences[2] = kind === 'crossed' ? progress : 0;
            h.mesh.updateMatrixWorld(true);
            h.mesh.skeleton.update();
            for (const f of h.feathers) {
                if (kind === 'point' && a === 1) {
                    f.bone.quaternion.identity();
                    f.bone.position.set(0, 0, 0);
                    continue;
                }
                if (f.gold) {
                    const inverseLower = q2.clone().invert(), rootOffset = f.root.clone().sub(h.E), rest = h.goldFrame('rest', f.gold, f.length), destination = kind === 'stretch' ? 'stretch' : kind === 'crossed' ? 'crossed' : 'rest', placed = h.goldFrame(destination, kind === 'stretch' && f.gold.t < .65 && Math.cos(f.gold.angle) > 0 ? { ...f.gold, t: .10 + f.gold.t * .75, angle: (h.plumageAnchor('stretch', f.gold.t, 1, 0).point.z < h.plumageAnchor('stretch', f.gold.t, 0, 0).point.z ? 1 : -1) * (.40 + .72 * clamp((f.gold.angle + 1.1) / 2.2, 0, 1)) } : f.gold, f.length), restRotation = inverseLower.clone().multiply(orientationFrame(rest.axis, rest.normal).multiply(f.sourceFrame.clone().invert())), targetRotation = kind === 'point' ? new THREE.Quaternion() : inverseLower.clone().multiply(orientationFrame(placed.axis, placed.normal).multiply(f.sourceFrame.clone().invert()));
                    f.bone.quaternion.copy(restRotation).slerp(targetRotation, progress);
                    const placementSpec = { ...f.gold };
                    if (kind === 'stretch' && f.gold.t < .65 && Math.cos(f.gold.angle) > 0) {
                        const sideSign = h.plumageAnchor('stretch', f.gold.t, 1, 0).point.z < h.plumageAnchor('stretch', f.gold.t, 0, 0).point.z ? 1 : -1;
                        const targetT = .10 + f.gold.t * .75, targetAngle = sideSign * (.40 + .72 * clamp((f.gold.angle + 1.1) / 2.2, 0, 1));
                        placementSpec.t = THREE.MathUtils.lerp(f.gold.t, targetT, progress);
                        placementSpec.angle = THREE.MathUtils.lerp(f.gold.angle, targetAngle, progress);
                    }
                    const currentRoot = h.goldSurfaceRoot(placementSpec, f.nativeRoot, f.root, kind === 'point' ? progress : 0, kind === 'stretch' && Math.cos(f.gold.angle) > 0 ? progress : 0);
                    f.bone.position.copy(currentRoot).sub(solved.elbow).applyQuaternion(inverseLower).sub(rootOffset.applyQuaternion(f.bone.quaternion));
                    continue;
                }
                const inverseLower = q2.clone().invert(), rootOffset = f.root.clone().sub(h.E), baseRoot = rootOffset.clone().applyQuaternion(q2).add(solved.elbow), restT = f.covert ? .53 + f.order * .045 : .61 + f.order * .035, restLateral = -h.sign * (f.covert ? .40 : .55), restFront = f.covert ? .55 : .30, restAnchor = h.plumageAnchor('rest', restT, restLateral, restFront), restAxis = new THREE.Vector3(0, h.sign * .10, -1).normalize();
                const restRotation = inverseLower.clone().multiply(orientationFrame(restAxis, restAnchor.normal).multiply(f.sourceFrame.clone().invert()));
                let targetRotation = restRotation.clone(), destination = 'rest', targetT = restT, targetLateral = restLateral, targetFront = restFront;
                if (kind === 'point')
                    targetRotation.identity();
                else if (kind === 'stretch') {
                    const anchor = h.plumageAnchor('stretch', .5 + f.along * .5, 0, 0), sideSign = Math.sign(anchor.tangent.clone().cross(anchor.normal).z) || 1, placed = h.plumageAnchor('stretch', .5 + f.along * .5, -sideSign * (f.covert ? .20 : .35), f.covert ? .60 : .45), axis = lower.clone().multiplyScalar(.7).addScaledVector(axisZ, -f.drop).normalize();
                    destination = 'stretch';
                    targetT = .5 + f.along * .5;
                    targetLateral = -sideSign * (f.covert ? .20 : .35);
                    targetFront = f.covert ? .60 : .45;
                    targetRotation.copy(inverseLower).multiply(orientationFrame(axis, placed.normal).multiply(f.sourceFrame.clone().invert()));
                }
                else if (kind === 'crossed') {
                    const placed = h.plumageAnchor('crossed', f.covert ? .64 + f.order * .035 : .53 + f.order * .025, f.covert ? -.03 + f.order * .02 : -.06 + f.order * .04, f.covert ? .65 : .45);
                    destination = 'crossed';
                    targetT = f.covert ? .64 + f.order * .035 : .53 + f.order * .025;
                    targetLateral = f.covert ? -.03 + f.order * .02 : -.06 + f.order * .04;
                    targetFront = f.covert ? .65 : .45;
                    targetRotation.copy(inverseLower).multiply(orientationFrame(placed.tangent, placed.normal).multiply(f.sourceFrame.clone().invert()));
                }
                f.bone.quaternion.copy(restRotation).slerp(targetRotation, progress);
                const atT = THREE.MathUtils.lerp(restT, targetT, progress), atLateral = THREE.MathUtils.lerp(restLateral, targetLateral, progress), atFront = THREE.MathUtils.lerp(restFront, targetFront, progress), restBind = h.plumageBindAnchor('rest', atT, atLateral, atFront), poseBind = h.plumageBindAnchor(destination, atT, atLateral, atFront), rootBind = restBind.point.lerp(poseBind.point, progress), skinLower = smooth((restBind.parameter - .36) / .26);
                const currentRoot = rootBind.clone().sub(h.A).applyQuaternion(q1).add(h.A).lerp(rootBind.clone().sub(h.E).applyQuaternion(q2).add(solved.elbow), skinLower);
                if (kind === 'point')
                    currentRoot.lerp(baseRoot, progress);
                f.bone.position.copy(currentRoot).sub(solved.elbow).applyQuaternion(inverseLower).sub(rootOffset.applyQuaternion(f.bone.quaternion));
            }
            for (const leaf of axillaryFans.get(h.sign) ?? []) {
                const open = kind === 'stretch' ? smooth(clamp((a - leaf.order * .012 - leaf.row * .025) / (.90 - leaf.order * .012), 0, 1)) : 0;
                const along = .11 + leaf.order * .098 + leaf.row * .035, anchor = h.A.clone().lerp(solved.elbow, along);
                anchor.x -= height * THREE.MathUtils.lerp(.046, leaf.row ? .002 : .010, open);
                anchor.z -= height * ((leaf.row ? .003 : .006) + .025) * open;
                leaf.mesh.position.copy(anchor);
                const closedAxis = solved.wrist.clone().sub(h.A).normalize(), spread = THREE.MathUtils.lerp(-.18, .76, leaf.order / 6), openAxis = new THREE.Vector3(-.09, h.sign * spread, -1).normalize();
                const foldedFrame = orientationFrame(closedAxis, new THREE.Vector3(1, 0, 0)), openedFrame = orientationFrame(openAxis, new THREE.Vector3(1, 0, 0));
                leaf.mesh.quaternion.copy(foldedFrame).slerp(openedFrame, open);
            }
            h.mesh.updateMatrixWorld(true);
            h.mesh.skeleton.update();
            const E = h.elbow.getWorldPosition(new THREE.Vector3()), W = h.socket.getWorldPosition(new THREE.Vector3());
            (h.sign < 0 ? diagnostics.leftWorldReach : diagnostics.rightWorldReach).splice(0, 3, ...W.toArray());
            root.worldToLocal(E);
            root.worldToLocal(W);
            diagnostics.maxBoneLengthError = Math.max(diagnostics.maxBoneLengthError, Math.abs(E.distanceTo(h.A) - h.L1), Math.abs(W.distanceTo(E) - h.L2));
            (h.sign < 0 ? diagnostics.leftReach : diagnostics.rightReach).splice(0, 3, ...W.toArray());
        }
        return diagnostics;
    }
    function fitCrossContact() {
        if (handles.some(h => !h.hand))
            return;
        update('crossed', 1);
        function nativeSample(h, name, pixel, back = false) {
            const object = h.hand.group.getObjectByName(`Source-shaped ${name}`);
            if (!(object instanceof THREE.Mesh))
                return;
            const native = object.geometry.getAttribute('inferredBoundaryUv'), normal = object.geometry.getAttribute('normal');
            if (!native)
                return;
            let found = -1, best = Infinity;
            for (let n = 0; n < native.count; n++) {
                if (back && normal.getX(n) > -.2)
                    continue;
                const d = (native.getX(n) * 473 - pixel[0]) ** 2 + ((1 - native.getY(n)) * 743 - pixel[1]) ** 2;
                if (d < best) {
                    best = d;
                    found = n;
                }
            }
            if (found < 0)
                return;
            return h.socket.worldToLocal(object.localToWorld(object.getVertexPosition(found, new THREE.Vector3())));
        }
        function snapshotGold(h) {
            const source = h.mesh.geometry, positions = new Float32Array(source.getAttribute('position').count * 3), ids = source.getAttribute('skinIndex'), index = source.index, triangles = [], components = [], ranges = [];
            let offset = (connectorRingsFor(h) + 1) * (connectorRadialFor(h) + 1) + 2;
            const oldContours = h.sign < 0 ? 13 : 7;
            for (const [i, c] of h.mesh.userData.tessellationPrototype.contours.entries()) {
                ranges.push({ start: c.start, end: c.start + c.count, id: i });
            }
            const component = (vertex) => ranges.find(r => vertex >= r.start && vertex < r.end)?.id ?? -1;
            for (let n = 0; n < positions.length / 3; n++)
                positions.set(h.mesh.getVertexPosition(n, new THREE.Vector3()).toArray(), n * 3);
            for (let n = 0; n < index.count; n += 3) {
                const a = index.getX(n), b = index.getX(n + 1), c = index.getX(n + 2), bone = ids.getX(a), part = component(a);
                if (part < 0 || (bone >= 3 && !h.feathers[bone - 3].gold))
                    continue;
                triangles.push(a, b, c);
                components.push(part);
            }
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geometry.setIndex(triangles);
            geometry.computeBoundingSphere();
            return { mesh: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), components, vertices: [...new Set(triangles)] };
        }
        function connectorRingsFor(h) { return h.mesh.userData.continuousConnector.rings; }
        function connectorRadialFor(h) { return h.mesh.userData.continuousConnector.radial; }
        const surfaces = handles.map(snapshotGold), raycaster = new THREE.Raycaster(), sourcePalm = new THREE.Vector3(-1, 0, 0), probeDirection = new THREE.Vector3(.937, .273, .217).normalize();
        function inside(surface, point) {
            raycaster.set(point, probeDirection);
            raycaster.near = 1e-7;
            raycaster.far = Infinity;
            const hits = raycaster.intersectObject(surface.mesh, false), parts = new Map();
            for (const hit of hits) {
                const part = surface.components[hit.faceIndex], distances = parts.get(part) ?? [];
                if (!distances.length || Math.abs(hit.distance - distances.at(-1)) > 1e-7)
                    distances.push(hit.distance);
                parts.set(part, distances);
            }
            return [...parts.values()].some(distances => distances.length % 2 === 1);
        }
        for (let i = 0; i < handles.length; i++) {
            const h = handles[i], other = handles[1 - i], surface = surfaces[1 - i], pads = [[156, 430], [162, 430], [168, 430], [158, 447], [165, 447], [172, 447], [158, 465], [164, 465], [170, 465]].map(p => nativeSample(h, 'palm', p, true));
            if (pads.some(p => !p))
                continue;
            const pad = pads.reduce((p, v) => p.add(v), new THREE.Vector3()).multiplyScalar(1 / pads.length), rootPixels = [[160, 410], [155, 447], [160, 480]], tipPixels = [[219, 394], [243, 440], [231, 474]], tips = tipPixels.map(p => nativeSample(h, 'palm', p)), roots = rootPixels.map(p => nativeSample(h, 'palm', p));
            if (tips.some(p => !p) || roots.some(p => !p))
                continue;
            const finger = h.sign < 0 ? tips.reduce((p, v) => p.add(v), new THREE.Vector3()).sub(roots.reduce((p, v) => p.add(v), new THREE.Vector3())) : roots.reduce((p, v) => p.add(v), new THREE.Vector3()).multiplyScalar(1 / roots.length);
            finger.addScaledVector(sourcePalm, -sourcePalm.dot(finger)).normalize();
            const sourceFrameInverse = orientationFrame(finger, sourcePalm).invert(), wrist = crossedWrist(h.sign), candidates = [];
            const darkTips = [nativeSample(h, 'upperDigit', [179, 326]), nativeSample(h, 'sideDigit', [246, 366])].filter((p) => !!p), allTips = [...tips, ...darkTips];
            const forearm = root.worldToLocal(other.socket.getWorldPosition(new THREE.Vector3())).sub(root.worldToLocal(other.elbow.getWorldPosition(new THREE.Vector3()))).normalize();
            for (let t = .24; t <= .6801; t += .02) {
                const anchor = other.plumageAnchor('crossed', t, 0, 0), tangent = anchor.tangent, viewer = new THREE.Vector3(1, 0, 0).addScaledVector(tangent, -tangent.x).normalize();
                for (let degrees = -70; degrees <= 70; degrees += 10) {
                    const radial = viewer.clone().applyAxisAngle(tangent, THREE.MathUtils.degToRad(degrees));
                    raycaster.set(anchor.point.clone().addScaledVector(radial, height * .15), radial.clone().negate());
                    raycaster.near = 0;
                    raycaster.far = height * .25;
                    const hit = raycaster.intersectObject(surface.mesh, false).find(hit => hit.point.distanceTo(anchor.point) < height * .095);
                    if (!hit?.face)
                        continue;
                    const normal = hit.face.normal.clone();
                    if (normal.dot(radial) < 0)
                        normal.negate();
                    normal.multiplyScalar(.25).addScaledVector(radial, .75).normalize();
                    if (normal.x < (h.sign < 0 ? .45 : .30) || (h.sign < 0 ? normal.z < .15 : normal.z > -.10))
                        continue;
                    const outward = forearm.clone().negate().addScaledVector(normal, forearm.dot(normal)).normalize();
                    for (const skew of [-35, -20, -10, 0, 10, 20, 35]) {
                        const direction = outward.clone().applyAxisAngle(normal, THREE.MathUtils.degToRad(skew));
                        if (direction.y * (-h.sign) < .65 || direction.z > (h.sign < 0 ? .45 : .20) || direction.z < (h.sign < 0 ? -.35 : -.60))
                            continue;
                        const q = orientationFrame(direction, normal.clone().negate()).multiply(sourceFrameInverse), point = hit.point.clone().addScaledVector(normal, height * .002);
                        let gap = Infinity, localPad = pad;
                        for (const candidatePad of pads) {
                            const distance = candidatePad.clone().applyQuaternion(q).add(wrist).distanceTo(point);
                            if (distance < gap) {
                                gap = distance;
                                localPad = candidatePad;
                            }
                        }
                        const score = 3 * gap * gap + skew * skew * (height * .00005) ** 2;
                        candidates.push({ q, point, normal, pad: localPad, t, azimuth: degrees, skew, gap, score, penetrating: 0 });
                    }
                }
            }
            const cloud = surface.mesh.geometry.getAttribute('position'), probe = new THREE.Vector3();
            for (const candidate of candidates) {
                for (let i = 0; i < allTips.length; i++) {
                    const p = allTips[i].clone().applyQuaternion(candidate.q).add(wrist);
                    if (p.y > bounds.min.y + width * .55 && p.y < bounds.min.y + width * .75 && p.z > bounds.min.z + height * .31 && p.z < bounds.min.z + height * .50)
                        candidate.score += Math.max(0, .170 - p.x) ** 2 * 40;
                    if (i >= 3)
                        continue;
                    let distance = Infinity;
                    for (let n = 0; n < surface.vertices.length; n += 8) {
                        probe.fromBufferAttribute(cloud, surface.vertices[n]);
                        distance = Math.min(distance, p.distanceToSquared(probe));
                    }
                    candidate.score += distance * .001;
                }
            }
            candidates.sort((a, b) => a.score - b.score);
            for (const candidate of candidates.slice(0, 96)) {
                for (const localPoint of [...allTips, ...pads]) {
                    const p = localPoint.clone().applyQuaternion(candidate.q).add(wrist), penetrating = inside(surface, p);
                    if (!penetrating)
                        continue;
                    candidate.penetrating++;
                    let distance = Infinity;
                    for (let n = 0; n < surface.vertices.length; n += 2) {
                        probe.fromBufferAttribute(cloud, surface.vertices[n]);
                        distance = Math.min(distance, p.distanceToSquared(probe));
                    }
                    candidate.score += Math.max(0, Math.sqrt(distance) - height * .0015) ** 2 * 20;
                }
            }
            const selected = candidates.slice(0, 96).sort((a, b) => a.score - b.score)[0];
            if (!selected)
                continue;
            crossedHandFrames.set(h.sign, selected.q);
            const contact = selected.pad.clone().applyQuaternion(selected.q).add(wrist), normal = sourcePalm.clone().applyQuaternion(selected.q), fingerDirection = finger.clone().applyQuaternion(selected.q), closest = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), triangle = new THREE.Triangle(), positions = surface.mesh.geometry.getAttribute('position'), indices = surface.mesh.geometry.index;
            const pointMetrics = (p) => { const point = p.clone().applyQuaternion(selected.q).add(wrist); let distance = Infinity; for (let n = 0; n < indices.count; n += 3) {
                a.fromBufferAttribute(positions, indices.getX(n));
                b.fromBufferAttribute(positions, indices.getX(n + 1));
                c.fromBufferAttribute(positions, indices.getX(n + 2));
                triangle.set(a, b, c).closestPointToPoint(point, closest);
                distance = Math.min(distance, point.distanceTo(closest));
            } return { point: point.toArray(), distance, inside: inside(surface, point) }; };
            const tipMetrics = allTips.map(pointMetrics), padMetrics = pads.map(pointMetrics);
            h.mesh.userData.crossContact = { method: "Reference-derived runtime geometry with inferred hidden anatomy.", frameAxis: h.sign < 0 ? 'short feather-tip' : 'wrist-to-MCP', normalMethod: 'actual hit-face/radial average; finger flow follows opposite fixed forearm toward its elbow', oppositeSign: other.sign, graspAmount: crossedGraspAmount(h.sign), wrist: wrist.toArray(), localPad: selected.pad.toArray(), localFinger: finger.toArray(), contact: contact.toArray(), surface: selected.point.toArray(), surfaceNormal: selected.normal.toArray(), palmNormal: normal.toArray(), fingerDirection: fingerDirection.toArray(), gap: selected.gap, t: selected.t, azimuth: selected.azimuth, skew: selected.skew, tipMetrics, padMetrics, quaternion: selected.q.toArray(), inferredAnatomy: true };
        }
        for (const surface of surfaces) {
            surface.mesh.geometry.dispose();
            surface.mesh.material.dispose();
        }
    }
    crossedHandFrames.set(-1, new THREE.Quaternion(-0.08176763648534541, -0.52247159330859, -0.016198038637466106, 0.8485723960591005));
    crossedHandFrames.set(1, new THREE.Quaternion(0.6981840106204688, 0.06751281355165409, -0.5792278176082126, 0.41530259164744415));
    update('rest', 0);
    return { group: root, update, setPose: update, diagnostics, handles, sourceWingRemovalPolygons, axillaryFans, dispose() { for (const leaves of axillaryFans.values())
            for (const leaf of leaves) {
                leaf.mesh.geometry.dispose();
                leaf.mesh.removeFromParent();
            } for (const h of handles) {
            h.mesh.geometry.dispose();
            h.mesh.skeleton.dispose();
            h.mesh.removeFromParent();
        } material.dispose(); } };
}
