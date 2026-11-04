import { createReferenceHand as createFarControl } from "../hand/legacyHand.js";
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export const ARTWORK_PROJECTION = { width: 1000, height: 1573, foregroundWidth: 984, foregroundHeight: 1561, bottom: 1573 };
export const HAND_WRIST = { depth: .25, u: .345, h: .344 };
export const ORIGINAL_HAND_REGIONS = {
    "palm": [
        [
            166,
            395
        ],
        [
            177,
            389
        ],
        [
            188,
            386
        ],
        [
            198,
            386
        ],
        [
            207,
            390
        ],
        [
            216,
            392
        ],
        [
            219,
            394
        ],
        [
            218,
            399
        ],
        [
            215,
            405
        ],
        [
            209,
            414
        ],
        [
            202,
            420
        ],
        [
            192,
            426
        ],
        [
            184,
            429
        ],
        [
            201,
            430
        ],
        [
            217,
            432
        ],
        [
            231,
            435
        ],
        [
            240,
            438
        ],
        [
            243,
            440
        ],
        [
            240,
            444
        ],
        [
            235,
            448
        ],
        [
            229,
            454
        ],
        [
            221,
            460
        ],
        [
            213,
            464
        ],
        [
            207,
            466
        ],
        [
            217,
            469
        ],
        [
            226,
            471
        ],
        [
            231,
            474
        ],
        [
            228,
            480
        ],
        [
            222,
            486
        ],
        [
            214,
            493
        ],
        [
            204,
            500
        ],
        [
            194,
            505
        ],
        [
            184,
            506
        ],
        [
            174,
            503
        ],
        [
            164,
            498
        ],
        [
            155,
            491
        ],
        [
            150,
            483
        ],
        [
            146,
            472
        ],
        [
            143,
            459
        ],
        [
            142,
            446
        ],
        [
            142,
            433
        ],
        [
            146,
            420
        ],
        [
            155,
            406
        ]
    ],
    "upperDigit": [
        [
            178,
            326
        ],
        [
            181,
            326
        ],
        [
            183,
            330
        ],
        [
            184,
            335
        ],
        [
            189,
            339
        ],
        [
            195,
            343
        ],
        [
            198,
            349
        ],
        [
            201,
            356
        ],
        [
            202,
            363
        ],
        [
            202,
            371
        ],
        [
            200,
            379
        ],
        [
            202,
            385
        ],
        [
            202,
            391
        ],
        [
            198,
            398
        ],
        [
            192,
            403
        ],
        [
            183,
            404
        ],
        [
            176,
            398
        ],
        [
            173,
            389
        ],
        [
            171,
            379
        ],
        [
            169,
            368
        ],
        [
            168,
            357
        ],
        [
            169,
            347
        ],
        [
            171,
            338
        ],
        [
            174,
            331
        ]
    ],
    "sideDigit": [
        [
            245,
            366
        ],
        [
            248,
            367
        ],
        [
            249,
            372
        ],
        [
            248,
            376
        ],
        [
            251,
            381
        ],
        [
            251,
            387
        ],
        [
            249,
            394
        ],
        [
            246,
            401
        ],
        [
            242,
            407
        ],
        [
            238,
            413
        ],
        [
            232,
            420
        ],
        [
            227,
            425
        ],
        [
            221,
            430
        ],
        [
            214,
            430
        ],
        [
            209,
            425
        ],
        [
            209,
            418
        ],
        [
            211,
            408
        ],
        [
            214,
            398
        ],
        [
            217,
            388
        ],
        [
            222,
            380
        ],
        [
            229,
            375
        ],
        [
            236,
            371
        ],
        [
            242,
            368
        ]
    ]
};
{
    const extended = [...ORIGINAL_HAND_REGIONS.sideDigit], at = extended.findIndex(p => p[0] === 214 && p[1] === 430);
    if (at < 0)
        throw Error('Side digit contour root changed');
    const buried = [[216, 438], [207, 447], [199, 447], [196, 440], [200, 432]];
    extended.splice(at, 1, ...buried);
    ORIGINAL_HAND_REGIONS.sideDigit = extended;
}
export const HEAD_SOURCE_REGISTRATION = [[0.4581643618041383, 0.020890622514096586, -0.05883955612131331], [-0.020612006234022134, 0.4643574537671056, 14.050514121273608]];
export function isolatedToOriginal(x, y) { const m = HEAD_SOURCE_REGISTRATION; return [m[0][0] * x + m[0][1] * y + m[0][2], m[1][0] * x + m[1][1] * y + m[1][2]]; }
export function originalToIsolated(x, y) { const m = HEAD_SOURCE_REGISTRATION, a = m[0][0], b = m[0][1], c = m[1][0], d = m[1][1], px = x - m[0][2], py = y - m[1][2], det = a * d - b * c; return [(d * px - b * py) / det, (-c * px + a * py) / det]; }
export const HAND_PIXEL_REGIONS = Object.fromEntries(Object.entries(ORIGINAL_HAND_REGIONS).map(([key, points]) => [key, points.map(([x, y]) => originalToIsolated(x, y))]));
const normalizedRegion = (polygon) => polygon.map(([x, y]) => [x / 984, (1573 - y) / 1561]);
export const HAND_SOURCE_REGIONS = {
    palm: normalizedRegion(HAND_PIXEL_REGIONS.palm),
    upperDigit: normalizedRegion(HAND_PIXEL_REGIONS.upperDigit),
    sideDigit: normalizedRegion(HAND_PIXEL_REGIONS.sideDigit),
};
export function sourceHandAnchor(bounds) {
    return new THREE.Vector3(HAND_WRIST.depth, bounds.min.y + HAND_WRIST.u * (bounds.max.y - bounds.min.y), bounds.min.z + HAND_WRIST.h * (bounds.max.z - bounds.min.z));
}
export function insideHandRegion(u, h) {
    return Object.values(HAND_SOURCE_REGIONS).some(polygon => insidePolygon(u, h, polygon));
}
function insidePolygon(x, y, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i], b = polygon[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
            inside = !inside;
    }
    return inside;
}
function edgeDistance(x, y, polygon) {
    let distance = Infinity;
    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length], dx = b[0] - a[0], dy = b[1] - a[1];
        const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
        distance = Math.min(distance, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
    }
    return distance;
}
const gaussian = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
function inferredPalmNail(x, y) {
    const lobe = (root, tip, width) => {
        const dx = tip[0] - root[0], dy = tip[1] - root[1], length = Math.hypot(dx, dy), along = ((x - root[0]) * dx + (y - root[1]) * dy) / (length * length), across = Math.abs((x - root[0]) * (-dy) + (y - root[1]) * dx) / length;
        return THREE.MathUtils.smoothstep(along, .38, .61) * (1 - THREE.MathUtils.smoothstep(across, width * .72, width));
    };
    return Math.max(lobe([185, 411], [219, 394], 15), lobe([202, 454], [243, 440], 15), lobe([199, 488], [231, 474], 14));
}
function smoothPhysicalNormals(geometry) {
    const p = geometry.getAttribute('position'), index = geometry.index, sums = new Map();
    const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].join(',');
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let f = 0; f < index.count; f += 3) {
        const ids = [index.getX(f), index.getX(f + 1), index.getX(f + 2)];
        a.fromBufferAttribute(p, ids[0]);
        b.fromBufferAttribute(p, ids[1]);
        c.fromBufferAttribute(p, ids[2]);
        const area = b.sub(a).cross(c.sub(a));
        for (const i of ids) {
            const k = key(i), n = sums.get(k) ?? new THREE.Vector3();
            n.add(area);
            sums.set(k, n);
        }
    }
    const normals = [];
    for (let i = 0; i < p.count; i++)
        normals.push(...sums.get(key(i)).clone().normalize().toArray());
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}
function silhouetteVolume(def, bounds, origin) {
    const width = bounds.max.y - bounds.min.y, height = bounds.max.z - bounds.min.z;
    const native = def.polygon.map(([x, y]) => isolatedToOriginal(x, y).map(v => Math.round(v * 1e6) / 1e6));
    const construction = def.polygon.filter((_p, i) => { const a = native[(i + native.length - 1) % native.length], b = native[i], c = native[(i + 1) % native.length]; return Math.hypot(b[0] - (a[0] + c[0]) / 2, b[1] - (a[1] + c[1]) / 2) > 1e-7; });
    const contour = construction.map(([x, y]) => { const p = isolatedToOriginal(x, y); return new THREE.Vector2(Math.round(p[0] * 1e6) / 1e6, -Math.round(p[1] * 1e6) / 1e6); });
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    const positions = [], uvs = [], sourceFront = [], inferred = [], nails = [], goldUvs = [], nailUvs = [], boundaryUvs = [], boundaryBlends = [];
    const sample = (inputX, inputY, front, sideWall = false) => {
        const x = Math.round(inputX * 1e6) / 1e6, y = Math.round(inputY * 1e6) / 1e6;
        const measuredDistance = edgeDistance(x, y, def.polygon), distance = measuredDistance < 2e-6 ? 0 : measuredDistance, round = Math.sqrt(Math.max(0, 1 - Math.exp(-distance / def.radius)));
        const base = def.base(x, y), rim = .0015, depth = def.depth ? def.depth(x, y, distance, front) : (front ? base + rim + (def.front + (def.ridge?.(x, y) ?? 0)) * round : base - rim - def.back * round);
        positions.push(depth - origin.x, bounds.min.y + x / 984 * width - origin.y, bounds.min.z + (1573 - y) / 1561 * height - origin.z);
        const isPhotoFront = front && !sideWall, native = isolatedToOriginal(x, y);
        sourceFront.push(isPhotoFront ? 1 : 0);
        const gu = THREE.MathUtils.clamp((native[0] - 142) / 101, 0, 1), gv = THREE.MathUtils.clamp((native[1] - 386) / 120, 0, 1);
        const gold = [405 + gu * 7, 375 + gv * 55], dark = [182 + gu * 5, 350 + gv * 14];
        const tex = isPhotoFront ? native : gold;
        uvs.push(tex[0] / 473, 1 - tex[1] / 743);
        inferred.push(isPhotoFront ? 0 : 1);
        nails.push(def.palmNails ? inferredPalmNail(native[0], native[1]) : native[0] > 195 && native[1] > 420 ? 1 - THREE.MathUtils.smoothstep(native[1], 425, 440) : 1);
        goldUvs.push(gold[0] / 473, 1 - gold[1] / 743);
        nailUvs.push(dark[0] / 473, 1 - dark[1] / 743);
        boundaryUvs.push(native[0] / 473, 1 - native[1] / 743);
        boundaryBlends.push(1 - THREE.MathUtils.smoothstep(distance, 0, 14));
    };
    const interpolate = (a, b, c, i, j, n) => [
        a[0] + (b[0] - a[0]) * i / n + (c[0] - a[0]) * j / n,
        a[1] + (b[1] - a[1]) * i / n + (c[1] - a[1]) * j / n,
    ];
    const triangle = (a, b, c, front) => {
        const cross = (b[0] - a[0]) * (-c[1] + a[1]) - (-b[1] + a[1]) * (c[0] - a[0]);
        if ((cross > 0) !== front)
            [b, c] = [c, b];
        if ([a, b, c].every(([x, y]) => edgeDistance(x, y, def.polygon) < 1e-6)) {
            const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
            for (const [p, q] of [[a, b], [b, c], [c, a]]) {
                sample(p[0], p[1], front);
                sample(q[0], q[1], front);
                sample(m[0], m[1], front);
            }
            return;
        }
        sample(a[0], a[1], front);
        sample(b[0], b[1], front);
        sample(c[0], c[1], front);
    };
    const n = def.subdivisions ?? 10;
    for (const face of faces) {
        const [a, b, c] = face.map(index => construction[index]);
        for (const front of [true, false])
            for (let i = 0; i < n; i++)
                for (let j = 0; j < n - i; j++) {
                    const p = interpolate(a, b, c, i, j, n), q = interpolate(a, b, c, i + 1, j, n), r = interpolate(a, b, c, i, j + 1, n);
                    triangle(p, q, r, front);
                    if (i + j < n - 1)
                        triangle(q, interpolate(a, b, c, i + 1, j + 1, n), r, front);
                }
    }
    const area = construction.reduce((sum, a, i) => { const b = construction[(i + 1) % construction.length]; return sum + a[0] * (-b[1]) - b[0] * (-a[1]); }, 0);
    for (let edge = 0; edge < construction.length; edge++) {
        const a = construction[edge], b = construction[(edge + 1) % construction.length];
        for (let i = 0; i < n; i++) {
            const p = [THREE.MathUtils.lerp(a[0], b[0], i / n), THREE.MathUtils.lerp(a[1], b[1], i / n)];
            const q = [THREE.MathUtils.lerp(a[0], b[0], (i + 1) / n), THREE.MathUtils.lerp(a[1], b[1], (i + 1) / n)];
            if (area < 0) {
                sample(p[0], p[1], true, true);
                sample(q[0], q[1], true, true);
                sample(p[0], p[1], false, true);
                sample(q[0], q[1], true, true);
                sample(q[0], q[1], false, true);
                sample(p[0], p[1], false, true);
            }
            else {
                sample(p[0], p[1], true, true);
                sample(p[0], p[1], false, true);
                sample(q[0], q[1], true, true);
                sample(q[0], q[1], true, true);
                sample(p[0], p[1], false, true);
                sample(q[0], q[1], false, true);
            }
        }
    }
    const raw = new THREE.BufferGeometry();
    raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    raw.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    raw.setAttribute('sourcePhotoFront', new THREE.Float32BufferAttribute(sourceFront, 1));
    raw.setAttribute('inferredSurface', new THREE.Float32BufferAttribute(inferred, 1));
    raw.setAttribute('inferredNail', new THREE.Float32BufferAttribute(nails, 1));
    raw.setAttribute('inferredGoldUv', new THREE.Float32BufferAttribute(goldUvs, 2));
    raw.setAttribute('inferredNailUv', new THREE.Float32BufferAttribute(nailUvs, 2));
    raw.setAttribute('inferredBoundaryUv', new THREE.Float32BufferAttribute(boundaryUvs, 2));
    raw.setAttribute('inferredBoundaryBlend', new THREE.Float32BufferAttribute(boundaryBlends, 1));
    const geometry = mergeVertices(raw, 1e-6);
    raw.dispose();
    smoothPhysicalNormals(geometry);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}
