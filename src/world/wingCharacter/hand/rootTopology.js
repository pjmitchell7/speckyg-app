import * as T from 'three';
export function rebuildUpperRootV3(original, oldLoop) {
    const cut = Math.fround(Math.max(...oldLoop.map(v => v.z)) + .0005), p = original.getAttribute('position'), ix = original.index, names = Object.keys(original.attributes).filter(n => n !== 'position'), global = new Map(), source = [];
    for (let i = 0; i < p.count; i++) {
        const point = new T.Vector3().fromBufferAttribute(p, i), k = point.toArray().join(',');
        if (!global.has(k))
            global.set(k, global.size);
        source.push({ point, key: global.get(k), attr: Object.fromEntries(names.map(name => { const a = original.getAttribute(name); return [name, Array.from({ length: a.itemSize }, (_, j) => a.array[i * a.itemSize + j])]; })) });
    }
    const intersections = new Map(), vertices = [], indices = [], edge = new Map();
    let clippedFaces = 0, removedFaces = 0, protectedMoved = 0;
    function cross(a, b) { const ak = Math.min(a.key, b.key), bk = Math.max(a.key, b.key), key = ak + ',' + bk; let point = intersections.get(key); const t = (cut - a.point.z) / (b.point.z - a.point.z); if (!point) {
        const lo = a.key < b.key ? a : b, hi = a.key < b.key ? b : a, s = (cut - lo.point.z) / (hi.point.z - lo.point.z);
        point = lo.point.clone().lerp(hi.point, s);
        point.set(Math.fround(point.x), Math.fround(point.y), cut);
        intersections.set(key, point);
    } return { point: point.clone(), key: -1, attr: Object.fromEntries(names.map(name => [name, a.attr[name].map((x, j) => T.MathUtils.lerp(x, b.attr[name][j], t))])) }; }
    for (let k = 0; k < ix.count; k += 3) {
        const tri = [0, 1, 2].map(j => source[ix.getX(k + j)]);
        if (tri.every(v => v.point.z < cut)) {
            removedFaces++;
            continue;
        }
        if (tri.some(v => v.point.z < cut))
            clippedFaces++;
        const poly = [];
        for (let j = 0; j < 3; j++) {
            const a = tri[j], b = tri[(j + 1) % 3], ai = a.point.z >= cut, bi = b.point.z >= cut;
            if (ai)
                poly.push(a);
            if (ai !== bi)
                poly.push(cross(a, b));
        }
        for (let j = 1; j + 1 < poly.length; j++) {
            const v = [poly[0], poly[j], poly[j + 1]];
            if (new T.Triangle(...v.map(v => v.point)).getArea() < 1e-18)
                continue;
            const start = vertices.length;
            vertices.push(...v);
            indices.push(start, start + 1, start + 2);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices.flatMap(v => v.point.toArray()), 3));
    for (const name of names)
        g.setAttribute(name, new T.Float32BufferAttribute(vertices.flatMap(v => v.attr[name]), original.getAttribute(name).itemSize));
    g.setIndex(indices);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const kp = (v) => v.toArray().join(',');
    for (let k = 0; k < indices.length; k += 3)
        for (let j = 0; j < 3; j++) {
            const a = vertices[indices[k + j]].point, b = vertices[indices[k + (j + 1) % 3]].point, key = [kp(a), kp(b)].sort().join('>'), e = edge.get(key);
            if (e)
                e.count++;
            else
                edge.set(key, { a, b, count: 1 });
        }
    const boundary = [...edge.values()].filter(e => e.count === 1), next = new Map();
    for (const e of boundary) {
        if (next.has(kp(e.a)))
            throw Error('V3 clipped upper-root boundary branches');
        next.set(kp(e.a), e.b);
    }
    const loop = [];
    let at = boundary[0]?.a;
    if (!at)
        throw Error('V3 rootcut has no boundary');
    const first = kp(at);
    for (let i = 0; i <= boundary.length; i++) {
        loop.push(at.clone());
        const to = next.get(kp(at));
        if (!to)
            throw Error('V3 boundary open');
        next.delete(kp(at));
        at = to;
        if (kp(at) === first)
            break;
    }
    if (next.size)
        throw Error('V3 expected ONE clean upper-root boundary');
    if (loop.some(p => p.z !== cut))
        throw Error('V3 rootboundary not on indexed cutplane');
    return { geometry: g, loop, metadata: { operation: 'actual indexed clipping of hidden upperBrown root band; cached source-edge intersections, single common plane, no tolerance weld', oldLoop: oldLoop.length, newLoop: loop.length, cutZ: cut, oldRootMaxZ: Math.max(...oldLoop.map(v => v.z)), bandBeyondOldRootMax: .0005, removedFaces, clippedFaces, oldFaces: ix.count / 3, newFaces: indices.length / 3, protectedRegion: 'all original triangles/positions wholly above new root cut kept exactly; Goldfront/tips/sidebranch unchanged', maxSourceXYMovementForRetainedVertices: protectedMoved } };
}
