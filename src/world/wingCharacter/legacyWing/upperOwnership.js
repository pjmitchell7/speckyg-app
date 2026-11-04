import * as T from 'three';
import { clipSheet, makeSheetGeometry, polygonArea3D } from "../palmGeometry/removedSheetBack.js";
import { sourceHandAnchor, isolatedToOriginal } from "../palmGeometry/sourceTools.js";
export function buildUpperOwnership(bounds, raw, branch = 0) {
    const original = raw.parts[branch].original, g = original.geometry, p = g.getAttribute('position'), ix = g.index, anchor = sourceHandAnchor(bounds), native = (point) => { const q = point.clone().add(anchor); return isolatedToOriginal((q.y - bounds.min.y) / (bounds.max.y - bounds.min.y) * 984, 1573 - (q.z - bounds.min.z) / (bounds.max.z - bounds.min.z) * 1561); };
    const cuts = branch === 1 ? [{ name: 'Observed middle curled Gold lobe occlusion lip beneath brown side finger', score: (v) => { const [x, y] = native(v.point); return 427 + .25 * (x - 208) - y; }, guide: [[208, 427], [216, 429], [224, 431]] }] : [{ name: 'Observed Gold fringe / upright brown digit boundary', score: (v) => { const [x, y] = native(v.point); return x - (172 + .07 * (y - 350)); }, guide: [[171.3, 340], [172, 350], [172.7, 360], [173.4, 370], [174.1, 380], [174.73, 389]] }, { name: 'Occlusion lip of upper curled Gold lobe, below which the upright finger is hidden', score: (v) => { const [x, y] = native(v.point); return 387 - .08 * (x - 184) - y; }, guide: [[175, 387.72], [184, 387], [193, 386.28], [202, 385.56]] }];
    const dark = [], collateral = [], ledger = [];
    let originalArea = 0, darkArea = 0, collateralArea = 0;
    for (let f = 0; f < ix.count / 3; f++) {
        const ids = [0, 1, 2].map(j => ix.getX(f * 3 + j)), vertices = ids.map((id, j) => { const attributes = {}; for (const name of Object.keys(g.attributes)) {
            const a = g.getAttribute(name);
            attributes[name] = Array.from({ length: a.itemSize }, (_, k) => a.array[id * a.itemSize + k]);
        } return { point: new T.Vector3().fromBufferAttribute(p, id).add(original.position).add(new T.Vector3(branch === 1 ? -.005705277875765494 : 0, 0, 0)), attributes, sourceFace: f, barycentric: [0, 1, 2].map(k => k === j ? 1 : 0), originalVertex: id }; });
        let kept = vertices;
        const rejected = [];
        for (const cut of cuts) {
            const outside = clipSheet(kept, v => -cut.score(v));
            if (polygonArea3D(outside) > 1e-18)
                rejected.push({ vertices: outside, sourceFace: f, originalFaceVertices: ids });
            kept = clipSheet(kept, cut.score);
            if (!kept.length)
                break;
        }
        const area = polygonArea3D(vertices), da = polygonArea3D(kept), ca = rejected.reduce((s, v) => s + polygonArea3D(v.vertices), 0);
        originalArea += area;
        darkArea += da;
        collateralArea += ca;
        if (da > 1e-18)
            dark.push({ vertices: kept, sourceFace: f, originalFaceVertices: ids });
        collateral.push(...rejected);
        ledger.push({ originalFace: f, originalVertexIDs: ids, originalArea: area, darkArea: da, collateralArea: ca, sourcePhotoFront: ids.map(id => g.getAttribute('sourcePhotoFront').getX(id)), darkBarycentric: kept.map(v => v.barycentric), collateralBarycentric: rejected.map(poly => poly.vertices.map(v => v.barycentric)) });
    }
    const darkData = makeSheetGeometry(dark), collateralData = makeSheetGeometry(collateral), darkMesh = new T.Mesh(darkData.geometry, original.material), collateralMesh = new T.Mesh(collateralData.geometry, original.material);
    darkMesh.name = 'AUj observed upright brown digit source patch';
    collateralMesh.name = 'AUj collateral Gold / overlapping curled-lobe source patch';
    const diagnostics = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", sourceOriginalMesh: original.name, guideInference: 'Two authored native guide lines fitted to actual source RGB/crop; boundary antialias/soft feather overlap uncertain around1–2 native pixels. Not automatic color threshold. Source Point composite/UV must be GPU checked after physical construction.', guides: cuts.map(c => ({ name: c.name, native: c.guide })), originalArea, darkArea, collateralArea, areaPartitionError: darkArea + collateralArea - originalArea, originalFaces: ix.count / 3, darkTriangles: darkData.geometry.index.count / 3, collateralTriangles: collateralData.geometry.index.count / 3, ledger };
    return { branch, original, darkMesh, collateralMesh, darkData, collateralData, native, diagnostics };
}
