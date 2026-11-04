export const topGoldBulk = [[168, 350], [176, 341], [184, 334], [188, 332.5], [192, 332.5], [196, 332.5], [200, 333], [204, 335.5], [208, 339.5], [212, 343.5], [216, 348], [220, 354], [226, 365]];
export const leftGoldBulk = [[328, 196], [334, 184], [342, 174], [354, 165], [366, 160], [378, 156], [394, 147], [414, 143], [438, 141], [464, 148], [480, 157], [494, 163], [506, 177], [520, 185]];
export function sourceCurve(rows, x) { if (x <= rows[0][0])
    return rows[0][1]; if (x >= rows.at(-1)[0])
    return rows.at(-1)[1]; let i = 0; while (i < rows.length - 2 && x > rows[i + 1][0])
    i++; const a = rows[i], b = rows[i + 1], previous = rows[Math.max(0, i - 1)], next = rows[Math.min(rows.length - 1, i + 2)], d = b[0] - a[0], u = (x - a[0]) / d, ma = (b[1] - previous[1]) / (b[0] - previous[0]), mb = (next[1] - a[1]) / (next[0] - a[0]); return (2 * u * u * u - 3 * u * u + 1) * a[1] + (u * u * u - 2 * u * u + u) * d * ma + (-2 * u * u * u + 3 * u * u) * b[1] + (u * u * u - u * u) * d * mb; }
export const rightGoldBulk = [[332, 201], [336, 207], [342, 213], [350, 218], [360, 224], [370, 228], [382, 233], [394, 231], [414, 218], [438, 218], [464, 211], [480, 204], [494, 194], [506, 190]];
export function withinSourceGoldBulk(x, y) { return x <= sourceCurve(rightGoldBulk, y) + .03 && y >= sourceCurve(topGoldBulk, x) - .03 && (y < 334 || y > 506 || x >= sourceCurve(leftGoldBulk, y) - .03); }
