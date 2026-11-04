import * as T from 'three';
import { buildRemovedBackBaseline, clipSheet, makeSheetGeometry, polygonArea3D } from "./removedSheetBack.js";
import { SOURCE_PORTALS } from "./portalData.js";
const tol = 1e-7, key = (p) => p.toArray().map(v => Math.round(v / tol)).join(','), cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
function hull(ps) { const p = ps.map(v => v.clone()).sort((a, b) => a.x - b.x || a.y - b.y), half = (p) => { const out = []; for (const q of p) {
    while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], q) <= 1e-14)
        out.pop();
    out.push(q);
} return out; }, a = half(p), b = half([...p].reverse()); return [...a.slice(0, -1), ...b.slice(0, -1)]; }
function offset(p, distance) { const lines = p.map((a, i) => { const d = p[(i + 1) % p.length].clone().sub(a).normalize(); return { p: a.clone().addScaledVector(new T.Vector2(d.y, -d.x), distance), d }; }); return lines.map((b, i) => { const a = lines[(i + lines.length - 1) % lines.length], v = b.p.clone().sub(a.p), den = a.d.x * b.d.y - a.d.y * b.d.x; return a.p.clone().addScaledVector(a.d, (v.x * b.d.y - v.y * b.d.x) / den); }); }
function partition(poly, mask) { let current = poly.vertices; const outside = []; for (let i = 0; i < mask.length; i++) {
    const a = mask[i], b = mask[(i + 1) % mask.length], score = (v) => cross(a, b, new T.Vector2(v.point.y, v.point.z)), out = clipSheet(current, v => -score(v));
    if (polygonArea3D(out) > 1e-18)
        outside.push({ ...poly, vertices: out });
    current = clipSheet(current, score);
    if (current.length < 3)
        break;
} if (polygonArea3D(current) <= 1e-18)
    return { outside: [poly], inside: [] }; if (current.some(v => v.attributes.sourcePhotoFront[0] > .5 || v.attributes.inferredNail[0] > .5 + 1e-9))
    throw Error('AUd port ownership touches front/protected terminal at source face ' + poly.sourceFace); return { outside, inside: [{ ...poly, vertices: current }] }; }
function triangleMasks(points) { return T.ShapeUtils.triangulateShape(points, []).map(f => { const p = f.map(i => points[i]); if (cross(p[0], p[1], p[2]) < 0)
    p.reverse(); return p; }); }
