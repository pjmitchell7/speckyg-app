import * as T from 'three';
import { buildPortedRemovedBack } from "./portedSheetBack.js";
import { sourceHandAnchor, originalToIsolated } from "./sourceTools.js";
const key = (p) => p.toArray().join(','), cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
function polygonDistance(p, poly) { let min = Infinity; for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], d = b.clone().sub(a), t = T.MathUtils.clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1);
    min = Math.min(min, p.distanceTo(a.clone().addScaledVector(d, t)));
} return min; }
export function buildArchedRemovedBack(bounds, texture) {
    const base = buildPortedRemovedBack(bounds, texture), originalBack = base.backMesh.geometry, originalGold = base.retainedMesh.geometry, position = originalBack.getAttribute('position'), index = originalBack.index, nodes = [], map = new Map(), rawNode = [], attributes = {};
    for (const name of Object.keys(originalBack.attributes))
        if (name !== 'position')
            attributes[name] = [];
    for (let i = 0; i < position.count; i++) {
        const p = new T.Vector3().fromBufferAttribute(position, i), k = key(p);
        if (!map.has(k)) {
            const id = nodes.length;
            nodes.push(p);
            map.set(k, id);
            for (const name of Object.keys(attributes)) {
                const attr = originalBack.getAttribute(name);
                attributes[name].push(Array.from({ length: attr.itemSize }, (_, j) => attr.array[i * attr.itemSize + j]));
            }
        }
        rawNode.push(map.get(k));
    }
    let faces = Array.from({ length: index.count / 3 }, (_, i) => [rawNode[index.getX(i * 3)], rawNode[index.getX(i * 3 + 1)], rawNode[index.getX(i * 3 + 2)]]), lineage = [...base.backData.faceLineage];
    const edgeCounts = new Map();
    for (const f of faces)
        for (let i = 0; i < 3; i++) {
            const a = f[i], b = f[(i + 1) % 3], k = a < b ? a + ',' + b : b + ',' + a, e = edgeCounts.get(k);
            if (e)
                e.n++;
            else
                edgeCounts.set(k, { a, b, n: 1 });
        }
    const boundary = new Set([...edgeCounts.values()].filter(e => e.n === 1).flatMap(e => [e.a, e.b])), portal = base.portals[0], fixed = new Map(), upperBoundary = [];
    for (const i of boundary) {
        const p = nodes[i], distance = polygonDistance(new T.Vector2(p.y, p.z), portal.projected);
        if (distance < 2e-6) {
            fixed.set(i, portal.center.x - (portal.normal.y * (p.y - portal.center.y) + portal.normal.z * (p.z - portal.center.z)) / portal.normal.x - p.x);
            upperBoundary.push(i);
        }
        else
            fixed.set(i, 0);
    }
    if (upperBoundary.length < 40)
        throw Error('AUd actual upper source port not identified');
    const anchor = sourceHandAnchor(bounds), guides = [];
    const childLineage = (f, old, ids, guide, local) => ({ originalFace: old.originalFace, originalFaceVertices: old.originalFaceVertices, barycentric: ids.map(id => id === guide ? old.barycentric[0].map((_, j) => old.barycentric.reduce((s, b, i) => s + b[j] * local[i], 0)) : old.barycentric[f.indexOf(id)]) });
    for (const [nx, ny] of [[174, 414], [169, 449], [175, 482]]) {
        const [u, v] = originalToIsolated(nx, ny), uv = new T.Vector2(bounds.min.y + u / 984 * (bounds.max.y - bounds.min.y) - anchor.y, bounds.min.z + (1573 - v) / 1561 * (bounds.max.z - bounds.min.z) - anchor.z);
        let selected = -1, best = -Infinity, bary = [];
        for (let i = 0; i < faces.length; i++) {
            const p = faces[i].map(id => new T.Vector2(nodes[id].y, nodes[id].z)), area = cross(p[0], p[1], p[2]);
            if (Math.abs(area) < 1e-14)
                continue;
            const b = cross(p[0], uv, p[2]) / area, c = cross(p[0], p[1], uv) / area, a = 1 - b - c, min = Math.min(a, b, c);
            if (min >= -1e-8 && min > best) {
                selected = i;
                best = min;
                bary = [a, b, c];
            }
        }
        if (selected < 0)
            throw Error('AUd guide outside actual removed sheet');
        const f = faces[selected], point = f.reduce((p, id, i) => p.addScaledVector(nodes[id], bary[i]), new T.Vector3());
        let existing = nodes.findIndex(p => p.distanceTo(point) < 1e-9), id = existing;
        const sourceLineage = lineage[selected];
        if (existing < 0) {
            id = nodes.length;
            nodes.push(point);
            for (const name of Object.keys(attributes))
                attributes[name].push(attributes[name][f[0]].map((_, j) => f.reduce((s, id, i) => s + attributes[name][id][j] * bary[i], 0)));
            if (best > 1e-8) {
                const children = [[f[0], f[1], id], [f[1], f[2], id], [f[2], f[0], id]];
                faces.splice(selected, 1, ...children);
                lineage.splice(selected, 1, ...children.map(c => childLineage(f, sourceLineage, c, id, bary)));
            }
            else {
                const zero = bary.indexOf(Math.min(...bary)), a = f[(zero + 1) % 3], b = f[(zero + 2) % 3], affected = faces.map((f, i) => f.includes(a) && f.includes(b) ? i : -1).filter(i => i >= 0).sort((a, b) => b - a);
                for (const at of affected) {
                    const old = faces[at], l = lineage[at], p = old.map(i => nodes[i]), tri = new T.Triangle(p[0], p[1], p[2]), local = tri.getBarycoord(point, new T.Vector3()).toArray(), third = old.find(i => i !== a && i !== b), children = [[a, id, third], [id, b, third]], normal = tri.getNormal(new T.Vector3());
                    for (const child of children)
                        if (new T.Triangle(nodes[child[0]], nodes[child[1]], nodes[child[2]]).getNormal(new T.Vector3()).dot(normal) < 0)
                            [child[0], child[1]] = [child[1], child[0]];
                    faces.splice(at, 1, ...children);
                    lineage.splice(at, 1, ...children.map(c => childLineage(old, l, c, id, local)));
                }
            }
        }
        if (boundary.has(id))
            throw Error('AUd refuses moving actual outer boundary guide');
        fixed.set(id, -.006);
        guides.push({ native: [nx, ny], node: id, originalPoint: nodes[id].toArray(), deltaX: -.006, sourceFace: sourceLineage.originalFace, originalFaceVertices: sourceLineage.originalFaceVertices, sourceBarycentric: sourceLineage.barycentric[0].map((_, j) => sourceLineage.barycentric.reduce((s, b, i) => s + b[j] * bary[i], 0)) });
    }
    const neighbors = Array.from({ length: nodes.length }, () => new Set());
    for (const f of faces)
        for (let i = 0; i < 3; i++) {
            neighbors[f[i]].add(f[(i + 1) % 3]);
            neighbors[f[(i + 1) % 3]].add(f[i]);
        }
    const weights = neighbors.map((a, i) => [...a].map(j => [j, 1 / Math.max(1e-10, nodes[i].distanceTo(nodes[j]))])), delta = nodes.map((_, i) => fixed.get(i) ?? 0), free = nodes.map((_, i) => i).filter(i => !fixed.has(i));
    let maxUpdate = Infinity, iterations = 0;
    for (; iterations < 6000 && maxUpdate > 1e-11; iterations++) {
        maxUpdate = 0;
        for (const i of free) {
            let sum = 0, w = 0;
            for (const [j, v] of weights[i]) {
                sum += delta[j] * v;
                w += v;
            }
            const value = sum / w;
            maxUpdate = Math.max(maxUpdate, Math.abs(value - delta[i]));
            delta[i] = value;
        }
    }
    const backGeometry = new T.BufferGeometry();
    backGeometry.setAttribute('position', new T.Float32BufferAttribute(nodes.flatMap((p, i) => [p.x + delta[i], p.y, p.z]), 3));
    for (const name of Object.keys(attributes))
        backGeometry.setAttribute(name, new T.Float32BufferAttribute(attributes[name].flat(), attributes[name][0].length));
    backGeometry.setIndex(faces.flat());
    backGeometry.computeVertexNormals();
    backGeometry.computeBoundingBox();
    backGeometry.computeBoundingSphere();
    const goldGeometry = originalGold.clone(), goldPosition = goldGeometry.getAttribute('position'), goldBefore = originalGold.getAttribute('position'), side = base.portals[1], sideMoves = [];
    let protectedChanges = 0;
    for (let i = 0; i < goldPosition.count; i++) {
        const p = new T.Vector3().fromBufferAttribute(goldBefore, i), front = goldGeometry.getAttribute('sourcePhotoFront').getX(i), nail = goldGeometry.getAttribute('inferredNail').getX(i);
        if (front > .5 || nail > .5)
            continue;
        const distance = polygonDistance(new T.Vector2(p.y, p.z), side.projected);
        if (distance >= .004)
            continue;
        const weight = 1 - T.MathUtils.smoothstep(distance, 0, .004), target = side.center.x - (side.normal.y * (p.y - side.center.y) + side.normal.z * (p.z - side.center.z)) / side.normal.x, dx = (target - p.x) * weight;
        if (Math.abs(dx) < 1e-12)
            continue;
        goldPosition.setX(i, p.x + dx);
        sideMoves.push({ vertex: i, sourceFace: base.retainedData.vertices[i]?.sourceFace, sourceBarycentric: base.retainedData.vertices[i]?.barycentric, original: p.toArray(), deltaX: dx, sourcePhotoFront: front, inferredNail: nail });
    }
    goldPosition.needsUpdate = true;
    goldGeometry.computeVertexNormals();
    const normals = goldGeometry.getAttribute('normal'), originalNormals = originalGold.getAttribute('normal');
    for (let i = 0; i < goldPosition.count; i++)
        if (goldGeometry.getAttribute('sourcePhotoFront').getX(i) > .5 || goldGeometry.getAttribute('inferredNail').getX(i) > .5) {
            if (goldPosition.getX(i) !== goldBefore.getX(i) || goldPosition.getY(i) !== goldBefore.getY(i) || goldPosition.getZ(i) !== goldBefore.getZ(i))
                protectedChanges++;
            normals.setXYZ(i, originalNormals.getX(i), originalNormals.getY(i), originalNormals.getZ(i));
        }
    goldGeometry.computeBoundingBox();
    goldGeometry.computeBoundingSphere();
    if (protectedChanges)
        throw Error('AUd front/protected source moved');
    const sharedGold = new Map();
    for (let i = 0; i < goldBefore.count; i++)
        sharedGold.set(key(new T.Vector3().fromBufferAttribute(goldBefore, i)), goldPosition.getX(i) - goldBefore.getX(i));
    let sharedSeamDeltaMismatch = 0;
    for (let i = 0; i < nodes.length; i++)
        if (sharedGold.has(key(nodes[i])))
            sharedSeamDeltaMismatch = Math.max(sharedSeamDeltaMismatch, Math.abs(sharedGold.get(key(nodes[i])) - delta[i]));
    if (sharedSeamDeltaMismatch > 1e-9)
        throw Error('AUd intrinsic deformation breaks shared Gold/back seam');
    const group = new T.Group(), retainedMesh = new T.Mesh(goldGeometry, base.retainedMesh.material), backMesh = new T.Mesh(backGeometry, base.backMesh.material);
    retainedMesh.name = 'AUd source Gold front with sculpted soft side-root shoulder';
    backMesh.name = 'AUd intrinsically arched actual replacement back';
    group.add(retainedMesh, backMesh);
    const diagnostics = { stage: 'POINT BASE with intrinsic3D arched displacement and actual portal planes; two open ray ports; terminal graft/Rest/appearance not approved', sourceFrontGoldVertices: base.diagnostics.sourceFrontGoldVertices, missingFrontGoldVertices: base.diagnostics.missingFrontGoldVertices, protectedPositionChanges: protectedChanges, sharedSeamDeltaMismatch, backOriginalVertices: rawNode.length, backCanonicalNodes: nodes.length, backFaces: faces.length, outerAndPortBoundaryNodes: boundary.size, upperPortalBoundaryNodes: upperBoundary.length, guides, intrinsicSolve: { positiveInverseActual3DEdgeLength: true, freeNodes: free.length, fixedNodes: fixed.size, iterations, maxUpdate, minDelta: Math.min(...delta), maxDelta: Math.max(...delta) }, sideSoftShoulderMoves: sideMoves, backNodeDisplacements: nodes.map((p, i) => ({ node: i, original: p.toArray(), deltaX: delta[i], boundary: boundary.has(i), fixed: fixed.has(i) })), sourceFaceLineage: lineage, portedBaseline: base.diagnostics };
    return { base, group, retainedMesh, backMesh, diagnostics };
}
