import * as THREE from 'three';
import { HAND_PIXEL_REGIONS } from "../hand/legacyHand.js";
const leftAppendage = [[-100, 678], [420, 678], [435, 720], [441, 815], [445, 918], [450, 1040], [455, 1132], [375, 1185], [326, 1255], [309, 1300], [201, 1310], [-100, 1235]];
const rightAppendage = [[831, 690], [1100, 690], [1100, 1285], [895, 1285], [841, 1205], [827, 1125], [833, 990], [830, 849]];
const nativeFarWingClosure = [[873.7071056778964, 1004.304575236442], [870.0724527766234, 1041.201349899596], [857.8218448269329, 1075.579334490995], [843.3099536122999, 1112.0469311427958], [828.969733602208, 1144.1636324692522], [810.4502894713133, 1171.7577672658235], [801.4051564115426, 1180.1162155074292], [790.2704112913707, 1186.2133804840919], [787.4941144128039, 1201.3556785205253], [778.1056389439509, 1218.4159174128192], [770.8926111377694, 1235.5619919073836], [762.1049848848108, 1237.394097160973], [762.9633409075174, 1215.6396205342526], [753.7465366432052, 1228.3489641012022], [735.3129281145813, 1253.767651235101], [714.7897075255559, 1276.925055104058], [694.4381581410719, 1295.7315636476706], [681.1279653582277, 1301.7428930220626], [683.9900978390649, 1284.4251473229567], [700.2482587050167, 1258.9206245867872], [716.6780907755101, 1229.0652065252734], [728.9286987252004, 1194.687221933874], [736.3992333381938, 1171.0148044512935], [765.3667377710954, 1154.7270859794357], [796.8530322757514, 1129.8234124591604], [817.8912664784007, 1093.613322614172], [839.3586786924031, 1046.525994455823], [851.9526290511761, 1003.4462192137355]];
function expanded(polygon, amount) {
    const winding = polygon.reduce((area, p, i) => { const q = polygon[(i + 1) % polygon.length]; return area + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
    return polygon.map((p, i) => {
        const before = polygon[(i + polygon.length - 1) % polygon.length], after = polygon[(i + 1) % polygon.length], d1 = new THREE.Vector2(p[0] - before[0], p[1] - before[1]).normalize(), d2 = new THREE.Vector2(after[0] - p[0], after[1] - p[1]).normalize();
        const n1 = new THREE.Vector2(d1.y, -d1.x).multiplyScalar(winding), n2 = new THREE.Vector2(d2.y, -d2.x).multiplyScalar(winding), n = n1.clone().add(n2).normalize(), miter = amount / Math.max(.5, n.dot(n1));
        return [p[0] + n.x * miter, p[1] + n.y * miter];
    });
}
function convexHull(points) {
    const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lower = [], upper = [];
    for (const p of sorted) {
        while (lower.length >= 2 && cross(lower.at(-2), lower.at(-1), p) <= 0)
            lower.pop();
        lower.push(p);
    }
    for (const p of sorted.reverse()) {
        while (upper.length >= 2 && cross(upper.at(-2), upper.at(-1), p) <= 0)
            upper.pop();
        upper.push(p);
    }
    return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
const polygons = [expanded(convexHull([...Object.values(HAND_PIXEL_REGIONS).flat(), ...[[363, 676], [538, 772], [538, 845], [511, 951], [486, 1008], [378, 1080], [279, 937], [302, 852], [347, 708]]]), 6), leftAppendage, rightAppendage, expanded(nativeFarWingClosure, 5)];
const cutters = polygons.flatMap(polygon => {
    const points = polygon.map(([x, y]) => new THREE.Vector2(x / 984, (1573 - y) / 1561));
    return THREE.ShapeUtils.triangulateShape(points, []).map(ids => {
        const triangle = ids.map(i => points[i]);
        if (new THREE.Vector2().subVectors(triangle[1], triangle[0]).cross(new THREE.Vector2().subVectors(triangle[2], triangle[0])) < 0)
            [triangle[1], triangle[2]] = [triangle[2], triangle[1]];
        return { points: triangle, minU: Math.min(...triangle.map(p => p.x)), maxU: Math.max(...triangle.map(p => p.x)), minH: Math.min(...triangle.map(p => p.y)), maxH: Math.max(...triangle.map(p => p.y)) };
    });
});
function polygonDistance(x, y, polygon) {
    let inside = false, distance = Infinity;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i], b = polygon[j], dx = b[0] - a[0], dy = b[1] - a[1];
        if ((a[1] > y) !== (b[1] > y) && x < dx * (y - a[1]) / dy + a[0])
            inside = !inside;
        const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1);
        distance = Math.min(distance, Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy));
    }
    return inside ? -distance : distance;
}
export function sourceRemovalDistance(u, h) {
    const x = u * 984, y = 1573 - h * 1561;
    let distance = Infinity;
    for (const polygon of polygons)
        distance = Math.min(distance, polygonDistance(x, y, polygon));
    return distance;
}
function depthField(root, bounds) {
    const cols = 192, rows = 256, front = new Float32Array(cols * rows).fill(-Infinity), back = new Float32Array(cols * rows).fill(Infinity);
    const width = bounds.max.y - bounds.min.y, height = bounds.max.z - bounds.min.z;
    root.traverse(object => {
        if (!(object instanceof THREE.Mesh) || object.userData.authoredFootRepair)
            return;
        const rest = object.geometry.getAttribute('sourceRestPosition'), index = object.geometry.index;
        if (!rest || !index)
            return;
        for (let triangle = 0; triangle < index.count; triangle += 3) {
            const p = [0, 1, 2].map(k => { const id = index.getX(triangle + k); return [(rest.getY(id) - bounds.min.y) / width * (cols - 1), (rest.getZ(id) - bounds.min.z) / height * (rows - 1), rest.getX(id)]; });
            const [a, b, c] = p, den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
            if (Math.abs(den) < 1e-8)
                continue;
            const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(cols - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
            const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(rows - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
            for (let y = y0; y <= y1; y++)
                for (let x = x0; x <= x1; x++) {
                    const wa = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / den, wb = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / den, wc = 1 - wa - wb;
                    if (wa < -.002 || wb < -.002 || wc < -.002)
                        continue;
                    const depth = wa * a[2] + wb * b[2] + wc * c[2], i = y * cols + x;
                    front[i] = Math.max(front[i], depth);
                    back[i] = Math.min(back[i], depth);
                }
        }
    });
    return (u, h) => {
        const x = Math.round(THREE.MathUtils.clamp(u, 0, 1) * (cols - 1)), y = Math.round(THREE.MathUtils.clamp(h, 0, 1) * (rows - 1));
        let f = -Infinity, b = Infinity;
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
                const xx = x + dx, yy = y + dy;
                if (xx < 0 || xx >= cols || yy < 0 || yy >= rows)
                    continue;
                const i = yy * cols + xx;
                f = Math.max(f, front[i]);
                b = Math.min(b, back[i]);
            }
        return { front: f, back: b };
    };
}
export function prepareReferenceBody(root, bounds, texture) {
    const width = bounds.max.y - bounds.min.y, height = bounds.max.z - bounds.min.z, sampleDepth = depthField(root, bounds);
    const diagnostics = { removedTriangles: 0, keptTriangles: 0, refinedTriangles: 0, highHeadTrianglesKept: 0, highHeadTrianglesBefore: 0 };
    const originals = [];
    root.traverse(object => { if (object instanceof THREE.Mesh && !object.userData.authoredFootRepair && object.geometry.getAttribute('sourceRestPosition'))
        originals.push(object); });
    for (const object of originals) {
        const geometry = object.geometry, index = geometry.index, rest = geometry.getAttribute('sourceRestPosition');
        if (!index)
            continue;
        const attributes = Object.entries(geometry.attributes), offsets = [];
        let stride = 0, restOffset = 0;
        for (const [name, attribute] of attributes) {
            offsets.push(stride);
            if (name === 'sourceRestPosition')
                restOffset = stride;
            stride += attribute.itemSize;
        }
        const sourceVertices = new Map(), out = [], values = attributes.map(() => []), vertexMap = new Map();
        const make = (data) => { const u = (data[restOffset + 1] - bounds.min.y) / width, h = (data[restOffset + 2] - bounds.min.z) / height; return { data, u, h, distance: sourceRemovalDistance(u, h) }; };
        const at = (id) => { let vertex = sourceVertices.get(id); if (!vertex) {
            const data = new Float64Array(stride);
            attributes.forEach(([, attribute], n) => { for (let k = 0; k < attribute.itemSize; k++)
                data[offsets[n] + k] = attribute.array[id * attribute.itemSize + k]; });
            vertex = make(data);
            sourceVertices.set(id, vertex);
        } return vertex; };
        const lerp = (a, b, t) => { const data = new Float64Array(stride); for (let k = 0; k < stride; k++)
            data[k] = THREE.MathUtils.lerp(a.data[k], b.data[k], t); return make(data); };
        const put = (v) => { const key = Array.from(v.data, value => value.toFixed(7)).join(','); let id = vertexMap.get(key); if (id === undefined) {
            id = vertexMap.size;
            vertexMap.set(key, id);
            attributes.forEach(([, attribute], n) => { for (let k = 0; k < attribute.itemSize; k++)
                values[n].push(v.data[offsets[n] + k]); });
        } return id; };
        const emit = (a, b, c) => { out.push(put(a), put(b), put(c)); diagnostics.keptTriangles++; };
        function halfPlane(subject, a, b, inside) {
            const signed = (v) => (b.x - a.x) * (v.h - a.y) - (b.y - a.y) * (v.u - a.x);
            const result = [];
            for (let i = 0; i < subject.length; i++) {
                const from = subject[i], to = subject[(i + 1) % subject.length], df = signed(from), dt = signed(to), keep = inside ? df >= -1e-12 : df <= 1e-12, next = inside ? dt >= -1e-12 : dt <= 1e-12;
                if (keep)
                    result.push(from);
                if (keep !== next)
                    result.push(lerp(from, to, df / (df - dt)));
            }
            return result;
        }
        function clip(a, b, c) {
            let pieces = [[a, b, c]];
            const minU = Math.min(a.u, b.u, c.u), maxU = Math.max(a.u, b.u, c.u), minH = Math.min(a.h, b.h, c.h), maxH = Math.max(a.h, b.h, c.h);
            for (const cutter of cutters) {
                if (cutter.maxU < minU || cutter.minU > maxU || cutter.maxH < minH || cutter.minH > maxH)
                    continue;
                const next = [];
                for (const subject of pieces) {
                    const edges = cutter.points.map((p, i) => [p, cutter.points[(i + 1) % 3]]);
                    if (edges.some(([p, q]) => subject.every(v => (q.x - p.x) * (v.h - p.y) - (q.y - p.y) * (v.u - p.x) < -1e-12))) {
                        next.push(subject);
                        continue;
                    }
                    let remaining = subject;
                    for (const [p, q] of edges) {
                        if (remaining.length < 3)
                            break;
                        const outside = halfPlane(remaining, p, q, false);
                        if (outside.length >= 3)
                            next.push(outside);
                        remaining = halfPlane(remaining, p, q, true);
                    }
                }
                pieces = next;
                if (!pieces.length)
                    break;
            }
            if (!pieces.length)
                diagnostics.removedTriangles++;
            for (const polygon of pieces)
                for (let i = 1; i + 1 < polygon.length; i++) {
                    const p = polygon[0], q = polygon[i], r = polygon[i + 1];
                    const area = Math.abs((q.u - p.u) * (r.h - p.h) - (q.h - p.h) * (r.u - p.u));
                    if (area > 1e-14)
                        emit(p, q, r);
                }
            if (pieces.length > 1)
                diagnostics.refinedTriangles += pieces.length - 1;
        }
        for (let i = 0; i < index.count; i += 3) {
            const a = at(index.getX(i)), b = at(index.getX(i + 1)), c = at(index.getX(i + 2));
            if (Math.min(a.h, b.h, c.h) > .62) {
                diagnostics.highHeadTrianglesBefore++;
                emit(a, b, c);
                diagnostics.highHeadTrianglesKept++;
            }
            else
                clip(a, b, c);
        }
        const replacement = new THREE.BufferGeometry();
        attributes.forEach(([name, attribute], n) => replacement.setAttribute(name, new THREE.Float32BufferAttribute(values[n], attribute.itemSize, attribute.normalized)));
        replacement.setIndex(out);
        replacement.computeBoundingBox();
        replacement.computeBoundingSphere();
        object.geometry = replacement;
        geometry.dispose();
    }
    const positions = [], uvs = [], indices = [], rings = 54, radial = 64;
    const profile = [[.255, .62, .64, .025], [.28, .47, .84, .09], [.34, .415, .875, .13], [.46, .415, .88, .15], [.535, .445, .855, .12], [.58, .54, .77, .05], [.595, .66, .67, .01]];
    const material = new THREE.MeshStandardMaterial({ map: texture, color: '#ffffff', roughness: .94, metalness: 0, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: .035 });
    material.name = 'Source fabric lining under occluded hand';
    const image = texture.image;
    for (let ring = 0; ring <= rings; ring++) {
        const t = ring / rings, h = THREE.MathUtils.lerp(profile[0][0], profile.at(-1)[0], t);
        let j = 0;
        while (j + 1 < profile.length - 1 && h > profile[j + 1][0])
            j++;
        const a = profile[j], b = profile[j + 1], f = (h - a[0]) / (b[0] - a[0]), left = THREE.MathUtils.lerp(a[1], b[1], f), right = THREE.MathUtils.lerp(a[2], b[2], f), estimate = THREE.MathUtils.lerp(a[3], b[3], f);
        for (let side = 0; side <= radial; side++) {
            const angle = side / radial * Math.PI * 2, u = (left + right) / 2 + Math.sin(angle) * (right - left) / 2, depth = sampleDepth(u, h), masked = sourceRemovalDistance(u, h) < 1;
            let front = estimate, back = -estimate * .75;
            if (!masked && Number.isFinite(depth.front))
                front = Math.min(front, depth.front - .006);
            if (Number.isFinite(depth.back))
                back = Math.max(back, depth.back + .006);
            if (back > front - .025)
                back = front - .025;
            const x = (front + back) / 2 + (front - back) / 2 * Math.cos(angle);
            positions.push(x, bounds.min.y + u * width, bounds.min.z + h * height);
            uvs.push((548 + Math.sin(angle) * 16 + 16) / image.width, 1 - (937 + t * 39) / image.height);
            if (ring < rings && side < radial) {
                const q = ring * (radial + 1) + side, r = q + radial + 1;
                indices.push(q, q + 1, r, r, q + 1, r + 1);
            }
        }
    }
    for (const [ring, reverse] of [[0, true], [rings, false]]) {
        const center = positions.length / 3;
        let x = 0, y = 0, z = 0;
        for (let side = 0; side < radial; side++) {
            const q = (ring * (radial + 1) + side) * 3;
            x += positions[q];
            y += positions[q + 1];
            z += positions[q + 2];
        }
        positions.push(x / radial, y / radial, z / radial);
        uvs.push(564 / image.width, 1 - (ring === 0 ? 937 : 976) / image.height);
        for (let side = 0; side < radial; side++) {
            const q = ring * (radial + 1) + side;
            if (reverse)
                indices.push(center, q + 1, q);
            else
                indices.push(center, q, q + 1);
        }
    }
    const liningGeometry = new THREE.BufferGeometry();
    liningGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    liningGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    liningGeometry.setIndex(indices);
    liningGeometry.computeVertexNormals();
    const lining = new THREE.Mesh(liningGeometry, material);
    lining.name = 'Fitted closed source-fabric torso lining';
    lining.castShadow = true;
    lining.receiveShadow = true;
    lining.userData.referenceBodyLining = true;
    root.add(lining);
    {
        const profile = [[.145, .758, .778, .035], [.17, .724, .830, .065], [.22, .666, .865, .105], [.26, .60, .835, .13], [.31, .51, .825, .13], [.34, .49, .81, .12], [.35, .63, .70, .06]], p = [], uv = [], idx = [], rows = 42, sides = 48;
        const featherMap = texture.userData.originalArtwork ?? texture, featherImage = featherMap.image;
        for (let row = 0; row <= rows; row++) {
            const h = THREE.MathUtils.lerp(profile[0][0], profile.at(-1)[0], row / rows);
            let k = 0;
            while (k + 1 < profile.length - 1 && h > profile[k + 1][0])
                k++;
            const a = profile[k], b = profile[k + 1], t = (h - a[0]) / (b[0] - a[0]), left = THREE.MathUtils.lerp(a[1], b[1], t), right = THREE.MathUtils.lerp(a[2], b[2], t), estimate = THREE.MathUtils.lerp(a[3], b[3], t);
            for (let side = 0; side <= sides; side++) {
                const angle = side / sides * Math.PI * 2, u = (left + right) / 2 + Math.sin(angle) * (right - left) / 2, depth = sampleDepth(u, h), masked = sourceRemovalDistance(u, h) < 1;
                let front = estimate, back = -estimate * .7;
                if (!masked && Number.isFinite(depth.front))
                    front = Math.min(front, depth.front - .006);
                if (Number.isFinite(depth.back))
                    back = Math.max(back, depth.back + .006);
                if (back > front - .02)
                    back = front - .02;
                p.push((front + back) / 2 + (front - back) / 2 * Math.cos(angle), bounds.min.y + u * width, bounds.min.z + h * height);
                uv.push((220 + (Math.sin(angle) + 1) * 9) / featherImage.width, 1 - (566 + row / rows * 24) / featherImage.height);
                if (row < rows && side < sides) {
                    const q = row * (sides + 1) + side, r = q + sides + 1;
                    idx.push(q, q + 1, r, r, q + 1, r + 1);
                }
            }
        }
        for (const [row, reverse] of [[0, true], [rows, false]]) {
            const center = p.length / 3;
            let x = 0, y = 0, z = 0;
            for (let side = 0; side < sides; side++) {
                const q = (row * (sides + 1) + side) * 3;
                x += p[q];
                y += p[q + 1];
                z += p[q + 2];
            }
            p.push(x / sides, y / sides, z / sides);
            uv.push(229 / featherImage.width, 1 - 578 / featherImage.height);
            for (let side = 0; side < sides; side++) {
                const q = row * (sides + 1) + side;
                if (reverse)
                    idx.push(center, q + 1, q);
                else
                    idx.push(center, q, q + 1);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        g.computeVertexNormals();
        const m = new THREE.MeshStandardMaterial({ map: featherMap, roughness: .96, emissive: '#ffffff', emissiveMap: featherMap, emissiveIntensity: .035 });
        const closure = new THREE.Mesh(g, m);
        closure.name = 'Fitted feathered closure under moving far wing';
        closure.castShadow = true;
        closure.receiveShadow = true;
        closure.userData.inferredBodyClosure = true;
        root.add(closure);
    }
    root.userData.referenceBodyRepair = diagnostics;
    return diagnostics;
}
