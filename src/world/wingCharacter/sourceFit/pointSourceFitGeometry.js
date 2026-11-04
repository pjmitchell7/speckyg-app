import * as T from 'three';
import { buildPointCageGeometry as buildUnfittedPointCageGeometry } from "../sourceCage/pointCageGeometry.js";
import { isolatedToOriginal } from "../palmGeometry/sourceTools.js";
import { buildGoldMaterialOwnership } from "../materials/goldBackingMaterial.js";
export function buildPointCageGeometry(bounds, input) {
    const m = buildUnfittedPointCageGeometry(bounds, input), g = m.geometry, p = g.getAttribute('position'), uv = g.getAttribute('uv'), H = bounds.max.z - bounds.min.z, B = bounds.max.y - bounds.min.y;
    const native = (q) => isolatedToOriginal((q.y - bounds.min.y) / B * 984, 1573 - (q.z - bounds.min.z) / H * 1561);
    const boundary = [[328, 196], [334, 184], [342, 174], [354, 165], [366, 160], [378, 156], [394, 147], [414, 143], [438, 141], [464, 148], [480, 157], [494, 163], [506, 177], [520, 185]];
    function left(y) { if (y <= boundary[0][0])
        return boundary[0][1]; if (y >= boundary.at(-1)[0])
        return boundary.at(-1)[1]; let i = 0; while (i < boundary.length - 2 && y > boundary[i + 1][0])
        i++; const a = boundary[i], b = boundary[i + 1], prior = boundary[Math.max(0, i - 1)], next = boundary[Math.min(boundary.length - 1, i + 2)], d = b[0] - a[0], u = (y - a[0]) / d, ma = (b[1] - prior[1]) / (b[0] - prior[0]), mb = (next[1] - a[1]) / (next[0] - a[0]); return (2 * u * u * u - 3 * u * u + 1) * a[1] + (u * u * u - 2 * u * u + u) * d * ma + (-2 * u * u * u + 3 * u * u) * b[1] + (u * u * u - u * u) * d * mb; }
    const sections = [], sides = 40, changed = [], fitConflicts = [];
    const rows = m.sections.map((section, r) => {
        const centerNative = native(section.center), side = section.center.clone().add(new T.Vector3(0, 1, 0).applyQuaternion(section.rotation)), outSign = Math.sign(native(side)[0] - centerNative[0]) < 0 ? 1 : -1;
        const ids = Array.from({ length: sides }, (_, s) => r * sides + s), locals = ids.map(id => new T.Vector3().fromArray(m.vertexLocal, id * 3));
        const point = (local, k, all = 1) => { const q = local.clone().multiplyScalar(all); if (q.y * outSign > 0)
            q.y *= k; return q.applyQuaternion(section.rotation).add(section.center); };
        const feasible = (k, all = 1) => locals.every(local => { const n = native(point(local, k, all)); return n[1] < 334 || n[1] > 506 || n[0] >= left(n[1]) - .02; });
        let requiredWholeScale = 1;
        if (!feasible(0)) {
            if (!feasible(0, 0))
                fitConflicts.push({ section: r, reason: 'Section centre itself outside supporting-bulk constraint; no collapse/clamp applied.' });
            else {
                let lo = 0, hi = 1;
                for (let it = 0; it < 24; it++) {
                    const mid = (lo + hi) / 2;
                    if (feasible(1, mid))
                        lo = mid;
                    else
                        hi = mid;
                }
                requiredWholeScale = lo;
            }
        }
        return { r, section, centerNative, outSign, ids, locals, feasible, requiredWholeScale };
    });
    for (const row of rows) {
        const { r, section, centerNative, outSign, ids, locals, feasible } = row;
        let wholeScale = 1;
        for (const trigger of rows)
            if (trigger.requiredWholeScale < 1) {
                const u = Math.min(1, Math.abs(r - trigger.r) / 6), blend = u * u * (3 - 2 * u);
                wholeScale = Math.min(wholeScale, trigger.requiredWholeScale + (1 - trigger.requiredWholeScale) * blend);
            }
        let scale = 1;
        if (!feasible(1, wholeScale)) {
            if (!feasible(0, wholeScale))
                fitConflicts.push({ section: r, reason: 'Coherent turn reduction does not permit a feasible positive outward width.' });
            else {
                let lo = 0, hi = 1;
                for (let it = 0; it < 24; it++) {
                    const mid = (lo + hi) / 2;
                    if (feasible(mid, wholeScale))
                        lo = mid;
                    else
                        hi = mid;
                }
                scale = lo;
            }
        }
        if (scale < 1 || wholeScale < 1)
            for (let side = 0; side < sides; side++) {
                const id = ids[side], before = locals[side], local = before.clone().multiplyScalar(wholeScale);
                if (local.y * outSign > 0)
                    local.y *= scale;
                if (local.distanceToSquared(before) < 1e-24)
                    continue;
                const q = local.clone().applyQuaternion(section.rotation).add(section.center), n = native(q);
                p.setXYZ(id, ...q.toArray());
                uv.setXY(id, n[0] / 473, 1 - n[1] / 743);
                m.vertexLocal.set(local.toArray(), id * 3);
                m.nativeCoordinates.set(n, id * 2);
                changed.push(id);
            }
        section.halfWidth *= wholeScale;
        section.halfDepth *= wholeScale;
        const positive = section.halfWidth * (outSign > 0 ? scale : 1), negative = section.halfWidth * (outSign < 0 ? scale : 1);
        Object.assign(section, { halfWidthPositive: positive, halfWidthNegative: negative });
        sections.push({ section: r, station: section.station, centerNative, outwardLocalSign: outSign, outwardWidthScale: scale, requiredWholeScale: row.requiredWholeScale, wholeSectionScale: wholeScale, halfWidthPositive: positive, halfWidthNegative: negative, halfDepth: section.halfDepth });
    }
    p.needsUpdate = true;
    uv.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const receipt = { scope: "Reference-derived runtime geometry with inferred hidden anatomy.", boundaryNativeYThenBulkLeftX: boundary, measuredFeatherEdgeWitnesses: [[170, 342], [160, 354], [154, 366], [150, 378], [140, 394], [136, 414], [130, 438]], changedVertices: changed.length, sections, fitConflicts, centersFramesStationsUnchanged: true, countsUnchanged: true, carpalReduction: { requiredSection: 64, minimumScale: rows[64].requiredWholeScale, mode: 'One C1 whole-section radius envelope, six sections each side; sections 59 through 69 change both width and depth.' }, limits: ["Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined.", "Interim reference-derived model; hidden anatomy and animation continue to be refined."] };
    m.receipt = { ...m.receipt, sourceContourFit: receipt };
    g.userData.sourceGoldFit = { boundsMin: bounds.min.toArray(), boundsMax: bounds.max.toArray(), receipt };
    if (input?.sourceOccluders?.length) {
        const ownership = buildGoldMaterialOwnership(bounds, g, input.sourceOccluders, m.vertexSection, m.sections);
        g.userData.goldMaterialOwnership = ownership;
        m.receipt.materialOwnership = ownership.receipt;
    }
    else
        m.receipt.materialOwnership = { ready: false, reason: 'Actual active source-Point occluder triangles not supplied; inferred material must not silently fall back to original projected finger/background.' };
    g.userData.intrinsicCage = m.receipt;
    return m;
}
