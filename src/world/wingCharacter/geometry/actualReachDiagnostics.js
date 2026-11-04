import * as T from 'three';
export function refreshActualWingReach(root, w) {
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    for (const h of w.handles) {
        const prefix = h.sign < 0 ? 'left' : 'right';
        const world = h.socket.getWorldPosition(new T.Vector3());
        const local = world.clone().applyMatrix4(inverse);
        for (const [key, value] of [[prefix + 'WorldReach', world], [prefix + 'Reach', local]]) {
            if (!Array.isArray(w.diagnostics[key]))
                throw Error('Missing existing wing reach contract: ' + key);
            w.diagnostics[key].splice(0, 3, ...value.toArray());
        }
    }
}
export function withActualWingReach(root, w) {
    const previous = w.update;
    function update(kind, amount) { const result = previous(kind, amount); refreshActualWingReach(root, w); return result; }
    return { ...w, update, setPose: update };
}