function conform(polys) { const cell = .004, points = new Map(), grid = new Map(); for (const poly of polys)
    for (const v of poly.vertices)
        points.set(key(v.point), v.point); for (const p of points.values()) {
    const k = p.toArray().map(v => Math.floor(v / cell)).join(','), a = grid.get(k) ?? [];
    a.push(p);
    grid.set(k, a);
} let splits = 0; const out = polys.map(poly => { const vertices = []; for (let i = 0; i < poly.vertices.length; i++) {
    const a = poly.vertices[i], b = poly.vertices[(i + 1) % poly.vertices.length], d = b.point.clone().sub(a.point), l2 = d.lengthSq();
    if (l2 < 1e-18)
        continue;
    vertices.push(a);
    const min = a.point.clone().min(b.point).addScalar(-1e-11).toArray().map(v => Math.floor(v / cell)), max = a.point.clone().max(b.point).addScalar(1e-11).toArray().map(v => Math.floor(v / cell)), candidates = new Map();
    for (let x = min[0]; x <= max[0]; x++)
        for (let y = min[1]; y <= max[1]; y++)
            for (let z = min[2]; z <= max[2]; z++)
                for (const p of grid.get([x, y, z].join(',')) ?? []) {
                    const t = p.clone().sub(a.point).dot(d) / l2;
                    if (t <= 1e-7 || t >= 1 - 1e-7 || a.point.clone().addScaledVector(d, t).distanceTo(p) > 1e-11)
                        continue;
                    candidates.set(key(p), { point: p, t });
                }
    for (const { point, t } of [...candidates.values()].sort((a, b) => a.t - b.t)) {
        const attributes = {};
        for (const name of Object.keys(a.attributes))
            attributes[name] = a.attributes[name].map((v, i) => T.MathUtils.lerp(v, b.attributes[name][i], t));
        vertices.push({ point: point.clone(), attributes, sourceFace: poly.sourceFace, barycentric: a.barycentric.map((v, i) => T.MathUtils.lerp(v, b.barycentric[i], t)) });
        splits++;
    }
} return { ...poly, vertices }; }); return { polys: out, splits }; }
function canonicalize(polys) { const canonical = [], cells = new Map(), ledger = []; const register = (p, exactOnly) => { const c = p.toArray().map(v => Math.floor(v / tol)); let selected = -1, best = Infinity; for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++)
            for (const id of cells.get([c[0] + x, c[1] + y, c[2] + z].join(',')) ?? []) {
                const d = p.distanceTo(canonical[id]);
                if (d < best && (exactOnly ? d === 0 : d <= tol)) {
                    best = d;
                    selected = id;
                }
            } if (selected >= 0)
    return selected; const id = canonical.length; canonical.push(p.clone()); const k = c.join(','), a = cells.get(k) ?? []; a.push(id); cells.set(k, a); return id; }; for (const poly of polys)
    for (const v of poly.vertices)
        if (v.originalVertex !== undefined)
            register(v.point, true); const out = polys.map(poly => ({ ...poly, vertices: poly.vertices.map(v => { const id = register(v.point, v.originalVertex !== undefined), point = canonical[id], distance = point.distanceTo(v.point); if (distance > 0) {
        if (v.attributes.sourcePhotoFront[0] > .5 || v.attributes.inferredNail[0] > .5)
            throw Error('AUd refuses protected/front numerical point shift');
        ledger.push({ sourceFace: v.sourceFace, barycentric: v.barycentric, from: v.point.toArray(), to: point.toArray(), distance, sourcePhotoFront: v.attributes.sourcePhotoFront[0], inferredNail: v.attributes.inferredNail[0] });
    } return { ...v, point: point.clone() }; }) })); return { polys: out, ledger, maxDistance: Math.max(0, ...ledger.map(v => v.distance)) }; }
