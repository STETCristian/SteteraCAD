/**
 * SteteraCAD - radiatoare parametrice (inlocuitor pentru blocurile dinamice AutoCAD).
 *
 * Un radiator este un bloc obisnuit (compatibil DWG/DXF), cu numele
 *   RAD_<tip>_<H>x<L>_D<D>     (ex. RAD_22_600x1000_D100)
 * si cu atribute:
 *   TIP, H, L, D, P   (valorile brute, ascunse)
 *   ETICHETA, PUTERE  (textele afisate langa radiator)
 * Toate valorile sunt in milimetri; in desen se convertesc in unitatea desenului.
 *
 * Geometrie (in coordonatele blocului):
 *  - punctul de inserare = mijlocul laturii dinspre perete,
 *  - lungimea L de-a lungul axei X, latimea D spre camera (axa +Y),
 *  - linii interioare dupa numarul de panouri (prima cifra a tipului).
 *
 * This file is part of SteteraCAD, a fork of QCAD (GPL v3 or later).
 */

function RadiatorLib() {
}

RadiatorLib.includeBasePath = includeBasePath;
RadiatorLib.settingsGroup = "SteteraCAD/Radiator";
RadiatorLib.blockPrefix = "RAD_";

/**
 * Latimea (adancimea) tipica in plan, in mm, pentru tipurile uzuale.
 */
RadiatorLib.typeDepths = {
    "10": 47, "11": 63, "20": 66, "21": 77, "22": 100, "33": 155
};

RadiatorLib.types = ["11", "21", "22", "33", "10", "20"];
RadiatorLib.heights = ["300", "400", "450", "500", "600", "900"];
RadiatorLib.lengths = ["400", "500", "600", "700", "800", "900", "1000", "1100", "1200",
                       "1400", "1600", "1800", "2000", "2200", "2400", "2600", "3000"];

/**
 * Parses a number typed by the user (accepts "," as decimal separator).
 */
RadiatorLib.parseNumber = function(str) {
    if (isNull(str)) {
        return NaN;
    }
    var s = ("" + str).trim().replace(",", ".");
    if (s.length===0) {
        return NaN;
    }
    return parseFloat(s);
};

/**
 * Formats a number without useless decimals.
 */
RadiatorLib.fmt = function(v) {
    if (!isNumber(v)) {
        return "";
    }
    var r = Math.round(v * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 1.0e-9) {
        return "" + Math.round(r);
    }
    return ("" + r);
};

RadiatorLib.getDefaultDepth = function(type) {
    var d = RadiatorLib.typeDepths["" + type];
    if (isNull(d)) {
        return 100;
    }
    return d;
};

/**
 * Number of panels (first digit of type, 1..3).
 */
RadiatorLib.getPanelCount = function(type) {
    var n = parseInt(("" + type).substring(0, 1), 10);
    if (isNaN(n) || n<1) {
        return 1;
    }
    return Math.min(n, 3);
};

/**
 * Last used values (or defaults).
 */
RadiatorLib.loadValues = function() {
    var g = RadiatorLib.settingsGroup;
    var v = {};
    v.type = RSettings.getStringValue(g + "/Type", "22");
    v.height = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/Height", "600"));
    v.length = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/Length", "1000"));
    v.depth = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/Depth", "100"));
    v.power = RSettings.getStringValue(g + "/Power", "");
    v.textHeight = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/TextHeight", "150"));
    v.showLabel = RSettings.getBoolValue(g + "/ShowLabel", true);
    v.layer = RSettings.getStringValue(g + "/Layer", "Radiatoare");
    return v;
};

RadiatorLib.saveValues = function(v) {
    var g = RadiatorLib.settingsGroup;
    RSettings.setValue(g + "/Type", "" + v.type);
    RSettings.setValue(g + "/Height", RadiatorLib.fmt(v.height));
    RSettings.setValue(g + "/Length", RadiatorLib.fmt(v.length));
    RSettings.setValue(g + "/Depth", RadiatorLib.fmt(v.depth));
    RSettings.setValue(g + "/Power", "" + v.power);
    RSettings.setValue(g + "/TextHeight", RadiatorLib.fmt(v.textHeight));
    RSettings.setValue(g + "/ShowLabel", v.showLabel===true);
    RSettings.setValue(g + "/Layer", "" + v.layer);
};

