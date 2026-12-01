/**
 * SteteraCAD - Copy like AutoCAD COPY: base point, then as many target
 * points as needed. Space, Enter or Esc ends the command. No dialog.
 * Select the objects first, then type CO + Space.
 */
include("AcMove.js");

function AcCopy(guiAction) {
    AcMove.call(this, guiAction);
    this.copies = 1;
}

AcCopy.prototype = new AcMove();

AcCopy.prototype.pickCoordinate = function(event, preview) {
    if (this.state!==Translate.State.SettingTargetPoint || preview) {
        Translate.prototype.pickCoordinate.call(this, event, preview);
        return;
    }

    var di = this.getDocumentInterface();
    this.targetPoint = event.getModelPosition();

    // keep the originals selected for the next copy:
    var op = this.getOperation(false, false);
    if (!isNull(op)) {
        di.applyOperation(op);
    }

    // next copy, relative to the same base point:
    di.setRelativeZero(this.referencePoint);
    di.clearPreview();
    di.repaintViews();
};

AcCopy.prototype.escapeEvent = function() {
    this.terminate();
};
