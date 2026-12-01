/**
 * SteteraCAD - comanda "Radiator": insereaza radiatoare parametrice.
 *
 * Pasi:
 *  1. dialog: tip (11/21/22/33...), inaltime H, lungime L, latime in plan D,
 *     putere (optional), eticheta, strat.
 *  2. clic pe perete: punctul de inserare (mijlocul laturii dinspre perete).
 *  3. clic spre camera: orientarea (radiatorul "creste" spre acest punct).
 * Comanda continua pentru urmatorul radiator cu aceleasi dimensiuni;
 * Esc / clic dreapta pentru terminare.
 *
 * This file is part of SteteraCAD, a fork of QCAD (GPL v3 or later).
 */

include("scripts/EAction.js");
include("scripts/WidgetFactory.js");
include("RadiatorLib.js");

function Radiator(guiAction) {
    EAction.call(this, guiAction);
    this.values = undefined;
    this.pos = undefined;
    this.angle = 0.0;
}

Radiator.prototype = new EAction();
Radiator.includeBasePath = includeBasePath;

Radiator.State = {
    SettingPosition : 0,
    SettingDirection : 1
};

Radiator.prototype.beginEvent = function() {
    EAction.prototype.beginEvent.call(this);

    var v = RadiatorLib.showDialog(RadiatorLib.loadValues(), "Radiator");
    if (isNull(v)) {
        this.terminate();
        return;
    }
    RadiatorLib.saveValues(v);
    this.values = v;

    this.setState(Radiator.State.SettingPosition);
};

Radiator.prototype.setState = function(state) {
    EAction.prototype.setState.call(this, state);

    this.getDocumentInterface().setClickMode(RAction.PickCoordinate);
    this.setCrosshairCursor();

    var tr;
    switch (this.state) {
    case Radiator.State.SettingPosition:
        tr = "Punct pe perete (mijlocul radiatorului)";
        this.setCommandPrompt(tr);
        this.setLeftMouseTip(tr);
        this.setRightMouseTip(EAction.trCancel);
        break;
    case Radiator.State.SettingDirection:
        tr = "Direcția spre cameră";
        this.setCommandPrompt(tr);
        this.setLeftMouseTip(tr);
        this.setRightMouseTip(EAction.trBack);
        break;
    }

    EAction.showSnapTools();
    this.simulateMouseMoveEvent();
};

Radiator.prototype.escapeEvent = function() {
    switch (this.state) {
    case Radiator.State.SettingPosition:
        EAction.prototype.escapeEvent.call(this);
        break;
    case Radiator.State.SettingDirection:
        this.setState(Radiator.State.SettingPosition);
        break;
    }
};

Radiator.prototype.pickCoordinate = function(event, preview) {
    var di = this.getDocumentInterface();
    var doc = this.getDocument();
    var p = event.getModelPosition();

    switch (this.state) {
    case Radiator.State.SettingPosition:
        if (preview) {
            di.previewOperation(RadiatorLib.getPreviewOperation(doc, this.values, p, this.angle));
        }
        else {
            this.pos = p;
            di.setRelativeZero(p);
            this.setState(Radiator.State.SettingDirection);
        }
        break;

    case Radiator.State.SettingDirection:
        if (p.getDistanceTo(this.pos) > RS.PointTolerance) {
            this.angle = RMath.getNormalizedAngle(this.pos.getAngleTo(p) - Math.PI/2);
        }
        if (preview) {
            di.previewOperation(RadiatorLib.getPreviewOperation(doc, this.values, this.pos, this.angle));
        }
        else {
            var title = "Radiator";
            doc.startTransactionGroup();
            var layerId = RadiatorLib.ensureLayer(di, this.values.layer, title);
            RadiatorLib.insert(di, this.values, this.pos, this.angle, layerId, title);
            di.setRelativeZero(this.pos);
            this.setState(Radiator.State.SettingPosition);
        }
        break;
    }
};