function positionEdgeCounts(geometry) {
    const position = geometry.getAttribute('position'), indices = geometry.index, edges = new Map();
    const key = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map(value => value.toFixed(6)).join(',');
    for (let t = 0; t < indices.count; t += 3)
        for (let edge = 0; edge < 3; edge++) {
            const a = key(indices.getX(t + edge)), b = key(indices.getX(t + (edge + 1) % 3)), id = a < b ? a + '|' + b : b + '|' + a;
            edges.set(id, (edges.get(id) ?? 0) + 1);
        }
    return { boundaryEdges: [...edges.values()].filter(count => count === 1).length, nonManifoldEdges: [...edges.values()].filter(count => count !== 2).length };
}
export const PALM_FINGERS = [
    { name: 'upperFeatherFinger', rootNative: [160, 410], tipNative: [219, 394], rootDepth: .242 },
    { name: 'middleFeatherFinger', rootNative: [155, 447], tipNative: [243, 440], rootDepth: .246 },
    { name: 'lowerFeatherFinger', rootNative: [160, 480], tipNative: [231, 474], rootDepth: .250 },
];
export const PALM_FINGER_POSES = {
    source: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    relaxed: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
    spread: [[-25, -8, -8], [-32, -5, 0], [-38, -3, 9]],
    grasp: [[12, -65, -8], [18, -78, 0], [24, -82, 8]],
};
export const DIGIT_ARTICULATION = {
    upperDigit: { rootNative: [188, 401], tipNative: [179, 326], rootDepth: .242, middleFraction: .47, proximalDegrees: 175, distalDegrees: 10, adductionDegrees: -30 },
    sideDigit: { rootNative: [202, 442], tipNative: [246, 366], rootDepth: .246, middleFraction: .47, proximalDegrees: 175, distalDegrees: 20, adductionDegrees: -10 },
};
export const TAPERED_DEPTH_SPEC = {
    originalDepthWasGroundTruth: false,
    palmCoreFrontRadius: .022, palmCoreBackRadius: .017,
    fingerBodyFrontRadius: .019, fingerBodyBackRatio: .82,
    nailDepthToProjectedWidth: .95, nailFrontRadiusLimit: .020,
    longDigitBodyFrontRadius: .012, longDigitBodyBackRatio: .82,
    nativeOutlineAndUv: 'unchanged source projection', hiddenDepthAndNormals: 'rounded keratin roots and curved spines; authored inference',
};
function ellipticalSection(distance, radius) { const d = THREE.MathUtils.clamp(distance / radius, 0, 1); return Math.sqrt(Math.max(0, 2 * d - d * d)); }
function nativeRoundSection(nx, ny, root, tip, polygon) {
    const dx = tip[0] - root[0], dy = tip[1] - root[1], length = Math.hypot(dx, dy), ux = dx / length, uy = dy / length;
    const along = (nx - root[0]) * ux + (ny - root[1]) * uy, across = -(nx - root[0]) * uy + (ny - root[1]) * ux;
    const hits = [];
    for (let i = 0; i < polygon.length; i++) {
        const a = polygon[i], b = polygon[(i + 1) % polygon.length], ta = (a[0] - root[0]) * ux + (a[1] - root[1]) * uy, tb = (b[0] - root[0]) * ux + (b[1] - root[1]) * uy;
        if ((ta <= along && along < tb) || (tb <= along && along < ta)) {
            const f = (along - ta) / (tb - ta), x = a[0] + f * (b[0] - a[0]) - root[0], y = a[1] + f * (b[1] - a[1]) - root[1];
            hits.push(-x * uy + y * ux);
        }
    }
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) {
        const low = hits[i], high = hits[i + 1];
        if (across < low - 1e-5 || across > high + 1e-5)
            continue;
        const half = (high - low) / 2, unit = half > 1e-8 ? (across - (low + high) / 2) / half : 1;
        return { section: Math.sqrt(Math.max(0, 1 - unit * unit)), radius: Math.min(.020, half * .00138 * 1.044) };
    }
    return { section: 0, radius: 0 };
}
function palmDepth(x, y, distance, front) {
    const [nx, ny] = isolatedToOriginal(x, y), core = .242 + (ny - 410) * .000055;
    const b0 = THREE.MathUtils.smoothstep(ny, 424, 432), b1 = THREE.MathUtils.smoothstep(ny, 459, 470), bands = [1 - b0, b0 * (1 - b1), b1];
    const oldSection = ellipticalSection(distance, 19);
    let center = 0, frontDepth = 0, backDepth = 0, rim = 0;
    for (let i = 0; i < PALM_FINGERS.length; i++) {
        const def = PALM_FINGERS[i], dx = def.tipNative[0] - def.rootNative[0], dy = def.tipNative[1] - def.rootNative[1];
        const t = THREE.MathUtils.clamp(((nx - def.rootNative[0]) * dx + (ny - def.rootNative[1]) * dy) / (dx * dx + dy * dy), 0, 1), oldNail = THREE.MathUtils.smoothstep(t, .55, 1);
        const body = THREE.MathUtils.lerp(.019, .014, THREE.MathUtils.smoothstep(t, 0, .55)), oldDepth = body * (1 - .96 * oldNail) * oldSection;
        const rounded = nativeRoundSection(nx, ny, def.rootNative, def.tipNative, ORIGINAL_HAND_REGIONS.palm), blend = THREE.MathUtils.smoothstep(t, .52, .73);
        const tipTaper = 1 - .35 * THREE.MathUtils.smoothstep(t, .90, 1);
        const depth = THREE.MathUtils.lerp(oldDepth, rounded.radius * rounded.section * tipTaper, blend);
        const oldCenter = def.rootDepth + .006 * Math.sin(Math.PI * t) + .015 * THREE.MathUtils.smoothstep(t, .58, 1);
        const hookCenter = def.rootDepth + .006 * Math.sin(Math.PI * t) + .010 * THREE.MathUtils.smoothstep(t, .50, .74) - .014 * THREE.MathUtils.smoothstep(t, .74, 1);
        center += bands[i] * THREE.MathUtils.lerp(oldCenter, hookCenter, blend);
        frontDepth += bands[i] * depth;
        backDepth += bands[i] * depth * .82;
        rim += bands[i] * THREE.MathUtils.lerp(.00055, .00012, oldNail);
    }
    const fingers = THREE.MathUtils.smoothstep(nx, 164, 188);
    center = THREE.MathUtils.lerp(core, center, fingers);
    frontDepth = THREE.MathUtils.lerp(.022 * oldSection, frontDepth, fingers);
    backDepth = THREE.MathUtils.lerp(.017 * oldSection, backDepth, fingers);
    rim = THREE.MathUtils.lerp(.00055, rim, fingers);
    return center + (front ? rim + frontDepth : -rim - backDepth);
}
function longDigitDepth(part, x, y, distance, front) {
    const [nx, ny] = isolatedToOriginal(x, y), def = DIGIT_ARTICULATION[part], dx = def.tipNative[0] - def.rootNative[0], dy = def.tipNative[1] - def.rootNative[1];
    const t = THREE.MathUtils.clamp(((nx - def.rootNative[0]) * dx + (ny - def.rootNative[1]) * dy) / (dx * dx + dy * dy), 0, 1), nail = THREE.MathUtils.smoothstep(t, .55, 1);
    const root = part === 'upperDigit' ? .219 : .235, center = root + .009 * Math.sin(Math.PI * t) - .025 * t - .004 * t * t + (part === 'upperDigit' ? .024 : .012) * (1 - THREE.MathUtils.smoothstep(t, 0, .40));
    const rounded = nativeRoundSection(nx, ny, def.rootNative, def.tipNative, ORIGINAL_HAND_REGIONS[part]), blend = THREE.MathUtils.smoothstep(t, .52, .73);
    const tipTaper = 1 - .35 * THREE.MathUtils.smoothstep(t, .90, 1);
    const depth = THREE.MathUtils.lerp(.012 * (1 - .94 * nail) * ellipticalSection(distance, 11), rounded.radius * rounded.section * tipTaper, blend), rim = THREE.MathUtils.lerp(.0005, .00012, nail);
    return center + (front ? rim + depth : -rim - depth * .82);
}
export const AQ_COUPLED_REST = { upperDigit: { root: 30, middle: 100, adduction: -12 }, sideDigit: { root: 25, middle: 105, adduction: 8 } };
const AUTHORED_TALON_POSES = { "upperDigit": { "angles": [25, 15, 5, 0], "adduction": -85 }, "sideDigit": { "angles": [25, 15, 5, 0], "adduction": -45 } };
export function createReferenceHand(bounds, sourceTexture, options = {}) {
    if (options.mirror)
        return createFarControl(bounds, sourceTexture, options);
    const anchor = sourceHandAnchor(bounds), group = new THREE.Group();
    group.name = 'Source-native articulated proximal fingers and rigid curved distal nails';
    if (options.mirror)
        group.scale.y = -1;
    group.userData.interaction = 'wing';
    group.userData.referenceTracedHand = true;
    group.userData.curvedDigitRig = { bonesPerLongDigit: 3, softHinges: [0, .30], rigidDistalFrom: .56, restClosure: AQ_COUPLED_REST, sourceGrounding: "Existing sculpted nail blend starts.52; hook.74plus protected; soft tissue split is inferred", graspTargets: AUTHORED_TALON_POSES, graspDirection: "authored rigid-keratin sweep; not CCD fit", rootFollowsActualPalm: true, hiddenSideRootExtended: true };
    const material = new THREE.MeshStandardMaterial({ map: sourceTexture, color: '#ffffff', roughness: .83, metalness: .015, emissiveMap: sourceTexture, emissive: '#ffffff', emissiveIntensity: .08 });
    material.onBeforeCompile = shader => {
        const varyings = 'varying float vInferredSurface; varying float vInferredNail; varying vec2 vInferredGoldUv; varying vec2 vInferredNailUv; varying vec2 vInferredBoundaryUv; varying float vInferredBoundaryBlend;';
        shader.vertexShader = 'attribute float inferredSurface; attribute float inferredNail; attribute vec2 inferredGoldUv; attribute vec2 inferredNailUv; attribute vec2 inferredBoundaryUv; attribute float inferredBoundaryBlend; ' + varyings + '\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvInferredSurface=inferredSurface; vInferredNail=inferredNail; vInferredGoldUv=inferredGoldUv; vInferredNailUv=inferredNailUv; vInferredBoundaryUv=inferredBoundaryUv; vInferredBoundaryBlend=inferredBoundaryBlend;');
        shader.fragmentShader = varyings + '\n' + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 inferredRgb=vec3(1.0);
      #ifdef USE_MAP
        if(vInferredSurface>0.5){
          inferredRgb=mix(texture2D(map,vInferredGoldUv).rgb,texture2D(map,vInferredNailUv).rgb,clamp(vInferredNail,0.0,1.0));
          // Separate color samples blend across a short physical seam band;
          // UVs never interpolate from native front to the distant gold patch.
          if(vInferredBoundaryBlend>0.001)inferredRgb=mix(inferredRgb,texture2D(map,vInferredBoundaryUv).rgb,clamp(vInferredBoundaryBlend,0.0,1.0));
          diffuseColor.rgb*=inferredRgb;
        }else{
          #include <map_fragment>
        }
      #endif`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #ifdef USE_EMISSIVEMAP
        if(vInferredSurface>0.5){totalEmissiveRadiance*=inferredRgb;}
        else{
          #include <emissivemap_fragment>
        }
      #endif`);
    };
    material.customProgramCacheKey = () => 'speckyg-original-native-inferred-back-v2';
    const definitions = {
        palm: { polygon: HAND_PIXEL_REGIONS.palm, palmNails: true, subdivisions: 12, depth: palmDepth, base: (_x, y) => .231 + (y - 810) / 270 * .016, front: .022, back: .017, radius: 19,
            backUv: (x, y) => [170 + (x - 279) / (511 - 279) * 20, 409 + (y - 815) / (1080 - 815) * 66],
            ridge: (x, y) => .012 * Math.max(gaussian(x, y, 378, 851, 75, 26), gaussian(x, y, 399, 944, 90, 31), gaussian(x, y, 383, 1010, 85, 32)) },
        upperDigit: { polygon: HAND_PIXEL_REGIONS.upperDigit, subdivisions: 8, depth: (x, y, d, f) => longDigitDepth('upperDigit', x, y, d, f), base: (_x, y) => .172 + (y - 676) / 154 * .035, front: .035, back: .031, radius: 12, backUv: (x, y) => [183 + (x - 347) / (424 - 347) * 8, 349 + (y - 676) / (882 - 676) * 24] },
        sideDigit: { polygon: HAND_PIXEL_REGIONS.sideDigit, subdivisions: 8, depth: (x, y, d, f) => longDigitDepth('sideDigit', x, y, d, f), base: (_x, y) => .190 + (y - 774) / 108 * .030, front: .036, back: .030, radius: 10, backUv: (x, y) => [183 + (x - 398) / (538 - 398) * 8, 349 + (y - 772) / (944 - 772) * 24] },
    };
    const parts = {};
    const originalPoint = (pixel, depth) => {
        const [x, y] = originalToIsolated(pixel[0], pixel[1]);
        return new THREE.Vector3(depth, bounds.min.y + x / 984 * (bounds.max.y - bounds.min.y), bounds.min.z + (1573 - y) / 1561 * (bounds.max.z - bounds.min.z)).sub(anchor);
    };
    const articulation = structuredClone(DIGIT_ARTICULATION);
    const joints = [];
    let palmSkin, palmScaffold;
    const scaffoldPivot = originalPoint([175, 447], .244), palmLong = new THREE.Vector3(0, .04494277777627652, .9989895628712806), palmAcross = new THREE.Vector3(0, .9989895628712806, -.04494277777627652);
    const palmJoints = [];
    const makePart = (name) => {
        const isoPivot = (x, y, d) => new THREE.Vector3(d, bounds.min.y + x / 984 * (bounds.max.y - bounds.min.y), bounds.min.z + (1573 - y) / 1561 * (bounds.max.z - bounds.min.z));
        const origin = name === 'palm' ? anchor : name === 'upperDigit' ? isoPivot(410, 900, .230) : isoPivot(430, 970, .250);
        const offset = origin.clone().sub(anchor);
        const geometry = silhouetteVolume(definitions[name], bounds, origin);
        let object;
        if (name === 'palm') {
            const core = new THREE.Bone();
            core.name = 'Stable feathered wrist core';
            palmScaffold = new THREE.Bone();
            palmScaffold.name = 'AQ common curved metacarpal scaffold';
            palmScaffold.position.copy(scaffoldPivot);
            core.add(palmScaffold);
            const roots = PALM_FINGERS.map(def => originalPoint(def.rootNative, def.rootDepth));
            const fingerBones = PALM_FINGERS.map((def, i) => {
                const bone = new THREE.Bone();
                bone.name = def.name;
                bone.position.copy(roots[i]).sub(scaffoldPivot);
                palmScaffold.add(bone);
                const direction = originalPoint(def.tipNative, def.rootDepth).sub(roots[i]).setX(0).normalize();
                palmJoints.push({ bone, direction, bendAxis: direction.clone().cross(new THREE.Vector3(1, 0, 0)).normalize() });
                return bone;
            });
            const indices = [], weights = [], position = geometry.getAttribute('position');
            let radius = 0;
            for (let i = 0; i < position.count; i++) {
                const point = new THREE.Vector3().fromBufferAttribute(position, i);
                const isoX = (point.y + anchor.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984;
                const isoY = 1573 - (point.z + anchor.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561;
                const [x, y] = isolatedToOriginal(isoX, isoY);
                const boundary0 = THREE.MathUtils.smoothstep(y, 424, 432), boundary1 = THREE.MathUtils.smoothstep(y, 459, 470);
                const bands = [1 - boundary0, boundary0 * (1 - boundary1), boundary1];
                const attachment = THREE.MathUtils.smoothstep(x, 158, 198);
                const lobeWeights = PALM_FINGERS.map((def, j) => {
                    const centerY = def.rootNative[1] + (x - def.rootNative[0]) * (def.tipNative[1] - def.rootNative[1]) / (def.tipNative[0] - def.rootNative[0]);
                    return bands[j] * attachment * (1 - THREE.MathUtils.smoothstep(Math.abs(y - centerY), 20, 34));
                });
                const rigid = PALM_FINGERS.findIndex((def, j) => Math.hypot(x - def.tipNative[0], y - def.tipNative[1]) < [22, 25, 23][j] && x > [195, 211, 207][j] && (j === 0 ? y < 424 : j === 1 ? y < 465 : y > 466));
                if (rigid >= 0) {
                    lobeWeights.fill(0);
                    lobeWeights[rigid] = 1;
                }
                const sum = lobeWeights.reduce((a, b) => a + b, 0), remainder = Math.max(0, 1 - sum), common = THREE.MathUtils.smoothstep(488 - y, 4, 45), pairs = [[0, remainder * (1 - common)], [1, remainder * common], ...lobeWeights.map((w, i) => [i + 2, w])].filter(v => v[1] > 0);
                if (pairs.length > 4)
                    throw Error('AQ palm exceeds four influences');
                while (pairs.length < 4)
                    pairs.push([0, 0]);
                indices.push(...pairs.map(v => v[0]));
                weights.push(...pairs.map(v => v[1]));
                radius = Math.max(radius, point.length(), ...roots.map(root => root.length() + point.distanceTo(root)));
            }
            geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
            geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
            palmSkin = new THREE.SkinnedMesh(geometry, material);
            palmSkin.add(core);
            palmSkin.bind(new THREE.Skeleton([core, palmScaffold, ...fingerBones]));
            palmSkin.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius + 1e-6);
            palmSkin.frustumCulled = false;
            object = palmSkin;
        }
        else {
            const def = articulation[name], root = originalPoint(def.rootNative, def.rootDepth).sub(offset);
            const tip = originalPoint(def.tipNative, def.rootDepth).sub(offset);
            const direction = tip.clone().sub(root).setX(0), length = direction.length();
            direction.normalize();
            const axis = direction.clone().cross(new THREE.Vector3(1, 0, 0)).normalize();
            const fractions = [0, .30, .56];
            const chain = fractions.map((fraction, i) => { const bone = new THREE.Bone(); bone.name = name + (i === 0 ? ' inferred soft MCP' : i === 1 ? ' inferred soft PIP' : ' rigid distal native nail'); bone.position.copy(i === 0 ? root : direction.clone().multiplyScalar(length * (fraction - fractions[i - 1]))); return bone; });
            for (let i = 1; i < chain.length; i++)
                chain[i - 1].add(chain[i]);
            const positions = geometry.getAttribute('position'), indices = [], weights = [];
            let conservativeRadius = 0;
            for (let i = 0; i < positions.count; i++) {
                const p = new THREE.Vector3().fromBufferAttribute(positions, i), t = THREE.MathUtils.clamp(p.clone().sub(root).dot(direction) / length, 0, 1);
                if (t >= .56) {
                    indices.push(2, 0, 0, 0);
                    weights.push(1, 0, 0, 0);
                }
                else if (t >= .50) {
                    const w = THREE.MathUtils.smoothstep(t, .50, .56);
                    indices.push(1, 2, 0, 0);
                    weights.push(1 - w, w, 0, 0);
                }
                else {
                    const w = THREE.MathUtils.smoothstep(t, .08, .50);
                    indices.push(0, 1, 0, 0);
                    weights.push(1 - w, w, 0, 0);
                }
                for (const fraction of fractions) {
                    const pivot = root.clone().addScaledVector(direction, length * fraction);
                    conservativeRadius = Math.max(conservativeRadius, root.length() + length * fraction + p.distanceTo(pivot));
                }
            }
            geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
            geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
            const skinned = new THREE.SkinnedMesh(geometry, material);
            skinned.position.copy(offset);
            skinned.add(chain[0]);
            skinned.bind(new THREE.Skeleton(chain));
            skinned.boundingSphere = new THREE.Sphere(new THREE.Vector3(), conservativeRadius + 1e-6);
            skinned.frustumCulled = false;
            const palmPositions = palmSkin.geometry.getAttribute('position'), rootInPalm = originalPoint(def.rootNative, def.rootDepth);
            let attachmentIndex = 0, nearest = Infinity;
            for (let i = 0; i < palmPositions.count; i++) {
                const dy = palmPositions.getY(i) - rootInPalm.y, dz = palmPositions.getZ(i) - rootInPalm.z, d = dy * dy + dz * dz;
                if (d < nearest) {
                    nearest = d;
                    attachmentIndex = i;
                }
            }
            const palmAttachWeights = palmSkin.geometry.getAttribute('skinWeight'), palmAttachIndices = palmSkin.geometry.getAttribute('skinIndex'), attachmentWeights = [palmAttachWeights.getX(attachmentIndex), palmAttachWeights.getY(attachmentIndex), palmAttachWeights.getZ(attachmentIndex), palmAttachWeights.getW(attachmentIndex)], attachmentIndices = [palmAttachIndices.getX(attachmentIndex), palmAttachIndices.getY(attachmentIndex), palmAttachIndices.getZ(attachmentIndex), palmAttachIndices.getW(attachmentIndex)];
            object = skinned;
            joints.push({ mesh: skinned, chain, axis, definition: def, offset, attachmentIndex, attachmentWeights, attachmentIndices });
        }
        object.name = `Source-shaped ${name}`;
        object.castShadow = true;
        object.receiveShadow = true;
        object.userData.interaction = 'wing';
        object.userData.referenceTracedHand = true;
        group.add(object);
        parts[name] = { vertices: geometry.getAttribute('position').count, triangles: geometry.index.count / 3, ...positionEdgeCounts(geometry), size: geometry.boundingBox.getSize(new THREE.Vector3()).toArray() };
        return object;
    };
    makePart('palm');
    makePart('upperDigit');
    makePart('sideDigit');
    const diagnostics = { parts, depthModel: TAPERED_DEPTH_SPEC, curl: 0, palmPose: 'source', palmAmount: 0, articulation };
    const bendQuaternion = new THREE.Quaternion(), sourceDepthAxis = new THREE.Vector3(1, 0, 0);
    function applyAttachedDigits() {
        group.updateMatrixWorld(true);
        palmSkin.skeleton.update();
        const rootRotation = new THREE.Quaternion(), q = new THREE.Quaternion(), attachedPoint = new THREE.Vector3();
        for (const { mesh, chain, axis, definition, offset, attachmentIndex, attachmentWeights, attachmentIndices } of joints) {
            attachedPoint.copy(originalPoint(definition.rootNative, definition.rootDepth));
            palmSkin.applyBoneTransform(attachmentIndex, attachedPoint);
            chain[0].position.copy(attachedPoint).sub(offset);
            rootRotation.set(0, 0, 0, 0);
            const total = attachmentWeights.reduce((a, b) => a + b, 0);
            attachmentWeights.forEach((weight, i) => { const id = attachmentIndices[i], skin = palmSkin.bindMatrixInverse.clone().multiply(palmSkin.skeleton.bones[id].matrixWorld).multiply(palmSkin.skeleton.boneInverses[id]).multiply(palmSkin.bindMatrix); q.setFromRotationMatrix(skin).normalize(); if (q.w < 0)
                q.set(-q.x, -q.y, -q.z, -q.w); rootRotation.x += q.x * weight / total; rootRotation.y += q.y * weight / total; rootRotation.z += q.z * weight / total; rootRotation.w += q.w * weight / total; });
            rootRotation.normalize();
            const fit = mesh.name.includes('upperDigit') ? AUTHORED_TALON_POSES.upperDigit : AUTHORED_TALON_POSES.sideDigit, g = diagnostics.palmPose === 'grasp' ? THREE.MathUtils.clamp(diagnostics.palmAmount / .3, 0, 1) : 0, a = diagnostics.curl;
            const progress = diagnostics.palmPose === 'relaxed' ? 0 : diagnostics.palmPose === 'grasp' ? THREE.MathUtils.clamp(diagnostics.palmAmount / .3, 0, 1) : diagnostics.palmAmount, rest = mesh.name.includes('upperDigit') ? AQ_COUPLED_REST.upperDigit : AQ_COUPLED_REST.sideDigit;
            const legacyRoot = a * THREE.MathUtils.lerp(20, fit.angles[0], g), legacyMiddle = a * THREE.MathUtils.lerp(20, fit.angles[1] + fit.angles[2], g), legacyAdduction = a * THREE.MathUtils.lerp(definition.adductionDegrees * .5, fit.adduction, g), turns = [THREE.MathUtils.lerp(rest.root, legacyRoot, progress), THREE.MathUtils.lerp(rest.middle, legacyMiddle, progress), 0], adduction = THREE.MathUtils.lerp(rest.adduction, legacyAdduction, progress);
            chain.forEach((bone, i) => { bone.quaternion.setFromAxisAngle(axis, THREE.MathUtils.degToRad(turns[i])); if (i === 0)
                bone.quaternion.premultiply(bendQuaternion.setFromAxisAngle(sourceDepthAxis, THREE.MathUtils.degToRad(adduction))).premultiply(rootRotation); });
            mesh.boundingSphere.radius = Math.max(mesh.boundingSphere.radius, .65);
        }
        group.updateMatrixWorld(true);
        for (const { mesh } of joints)
            mesh.skeleton.update();
    }
    function setCurl(amount) { const a = THREE.MathUtils.clamp(amount, 0, 1); if (a === diagnostics.curl)
        return; diagnostics.curl = a; applyAttachedDigits(); }
    function setFingerPose(kind, amount = 1) {
        const a = THREE.MathUtils.clamp(amount, 0, 1);
        if (kind === diagnostics.palmPose && a === diagnostics.palmAmount)
            return;
        diagnostics.palmPose = kind;
        diagnostics.palmAmount = a;
        const target = PALM_FINGER_POSES[kind], rest = PALM_FINGER_POSES.relaxed, u = kind === 'relaxed' ? 0 : kind === 'grasp' ? THREE.MathUtils.clamp(a / .3, 0, 1) : a, goldProgress = THREE.MathUtils.smoothstep(u / .8, 0, 1), legacyRest = [[28, -9, -10], [35, -7, 2], [42, -4, 11]];
        const gathered = new THREE.Quaternion().setFromAxisAngle(palmAcross, THREE.MathUtils.degToRad(20)).multiply(new THREE.Quaternion().setFromAxisAngle(palmLong, THREE.MathUtils.degToRad(-25)));
        palmScaffold.quaternion.copy(gathered).slerp(new THREE.Quaternion(), goldProgress);
        const sweep = new THREE.Quaternion(), bend = new THREE.Quaternion(), roll = new THREE.Quaternion(), restRotation = new THREE.Quaternion(), targetRotation = new THREE.Quaternion();
        palmJoints.forEach(({ bone, direction, bendAxis }, i) => {
            const rotation = (values, out) => {
                const [s, b, r] = values;
                return out.copy(sweep.setFromAxisAngle(sourceDepthAxis, THREE.MathUtils.degToRad(s))).multiply(bend.setFromAxisAngle(bendAxis, THREE.MathUtils.degToRad(b))).multiply(roll.setFromAxisAngle(direction, THREE.MathUtils.degToRad(r)));
            };
            rotation(rest[i], restRotation);
            rotation(target[i], targetRotation);
            if (kind === 'grasp') {
                const old = new THREE.Quaternion();
                rotation(legacyRest[i], old);
                targetRotation.copy(old.slerp(targetRotation, .3));
            }
            bone.quaternion.copy(restRotation).slerp(targetRotation, goldProgress);
        });
        group.updateMatrixWorld(true);
        palmSkin.skeleton.update();
        applyAttachedDigits();
    }
    function setRelaxedFingers(amount) { setFingerPose('source', 1 - THREE.MathUtils.clamp(amount, 0, 1)); }
    setCurl(0);
    setFingerPose('source', 1);
    const palmSourcePosition = palmSkin.geometry.getAttribute('position'), palmSourceIndex = palmSkin.geometry.index, palmPhotoFront = palmSkin.geometry.getAttribute('sourcePhotoFront'), palmNative = Array.from({ length: palmSourcePosition.count }, (_, i) => { const p = new THREE.Vector3().fromBufferAttribute(palmSourcePosition, i).add(anchor); return isolatedToOriginal((p.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984, 1573 - (p.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561); });
    const palmOwners = new Map();
    function getCoupledPalmSample(native, front = false) {
        const key = native.join(',') + ',' + front;
        let owner = palmOwners.get(key);
        if (!owner) {
            let selected, depth = front ? -Infinity : Infinity;
            for (let n = 0; n < palmSourceIndex.count; n += 3) {
                const ids = [palmSourceIndex.getX(n), palmSourceIndex.getX(n + 1), palmSourceIndex.getX(n + 2)];
                if (ids.some(i => (palmPhotoFront.getX(i) > .5) !== front))
                    continue;
                const [a, b, c] = ids.map(i => palmNative[i]), den = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
                if (Math.abs(den) < 1e-8)
                    continue;
                const u = ((native[0] - a[0]) * (c[1] - a[1]) - (native[1] - a[1]) * (c[0] - a[0])) / den, v = ((b[0] - a[0]) * (native[1] - a[1]) - (b[1] - a[1]) * (native[0] - a[0])) / den, w = 1 - u - v;
                if (Math.min(w, u, v) < -1e-6)
                    continue;
                const weights = [w, u, v], x = ids.reduce((sum, i, j) => sum + palmSourcePosition.getX(i) * weights[j], 0);
                if ((front ? x > depth : x < depth)) {
                    depth = x;
                    selected = { ids, weights, triangle: n / 3, front, native: [...native] };
                }
            }
            if (!selected)
                throw Error('AQ palm native owner not found ' + key);
            owner = selected;
            palmOwners.set(key, owner);
        }
        palmSkin.updateWorldMatrix(true, false);
        const vertices = owner.ids.map(i => palmSkin.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(palmSkin.matrixWorld)), point = vertices.reduce((p, v, i) => p.addScaledVector(v, owner.weights[i]), new THREE.Vector3()), normal = new THREE.Triangle(vertices[0], vertices[1], vertices[2]).getNormal(new THREE.Vector3());
        return { point, normal, sourceOwner: owner };
    }
    function getCoupledPalmFrame() { palmScaffold.updateWorldMatrix(true, false); const q = palmScaffold.getWorldQuaternion(new THREE.Quaternion()); return { origin: palmScaffold.getWorldPosition(new THREE.Vector3()), normal: new THREE.Vector3(1, 0, 0).applyQuaternion(q), longitudinal: palmLong.clone().applyQuaternion(q), across: palmAcross.clone().applyQuaternion(q) }; }
    group.userData.coupledScaffold = { nearOnly: true, pivotNative: [175, 447], goldRayRoots: PALM_FINGERS.map(f => f.rootNative), darkRayRoots: Object.values(DIGIT_ARTICULATION).map(d => d.rootNative), sourcePointControl: 'native geometry/UV unchanged; floating-point skin differences measured', restGold: PALM_FINGER_POSES.relaxed, restDark: AQ_COUPLED_REST, hiddenAnatomy: 'authored common curved metacarpal and two soft proximal rays, rigid native distal hooks' };
    const point = new THREE.Vector3();
    function getWorldBounds(target = new THREE.Box3()) {
        target.makeEmpty();
        group.updateWorldMatrix(true, true);
        group.traverse(object => {
            if (!(object instanceof THREE.Mesh))
                return;
            for (let i = 0; i < object.geometry.getAttribute('position').count; i++) {
                object.getVertexPosition(i, point);
                target.expandByPoint(point.applyMatrix4(object.matrixWorld));
            }
        });
        return target;
    }
    return { group, sourceAnchor: anchor, setCurl, setRelaxedFingers, setFingerPose, getWorldBounds, getCoupledPalmFrame, getCoupledPalmSample, diagnostics };
}
export function auNativePalmCenter(nx, ny) { const [x, y] = originalToIsolated(nx, ny), d = edgeDistance(x, y, HAND_PIXEL_REGIONS.palm); return (palmDepth(x, y, d, true) + palmDepth(x, y, d, false)) / 2; }
