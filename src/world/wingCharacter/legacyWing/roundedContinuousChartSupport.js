import * as THREE from 'three';
import { continuousNativeCharts } from "./continuousNativeCharts.js";
export function createContinuousChart(sign) {
    const data = continuousNativeCharts.find(c => c.sign === sign);
    if (!data)
        throw Error('No continuous native chart');
    const native = data.native.map(p => new THREE.Vector2(p[0], p[1])), chart = data.chart.map(p => new THREE.Vector2(p[0], p[1])), faces = data.triangles.map(f => [...f]), extension = .12, wristExtension = 0;
    function makeIndex(points, cell) { const cells = new Map(); faces.forEach((f, i) => { const p = f.map(id => points[id]), min = new THREE.Vector2(Math.min(...p.map(p => p.x)), Math.min(...p.map(p => p.y))).divideScalar(cell).floor(), max = new THREE.Vector2(Math.max(...p.map(p => p.x)), Math.max(...p.map(p => p.y))).divideScalar(cell).floor(); for (let x = min.x; x <= max.x; x++)
        for (let y = min.y; y <= max.y; y++) {
            const key = x + ',' + y, list = cells.get(key) ?? [];
            list.push(i);
            cells.set(key, list);
        } }); return { points, cell, cells }; }
    const nativeIndex = makeIndex(native, 8), chartIndex = makeIndex(chart, .08);
    function lookup(index, point) { const candidates = index.cells.get(Math.floor(point.x / index.cell) + ',' + Math.floor(point.y / index.cell)) ?? []; for (const face of candidates) {
        const ids = faces[face], a = index.points[ids[0]], b = index.points[ids[1]], c = index.points[ids[2]], den = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y), wa = ((b.y - c.y) * (point.x - c.x) + (c.x - b.x) * (point.y - c.y)) / den, wb = ((c.y - a.y) * (point.x - c.x) + (a.x - c.x) * (point.y - c.y)) / den, wc = 1 - wa - wb;
        if (Math.min(wa, wb, wc) >= -1e-8)
            return { face, ids, weights: [wa, wb, wc] };
    } throw Error('Point outside verified ' + (index === nativeIndex ? 'native' : 'anatomical') + ' chart: ' + point.toArray().join(',')); }
    const interpolate = (points, query) => points[query.ids[0]].clone().multiplyScalar(query.weights[0]).addScaledVector(points[query.ids[1]], query.weights[1]).addScaledVector(points[query.ids[2]], query.weights[2]);
    const forward = (p) => interpolate(chart, lookup(nativeIndex, p)), inverse = (q) => interpolate(native, lookup(chartIndex, q)), station = (q) => (q.x + 1) * .5 * (1 + extension + wristExtension) - extension;
    const atStation = (t, lateral) => { const u = 2 * (t + extension) / (1 + extension + wristExtension) - 1; return new THREE.Vector2(u, lateral * Math.sqrt(Math.max(0, 1 - u * u))); };
    return { forward, inverse, station, atStation, skinParameter: (p) => THREE.MathUtils.clamp(station(forward(p)), 0, 1), queryNative: (p) => lookup(nativeIndex, p), queryChart: (p) => lookup(chartIndex, p), data, metadata: { method: "Reference-derived runtime geometry with inferred hidden anatomy.", extension, wristExtension, semantics: data.semantics, validation: data.validation, rootPole: 'anatomicalstation -0.12; mustbeinsidebody', wristPole: 'station1 actual unchanged socket W; insidepalm must be measured', physicalJoints: 'station0and1interior, disktransverseradius nonzero' } };
}
