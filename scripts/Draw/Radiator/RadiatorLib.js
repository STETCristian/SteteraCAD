/**
 * SteteraCAD - radiatoare parametrice (inlocuitor pentru blocurile dinamice AutoCAD).
 *
 * Un radiator este un bloc obisnuit (compatibil DWG/DXF), cu numele
 *   RAD_<tip>_<H>x<L>_D<D>     (ex. RAD_22_600x1000_D100)
 * si cu atribute:
 *   TIP, H, L, D, P, V (valorile brute, ascunse; V = racord robinet)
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
    "10": 50, "11": 50, "20": 100, "21": 100, "22": 100, "33": 150,
    "10K": 50, "11K": 50, "20K": 100, "21K": 100, "22K": 100, "33K": 150
};

RadiatorLib.types = ["22K", "33K", "11K", "21K", "22", "33", "11", "21"];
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
    var d = RadiatorLib.typeDepths[("" + type).toUpperCase()];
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
    v.type = RSettings.getStringValue(g + "/Type", "22K");
    v.height = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/Height", "600"));
    v.length = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/Length", "1000"));
    v.depth = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/Depth", "100"));
    v.power = RSettings.getStringValue(g + "/Power", "");
    v.valve = RSettings.getStringValue(g + "/Valve", "½\"");
    v.textHeight = RadiatorLib.parseNumber(RSettings.getStringValue(g + "/TextHeight", "200"));
    v.showLabel = RSettings.getBoolValue(g + "/ShowLabel", true);
    v.layer = RSettings.getStringValue(g + "/Layer", "INC_ELEM");
    return v;
};

RadiatorLib.saveValues = function(v) {
    var g = RadiatorLib.settingsGroup;
    RSettings.setValue(g + "/Type", "" + v.type);
    RSettings.setValue(g + "/Height", RadiatorLib.fmt(v.height));
    RSettings.setValue(g + "/Length", RadiatorLib.fmt(v.length));
    RSettings.setValue(g + "/Depth", RadiatorLib.fmt(v.depth));
    RSettings.setValue(g + "/Power", "" + v.power);
    RSettings.setValue(g + "/Valve", "" + v.valve);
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
    var leValve = dialog.findChild("Valve");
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
    leValve.text = isNull(values.valve) ? "" : ("" + values.valve);
    leTextHeight.text = RadiatorLib.fmt(values.textHeight);
    chShowLabel.checked = (values.showLabel===true);
    leLayer.text = "" + values.layer;
    lMessage.text = "";

    // changing the type sets the typical depth for that type:
    cbType.editTextChanged.connect(function(text) {
        var d = RadiatorLib.typeDepths[("" + text).trim().toUpperCase()];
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
        v.valve = ("" + leValve.text).trim();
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

/**
 * Line 1 of the label, as in the existing drawings: "22K×600×1000".
 */
RadiatorLib.getLabelText = function(v) {
    return v.type + "×" + RadiatorLib.fmt(v.height) + "×" + RadiatorLib.fmt(v.length);
};

/**
 * Line 2 of the label: "Q=958W; V=½"" (xxx if the power is not known yet).
 */
RadiatorLib.getPowerText = function(v) {
    var p = (isNull(v.power) || ("" + v.power).length===0) ? "xxx" : ("" + v.power);
    var ret = "Q=" + p + "W";
    if (!isNull(v.valve) && ("" + v.valve).length>0) {
        ret += "; V=" + v.valve;
    }
    return ret;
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
    return [RadiatorLib.getOutline(doc, v)].concat(RadiatorLib.getConnectionShapes(doc, v));
};

/**
 * \return Entities of the radiator body in block coordinates:
 * outline (color 7), solid fill (ByBlock), connection circles (color 7, 0.09).
 */
RadiatorLib.getBodyEntities = function(doc, v) {
    var ret = [];
    var white = RColor.createFromCadIndex(7);

    var outline = shapeToEntity(doc, RadiatorLib.getOutline(doc, v));
    RadiatorLib.setByBlock(doc, outline);
    outline.setColor(white);
    ret.push(outline);

    var hatch = RadiatorLib.createHatch(doc, v);
    RadiatorLib.setByBlock(doc, hatch);
    ret.push(hatch);

    var circles = RadiatorLib.getConnectionShapes(doc, v);
    for (var i=0; i<circles.length; i++) {
        var c = shapeToEntity(doc, circles[i]);
        RadiatorLib.setByBlock(doc, c);
        c.setColor(white);
        c.setLineweight(RLineweight.Weight009);
        ret.push(c);
    }
    return ret;
};

/**
 * Body outline: rectangle L x D, wall side plain, room side with
 * 30 mm chamfers (as block Rad.PANOU in the existing drawings).
 */
RadiatorLib.getOutline = function(doc, v) {
    var f = RadiatorLib.getUnitFactor(doc);
    var l2 = v.length * f / 2;
    var d = v.depth * f;
    var c = Math.min(30 * f, d / 3, l2 / 3);
    var pl = new RPolyline();
    pl.appendVertex(new RVector(-l2, 0));
    pl.appendVertex(new RVector(l2, 0));
    pl.appendVertex(new RVector(l2, d - c));
    pl.appendVertex(new RVector(l2 - c, d));
    pl.appendVertex(new RVector(-l2 + c, d));
    pl.appendVertex(new RVector(-l2, d - c));
    pl.setClosed(true);
    return pl;
};

/**
 * Connection points: circles Ø30, 100 mm past each end.
 */
RadiatorLib.getConnectionShapes = function(doc, v) {
    var f = RadiatorLib.getUnitFactor(doc);
    var x = v.length * f / 2 + 100 * f;
    var y = v.depth * f / 2;
    var r = 15 * f;
    return [
        new RCircle(new RVector(-x, y), r),
        new RCircle(new RVector(x, y), r)
    ];
};

RadiatorLib.createHatch = function(doc, v) {
    var hd = new RHatchData();
    hd.setDocument(doc);
    hd.setSolid(true);
    hd.setPatternName("SOLID");
    hd.newLoop();
    hd.addBoundary(RadiatorLib.getOutline(doc, v));
    return new RHatchEntity(doc, hd);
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
    var gap = th * 1.3;
    var spacing = th * 1.6;

    var label = RadiatorLib.getLabelText(v);
    var power = RadiatorLib.getPowerText(v);

    // visible lines from top to bottom (as seen in block coordinates):
    var lines = [];
    if (v.showLabel) {
        lines.push("ETICHETA");
        lines.push("PUTERE");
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
        ["V", isNull(v.valve) ? "" : ("" + v.valve), false, new RVector(0, d/2)],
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
    var entities = RadiatorLib.getBodyEntities(doc, v);
    for (i=0; i<entities.length; i++) {
        e = entities[i];
        e.setBlockId(blockId);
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
    var layer = new RLayer(doc, layerName, false, false, RColor.createFromCadIndex(182),
                           doc.getLinetypeId("CONTINUOUS"), RLineweight.Weight018, false);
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
    var hatch = RadiatorLib.createHatch(doc, v);
    hatch.rotate(angle, new RVector(0,0));
    hatch.move(pos);
    op.addObject(hatch);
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
        else if (tag==="V") {
            v.valve = text;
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