function clean(polys) { const ledger = []; const result = polys.flatMap(poly => { let v = [...poly.vertices], again = true; while (again && v.length >= 3) {
    again = false;
    for (let i = 0; i < v.length; i++) {
        const j = (i + 1) % v.length, k = (i + 2) % v.length;
        if (v[i].point.equals(v[k].point)) {
            if ([v[j], v[k]].some(v => v.attributes.sourcePhotoFront[0] > .5 || v.attributes.inferredNail[0] > .5))
                throw Error('AUd refuses protected/front spur change');
            ledger.push({ sourceFace: poly.sourceFace, kind: 'weld-tolerance zero-area backtracking', points: [v[i].point.toArray(), v[j].point.toArray(), v[k].point.toArray()], barycentric: [v[i].barycentric, v[j].barycentric, v[k].barycentric] });
            v = v.filter((_, n) => n !== j && n !== k);
            again = true;
            break;
        }
    }
} const area = polygonArea3D(v), perimeter = v.reduce((sum, p, i) => sum + p.point.distanceTo(v[(i + 1) % v.length].point), 0), width = perimeter ? 2 * area / perimeter : 0; if (v.length < 3 || area <= 1e-18) {
    if (v.some(v => v.attributes.sourcePhotoFront[0] > .5 || v.attributes.inferredNail[0] > .5))
        return [{ ...poly, vertices: v }];
    ledger.push({ sourceFace: poly.sourceFace, kind: 'literal-welded zero-area soft clip fragment', width, area, barycentric: v.map(v => v.barycentric) });
    return [];
} return [{ ...poly, vertices: v }]; }); return { polys: result, ledger }; }
export function buildPortedRemovedBack(bounds, texture) {
    const baseline = buildRemovedBackBaseline(bounds, texture), g = baseline.original.geometry, ix = g.index, p = g.getAttribute('position'), backFaces = new Set();
    for (let i = 0; i < ix.count; i += 3) {
        const a = new T.Vector3().fromBufferAttribute(p, ix.getX(i)), b = new T.Vector3().fromBufferAttribute(p, ix.getX(i + 1)), c = new T.Vector3().fromBufferAttribute(p, ix.getX(i + 2));
        if (b.sub(a).cross(c.sub(a)).x < -1e-14)
            backFaces.add(i / 3);
    }
    let retained = baseline.retainedPolygons, back = baseline.removedPolygons;
    const portals = SOURCE_PORTALS.map(r => ({ name: r.name, points: r.points.map(p => new T.Vector3(...p)), projected: r.points.map(p => new T.Vector2(p[1], p[2])), center: new T.Vector3(...r.center), normal: new T.Vector3(...r.normal) })), shoulder = offset(hull(portals[0].projected), .0015), ownership = [];
    const route = (polys, mask, label) => { const outside = [], inside = []; for (const poly of polys) {
        if (!backFaces.has(poly.sourceFace)) {
            outside.push(poly);
            continue;
        }
        const result = partition(poly, mask);
        outside.push(...result.outside);
        inside.push(...result.inside);
        for (const removed of result.inside)
            ownership.push({ label, sourceFace: poly.sourceFace, originalFaceVertices: poly.originalFaceVertices, area: polygonArea3D(removed.vertices), maxPhotoFront: Math.max(...removed.vertices.map(v => v.attributes.sourcePhotoFront[0])), maxNail: Math.max(...removed.vertices.map(v => v.attributes.inferredNail[0])), barycentric: removed.vertices.map(v => v.barycentric), sourcePositions: removed.vertices.map(v => v.point.toArray()) });
    } return { outside, inside }; };
    let cut = route(retained, shoulder, 'upper measured-root soft-back shoulder extension');
    retained = cut.outside;
    back.push(...cut.inside);
    const sideDiscs = [], upperDiscs = [];
    for (const mask of triangleMasks(portals[1].projected)) {
        cut = route(retained, mask, 'side actual source-root port');
        retained = cut.outside;
        sideDiscs.push(...cut.inside);
    }
    for (const mask of triangleMasks(portals[0].projected)) {
        cut = route(back, mask, 'upper actual source-root port');
        back = cut.outside;
        upperDiscs.push(...cut.inside);
    }
    const retainedCount = retained.length, arrangement = conform([...retained, ...back]), welded = canonicalize(arrangement.polys), r = clean(welded.polys.slice(0, retainedCount)), b = clean(welded.polys.slice(retainedCount)), retainedData = makeSheetGeometry(r.polys), backData = makeSheetGeometry(b.polys), group = new T.Group(), retainedMesh = new T.Mesh(retainedData.geometry, baseline.original.material), backMesh = new T.Mesh(backData.geometry, baseline.original.material);
    retainedMesh.name = 'AUd retained original Gold with actual soft-back ray ports';
    backMesh.name = 'AUd intrinsic original-sheet replacement back before deformation';
    group.add(retainedMesh, backMesh);
    const front = new Set(retainedData.vertices.filter(v => v.originalVertex !== undefined).map(v => v.originalVertex)), frontIDs = Array.from({ length: p.count }, (_, i) => i).filter(i => g.getAttribute('sourcePhotoFront').getX(i) > .5), area = (ps) => ps.reduce((a, p) => a + polygonArea3D(p.vertices), 0), diagnostics = { stage: 'PORTED ORIGINAL-SHEET BASELINE ONLY; no deformation or attached terminal rays; two intentional open root ports', sourceFrontGoldVertices: frontIDs.length, missingFrontGoldVertices: frontIDs.filter(i => !front.has(i)), retainedArea: area(r.polys), backArea: area(b.polys), sidePortDiscArea: area(sideDiscs), upperPortDiscArea: area(upperDiscs), sourceArea: baseline.diagnostics.sourceArea, areaPartitionError: area(r.polys) + area(b.polys) + area(sideDiscs) + area(upperDiscs) - baseline.diagnostics.sourceArea, conformingEdgeSplits: arrangement.splits, numericalNewSoftVertexWeld: welded.ledger, maxNewSoftVertexWeld: welded.maxDistance, numericalSoftCleanup: [...r.ledger, ...b.ledger], sourceOwnershipLedger: ownership, retainedFaceLineage: retainedData.faceLineage, replacementFaceLineage: backData.faceLineage, portals: SOURCE_PORTALS };
    return { baseline, group, retainedMesh, backMesh, retainedData, backData, retainedPolygons: r.polys, backPolygons: b.polys, portals, diagnostics };
}