/**
 * Shows the radiator dialog.
 *
 * \param values initial values
 * \param title dialog title
 * \return the values chosen by the user or undefined if canceled.
 */
RadiatorLib.showDialog = function(values, title) {
    var i;
    var dialog = WidgetFactory.createDialog(RadiatorLib.includeBasePath, "RadiatorDialog.ui", EAction.getMainWindow());
    if (!isNull(title)) {
        dialog.windowTitle = title;
    }

    var cbType = dialog.findChild("Type");
    var cbHeight = dialog.findChild("Height");
    var cbLength = dialog.findChild("Length");
    var leDepth = dialog.findChild("Depth");
    var lePower = dialog.findChild("Power");
    var leTextHeight = dialog.findChild("TextHeight");
    var chShowLabel = dialog.findChild("ShowLabel");
    var leLayer = dialog.findChild("Layer");
    var lMessage = dialog.findChild("Message");

    for (i=0; i<RadiatorLib.types.length; i++) {
        cbType.addItem(RadiatorLib.types[i]);
    }
    for (i=0; i<RadiatorLib.heights.length; i++) {
        cbHeight.addItem(RadiatorLib.heights[i]);
    }
    for (i=0; i<RadiatorLib.lengths.length; i++) {
        cbLength.addItem(RadiatorLib.lengths[i]);
    }

    cbType.setEditText("" + values.type);
    cbHeight.setEditText(RadiatorLib.fmt(values.height));
    cbLength.setEditText(RadiatorLib.fmt(values.length));
    leDepth.text = RadiatorLib.fmt(values.depth);
    lePower.text = "" + values.power;
    leTextHeight.text = RadiatorLib.fmt(values.textHeight);
    chShowLabel.checked = (values.showLabel===true);
    leLayer.text = "" + values.layer;
    lMessage.text = "";

    // changing the type sets the typical depth for that type:
    cbType.editTextChanged.connect(function(text) {
        var d = RadiatorLib.typeDepths[("" + text).trim()];
        if (!isNull(d)) {
            leDepth.text = "" + d;
        }
    });

    var ret = undefined;
    while (true) {
        if (!dialog.exec()) {
            ret = undefined;
            break;
        }

        var v = {};
        v.type = ("" + cbType.currentText).trim();
        v.height = RadiatorLib.parseNumber(cbHeight.currentText);
        v.length = RadiatorLib.parseNumber(cbLength.currentText);
        v.depth = RadiatorLib.parseNumber(leDepth.text);
        v.power = ("" + lePower.text).trim();
        v.textHeight = RadiatorLib.parseNumber(leTextHeight.text);
        v.showLabel = (chShowLabel.checked===true);
        v.layer = ("" + leLayer.text).trim();

        var err = undefined;
        if (v.type.length===0 || !/^[A-Za-z0-9\-]+$/.test(v.type)) {
            err = "Tipul radiatorului trebuie să conțină doar litere și cifre (ex. 22).";
        }
        else if (!isNumberGreaterZero(v.height)) {
            err = "Înălțimea H trebuie să fie un număr mai mare decât 0.";
        }
        else if (!isNumberGreaterZero(v.length)) {
            err = "Lungimea L trebuie să fie un număr mai mare decât 0.";
        }
        else if (!isNumberGreaterZero(v.depth)) {
            err = "Lățimea în plan D trebuie să fie un număr mai mare decât 0.";
        }
        else if (v.power.length>0 && isNaN(RadiatorLib.parseNumber(v.power))) {
            err = "Puterea trebuie să fie un număr (W) sau să rămână goală.";
        }
        else if (!isNumberGreaterZero(v.textHeight)) {
            err = "Înălțimea textului trebuie să fie un număr mai mare decât 0.";
        }

        if (!isNull(err)) {
            lMessage.text = "<font color='red'>" + err + "</font>";
            continue;
        }

        if (v.power.length>0) {
            v.power = RadiatorLib.fmt(RadiatorLib.parseNumber(v.power));
        }
        ret = v;
        break;
    }

    destrDialog(dialog);
    EAction.activateMainWindow();
    return ret;
};

RadiatorLib.getBlockName = function(v) {
    return RadiatorLib.blockPrefix + v.type + "_" + RadiatorLib.fmt(v.height) + "x" + RadiatorLib.fmt(v.length)
            + "_D" + RadiatorLib.fmt(v.depth);
};

