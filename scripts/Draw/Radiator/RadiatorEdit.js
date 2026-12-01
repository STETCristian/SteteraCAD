/**
 * SteteraCAD - comanda "Modifică radiator": schimba dimensiunile / tipul /
 * puterea unui radiator deja desenat (pastreaza pozitia si orientarea).
 * Se alege radiatorul cu un clic (sau se selecteaza inainte de comanda).
 *
 * This file is part of SteteraCAD, a fork of QCAD (GPL v3 or later).
 */

include("scripts/EAction.js");
include("scripts/WidgetFactory.js");
include("RadiatorLib.js");

function RadiatorEdit(guiAction) {
    EAction.call(this, guiAction);
    this.entity = undefined;
}

RadiatorEdit.prototype = new EAction();
RadiatorEdit.includeBasePath = includeBasePath;

RadiatorEdit.prototype.beginEvent = function() {
    EAction.prototype.beginEvent.call(this);

    // a single radiator already selected: edit it directly:
    var doc = this.getDocument();
    var ids = doc.querySelectedEntities();
    var found = undefined;
    for (var i=0; i<ids.length; i++) {
        var e = this.getRadiator(doc.queryEntity(ids[i]));
        if (isNull(e)) {
            continue;
        }
        if (!isNull(found) && found.getId()!==e.getId()) {
            found = undefined;
            break;
        }
        found = e;
    }
    if (!isNull(found)) {
        this.edit(found);
        this.terminate();
        return;
    }

    this.getDocumentInterface().setClickMode(RAction.PickEntity);
    this.setCrosshairCursor();
    var tr = "Alegeți radiatorul";
    this.setCommandPrompt(tr);
    this.setLeftMouseTip(tr);
    this.setRightMouseTip(EAction.trCancel);
};

/**
 * \return the radiator block reference for the given entity (block
 * reference itself or one of its attributes), or undefined.
 */
RadiatorEdit.prototype.getRadiator = function(entity) {
    var doc = this.getDocument();
    if (isNull(entity)) {
        return undefined;
    }
    if (isAttributeEntity(entity)) {
        entity = doc.queryEntity(entity.getParentId());
    }
    if (RadiatorLib.isRadiator(doc, entity)) {
        return entity;
    }
    return undefined;
};

RadiatorEdit.prototype.pickEntity = function(event, preview) {
    var doc = this.getDocument();
    var entityId = this.getEntityId(event, preview);
    var entity = this.getRadiator(doc.queryEntity(entityId));

    if (isNull(entity)) {
        this.entity = undefined;
        if (!preview && entityId!==RObject.INVALID_ID) {
            EAction.handleUserWarning("Obiectul ales nu este un radiator SteteraCAD.");
        }
        if (preview) {
            this.updatePreview();
        }
        return;
    }

    this.entity = entity;
    if (preview) {
        this.updatePreview();
        return;
    }

    this.edit(entity);
    this.terminate();
};

RadiatorEdit.prototype.edit = function(entity) {
    var di = this.getDocumentInterface();
    var doc = this.getDocument();
    var v = RadiatorLib.readValues(doc, entity);
    var nv = RadiatorLib.showDialog(v, "Modifică radiator");
    if (isNull(nv)) {
        return;
    }
    RadiatorLib.saveValues(nv);
    di.clearPreview();
    RadiatorLib.replace(di, entity, nv, "Modifică radiator");
};

RadiatorEdit.prototype.getHighlightedEntities = function() {
    var ret = [];
    if (isEntity(this.entity)) {
        ret.push(this.entity.getId());
    }
    return ret;
};
