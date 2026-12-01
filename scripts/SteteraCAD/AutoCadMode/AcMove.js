/**
 * SteteraCAD - Move like AutoCAD MOVE: base point, second point, done.
 * No dialog. Select the objects first, then type M + Space.
 */
include("scripts/Modify/Translate/Translate.js");

function AcMove(guiAction) {
    Transform.call(this, guiAction);

    this.referencePoint = undefined;
    this.targetPoint = undefined;
    this.useDialog = false;
    this.copies = 0;
}

AcMove.prototype = new Translate();

AcMove.prototype.beginEvent = function() {
    Transform.prototype.beginEvent.call(this);

    var di = this.getDocumentInterface();
    if (!di.hasSelection()) {
        EAction.handleUserWarning("Selectați întâi obiectele, apoi dați comanda.");
        this.terminate();
        return;
    }

    this.setState(Translate.State.SettingReferencePoint);
};

AcMove.prototype.initState = function(state) {
    Translate.prototype.initState.call(this, state);
    if (this.state===Translate.State.SettingReferencePoint) {
        this.setCommandPrompt("Punct de bază");
        this.setLeftMouseTip("Punct de bază");
    }
    else if (this.state===Translate.State.SettingTargetPoint) {
        this.setCommandPrompt("Al doilea punct");
        this.setLeftMouseTip("Al doilea punct");
    }
};