RadiatorLib.getLabelText = function(v) {
    return "R" + v.type + " " + RadiatorLib.fmt(v.height) + "x" + RadiatorLib.fmt(v.length);
};

RadiatorLib.getPowerText = function(v) {
    if (isNull(v.power) || ("" + v.power).length===0) {
        return "";
    }
    return v.power + " W";
};

/**
 * Factor to convert mm into the unit of the given document.
 */
RadiatorLib.getUnitFactor = function(doc) {
    var unit = doc.getUnit();
    if (unit===RS.None) {
        return 1.0;
    }
    return RUnit.convert(1.0, RS.Millimeter, unit);
};

/**
 * \return Array of shapes of the radiator body in block coordinates
 * (already converted to drawing units).
 */
RadiatorLib.getBodyShapes = function(doc, v) {
    var f = RadiatorLib.getUnitFactor(doc);
    var l2 = v.length * f / 2;
    var d = v.depth * f;
    var ret = [];

    var pl = new RPolyline();
    pl.appendVertex(new RVector(-l2, 0));
    pl.appendVertex(new RVector(l2, 0));
    pl.appendVertex(new RVector(l2, d));
    pl.appendVertex(new RVector(-l2, d));
    pl.setClosed(true);
    ret.push(pl);

    var n = RadiatorLib.getPanelCount(v.type);
    for (var i=1; i<n; i++) {
        var y = d * i / n;
        ret.push(new RLine(new RVector(-l2, y), new RVector(l2, y)));
    }
    return ret;
};

/**
 * True if a text with the given angle would be upside down.
 */
RadiatorLib.isUpsideDown = function(angle) {
    var a = RMath.getNormalizedAngle(angle);
    var eps = 1.0e-6;
    return a > Math.PI/2 + eps && a <= Math.PI*3/2 + eps;
};

/**
 * Text definitions: [tag, text, visible, position in block coordinates].
 *
 * \param flipped true if the radiator is rotated so that texts have to be
 *  turned by 180 degrees (order of visible lines is reversed then).
 */
RadiatorLib.getTextDefinitions = function(doc, v, flipped) {
    var f = RadiatorLib.getUnitFactor(doc);
    var d = v.depth * f;
    var th = v.textHeight * f;
    var gap = th * 0.6;
    var spacing = th * 1.6;

    var label = RadiatorLib.getLabelText(v);
    var power = RadiatorLib.getPowerText(v);

    // visible lines from top to bottom (as seen in block coordinates):
    var lines = [];
    if (v.showLabel) {
        lines.push("ETICHETA");
        if (power.length>0) {
            lines.push("PUTERE");
        }
    }

    var posOf = function(tag) {
        var k = lines.indexOf(tag);
        if (k<0) {
            return new RVector(0, d/2);
        }
        var row = flipped ? k : (lines.length - 1 - k);
        return new RVector(0, d + gap + row * spacing + th/2);
    };

    return [
        ["TIP", "" + v.type, false, new RVector(0, d/2)],
        ["H", RadiatorLib.fmt(v.height), false, new RVector(0, d/2)],
        ["L", RadiatorLib.fmt(v.length), false, new RVector(0, d/2)],
        ["D", RadiatorLib.fmt(v.depth), false, new RVector(0, d/2)],
        ["P", "" + v.power, false, new RVector(0, d/2)],
        ["ETICHETA", label, lines.indexOf("ETICHETA")>=0, posOf("ETICHETA")],
        ["PUTERE", power, lines.indexOf("PUTERE")>=0, posOf("PUTERE")]
    ];
};

RadiatorLib.createTextData = function(doc, v, text, pos) {
    var f = RadiatorLib.getUnitFactor(doc);
    return new RTextData(
        pos, pos,
        v.textHeight * f,
        0.0,
        RS.VAlignMiddle,
        RS.HAlignCenter,
        RS.LeftToRight,
        RS.Exact,
        1.0,
        text,
        "Arial Narrow",
        false, false,
        0.0,
        true
    );
};

RadiatorLib.setByBlock = function(doc, e) {
    e.setLayerId(doc.getLayer0Id());
    e.setColor(new RColor(RColor.ByBlock));
    e.setLinetypeId(doc.getLinetypeByBlockId());
    e.setLineweight(RLineweight.WeightByBlock);
};

