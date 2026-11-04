import * as T from 'three';
export function createPoseFrameCorrection(group, goldRestSource) {
    let parentRest = new T.Quaternion(), captured = false;
    const diagnostics = { rule: "Reference-derived runtime geometry with inferred hidden anatomy.", capturedActualRest: false };
    function apply(phase, parentRestInput) {
        let wing = group.parent;
        while (wing && !wing.isSkinnedMesh)
            wing = wing.parent;
        const sourceRoot = wing?.parent;
        if (sourceRoot)
            sourceRoot.updateWorldMatrix(true, false);
        if (group.parent)
            group.parent.updateWorldMatrix(true, false);
        const rootWorld = sourceRoot ? sourceRoot.getWorldQuaternion(new T.Quaternion()) : new T.Quaternion(), parentWorld = group.parent ? group.parent.getWorldQuaternion(new T.Quaternion()) : new T.Quaternion(), currentParentSource = rootWorld.clone().invert().multiply(parentWorld).normalize();
        if (phase === 0 && sourceRoot && (parentRestInput || !captured)) {
            parentRest.copy(currentParentSource);
            captured = true;
            diagnostics.capturedActualRest = true;
        }
        else if (!captured && parentRestInput)
            parentRest.fromArray(parentRestInput).normalize();
        const correction = goldRestSource.clone().multiply(parentRest.clone().invert()).normalize(), faded = correction.clone().slerp(new T.Quaternion(), phase), desiredSource = phase === 0 ? goldRestSource.clone() : faded.multiply(currentParentSource);
        if (phase === 1)
            group.quaternion.identity();
        else
            group.quaternion.copy(parentWorld.clone().invert().multiply(rootWorld.clone().multiply(desiredSource))).normalize();
        diagnostics.phase = phase;
        diagnostics.parentRestSource = parentRest.toArray();
        diagnostics.actualParentSource = currentParentSource.toArray();
        diagnostics.goldRestSource = goldRestSource.toArray();
        diagnostics.correctionRestSource = correction.toArray();
        diagnostics.desiredSource = desiredSource.toArray();
        diagnostics.endpointFollowsActualParent = phase === 1;
        diagnostics.providedRestResidual = parentRestInput ? new T.Quaternion().fromArray(parentRestInput).normalize().angleTo(parentRest) : null;
        return diagnostics;
    }
    return { apply, diagnostics };
}