/**
 * Makes sure that the radiator block for the given values exists.
 *
 * \return block ID
 */
RadiatorLib.ensureBlock = function(di, v, title) {
    var doc = di.getDocument();
    var name = RadiatorLib.getBlockName(v);
    if (doc.hasBlock(name)) {
        return doc.getBlockId(name);
    }

    var block = new RBlock(doc, name, new RVector(0,0));
    var op = new RAddObjectsOperation();
    op.setTransactionGroup(doc.getTransactionGroup());
    op.setText(title);
    op.addObject(block, false);
    var blockId = doc.getStorage().getMaxObjectId();

    var i, e;
    var shapes = RadiatorLib.getBodyShapes(doc, v);
    for (i=0; i<shapes.length; i++) {
        e = shapeToEntity(doc, shapes[i]);
        if (isNull(e)) {
            continue;
        }
        e.setBlockId(blockId);
        RadiatorLib.setByBlock(doc, e);
        op.addObject(e, false);
    }

    var defs = RadiatorLib.getTextDefinitions(doc, v, false);
    for (i=0; i<defs.length; i++) {
        var def = defs[i];
        var td = RadiatorLib.createTextData(doc, v, def[1], def[3]);
        var ad = new RAttributeDefinitionData(td, def[0], def[0]);
        e = new RAttributeDefinitionEntity(doc, ad);
        e.setInvisible(!def[2]);
        e.setBlockId(blockId);
        RadiatorLib.setByBlock(doc, e);
        op.addObject(e, false);
    }

    di.applyOperation(op);
    return doc.getBlockId(name);
};

/**
 * Makes sure that the layer exists. \return layer ID or INVALID_ID.
 */
RadiatorLib.ensureLayer = function(di, layerName, title) {
    var doc = di.getDocument();
    if (isNull(layerName) || layerName.length===0) {
        return doc.getCurrentLayerId();
    }
    if (doc.hasLayer(layerName)) {
        return doc.getLayerId(layerName);
    }
    var layer = new RLayer(doc, layerName, false, false, new RColor("red"),
                           doc.getLinetypeId("CONTINUOUS"), RLineweight.Weight025, false);
    var op = new RAddObjectOperation(layer, title, false);
    op.setTransactionGroup(doc.getTransactionGroup());
    di.applyOperation(op);
    return doc.getLayerId(layerName);
};

/**
 * Builds the entities shown in the preview (plain entities in model space).
 */
RadiatorLib.getPreviewOperation = function(doc, v, pos, angle) {
    var i, e;
    var op = new RAddObjectsOperation();
    var shapes = RadiatorLib.getBodyShapes(doc, v);
    for (i=0; i<shapes.length; i++) {
        shapes[i].rotate(angle, new RVector(0,0));
        shapes[i].move(pos);
        e = shapeToEntity(doc, shapes[i]);
        if (!isNull(e)) {
            op.addObject(e);
        }
    }
    var flipped = RadiatorLib.isUpsideDown(angle);
    var defs = RadiatorLib.getTextDefinitions(doc, v, flipped);
    for (i=0; i<defs.length; i++) {
        if (!defs[i][2] || defs[i][1].length===0) {
            continue;
        }
        var p = new RVector(defs[i][3].x, defs[i][3].y);
        p = p.rotate(angle);
        p = new RVector(p.x + pos.x, p.y + pos.y);
        var td = RadiatorLib.createTextData(doc, v, defs[i][1], p);
        td.setAngle(flipped ? angle + Math.PI : angle);
        op.addObject(new RTextEntity(doc, td));
    }
    return op;
};

/**
 * Inserts a radiator (block reference with attributes).
 *
 * \param layerId layer for the block reference (and attributes)
 * \return ID of the new block reference
 */
RadiatorLib.insert = function(di, v, pos, angle, layerId, title) {
    var doc = di.getDocument();
    var blockId = RadiatorLib.ensureBlock(di, v, title);

    var ref = new RBlockReferenceEntity(doc,
        new RBlockReferenceData(blockId, pos, new RVector(1,1,1), angle));
    ref.setLayerId(layerId);
    ref.setColor(new RColor(RColor.ByLayer));
    ref.setLinetypeId(doc.getLinetypeByLayerId());
    ref.setLineweight(RLineweight.WeightByLayer);

    var op = new RAddObjectsOperation();
    op.setTransactionGroup(doc.getTransactionGroup());
    op.setText(title);
    var refId = doc.getStorage().getMaxObjectId();
    op.addObject(ref, false);

    var flipped = RadiatorLib.isUpsideDown(angle);
    var defs = RadiatorLib.getTextDefinitions(doc, v, flipped);
    for (var i=0; i<defs.length; i++) {
        var def = defs[i];
        var td = RadiatorLib.createTextData(doc, v, def[1], def[3]);
        var att = new RAttributeEntity(doc, new RAttributeData(td, refId, def[0]));
        att.setBlockId(doc.getCurrentBlockId());
        ref.applyTransformationTo(att);
        if (flipped) {
            att.rotate(Math.PI, att.getAlignmentPoint());
        }
        att.setInvisible(!def[2]);
        att.setLayerId(layerId);
        att.setColor(new RColor(RColor.ByLayer));
        att.setLinetypeId(doc.getLinetypeByLayerId());
        att.setLineweight(RLineweight.WeightByLayer);
        op.addObject(att, false);
    }

    di.applyOperation(op);
    return refId;
};

/**
 * \return true if the given entity is a SteteraCAD radiator.
 */
RadiatorLib.isRadiator = function(doc, entity) {
    if (!isBlockReferenceEntity(entity)) {
        return false;
    }
    var name = entity.getReferencedBlockName();
    return !isNull(name) && name.indexOf(RadiatorLib.blockPrefix)===0;
};

/**
 * Reads the values of an existing radiator (from its attributes, or from
 * the block name if attributes are missing).
 */
RadiatorLib.readValues = function(doc, ref) {
    var v = RadiatorLib.loadValues();
    var name = ref.getReferencedBlockName();
    var m = /^RAD_([A-Za-z0-9\-]+)_([0-9.]+)x([0-9.]+)_D([0-9.]+)$/.exec(name);
    if (!isNull(m)) {
        v.type = m[1];
        v.height = parseFloat(m[2]);
        v.length = parseFloat(m[3]);
        v.depth = parseFloat(m[4]);
    }
    v.power = "";
    v.showLabel = false;

    var f = RadiatorLib.getUnitFactor(doc);
    var ids = doc.queryChildEntities(ref.getId(), RS.EntityAttribute);
    for (var i=0; i<ids.length; i++) {
        var att = doc.queryEntityDirect(ids[i]);
        if (!isAttributeEntity(att)) {
            continue;
        }
        var tag = att.getTag();
        var text = att.getPlainText();
        if (tag==="TIP" && text.length>0) {
            v.type = text;
        }
        else if (tag==="H" && isNumberGreaterZero(RadiatorLib.parseNumber(text))) {
            v.height = RadiatorLib.parseNumber(text);
        }
        else if (tag==="L" && isNumberGreaterZero(RadiatorLib.parseNumber(text))) {
            v.length = RadiatorLib.parseNumber(text);
        }
        else if (tag==="D" && isNumberGreaterZero(RadiatorLib.parseNumber(text))) {
            v.depth = RadiatorLib.parseNumber(text);
        }
        else if (tag==="P") {
            v.power = text;
        }
        else if (tag==="ETICHETA") {
            v.showLabel = !att.isInvisible();
            if (f>0) {
                v.textHeight = att.getTextHeight() / f;
            }
        }
    }

    var layer = doc.queryLayerDirect(ref.getLayerId());
    if (!isNull(layer)) {
        v.layer = layer.getName();
    }
    return v;
};

/**
 * Replaces an existing radiator with one with new values (same position,
 * same rotation).
 */
RadiatorLib.replace = function(di, ref, v, title) {
    var doc = di.getDocument();
    doc.startTransactionGroup();

    var pos = ref.getPosition();
    var angle = ref.getRotation();
    var layerId = RadiatorLib.ensureLayer(di, v.layer, title);

    var op = new RDeleteObjectsOperation();
    op.setTransactionGroup(doc.getTransactionGroup());
    op.setText(title);
    op.deleteObject(ref);
    di.applyOperation(op);

    return RadiatorLib.insert(di, v, pos, angle, layerId, title);
};
