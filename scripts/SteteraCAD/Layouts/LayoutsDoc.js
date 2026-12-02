/**
 * Copyright (c) 2026 SteteraCAD contributors.
 *
 * This file is part of SteteraCAD, a fork of QCAD Community Edition.
 *
 * SteteraCAD is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * SteteraCAD is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 */

/**
 * Model / Layout support: document level.
 *
 * A layout is a block named *Paper_Space, *Paper_Space0, ... (as read by the
 * built-in DXF importer). Its name, tab order and page setup are stored as
 * custom properties of that block (title "SteteraCAD"), its viewports as
 * RViewportEntity entities in the block (the QCAD core draws the model
 * through them, clipped and at scale).
 */
include("LayoutsDxf.js");

if (typeof(LayoutsDoc)==="undefined") {
    var LayoutsDoc = {};

    /** Layouts read from DXF files, waiting to be applied: file name -> layouts */
    LayoutsDoc.pending = {};
}

LayoutsDoc.setLatin1 = function(ts) {
    if (RSettings.getQtVersion() >= 0x060000) {
        ts.setEncoding(QStringConverter.Latin1);
    }
    else {
        ts.setCodec("ISO-8859-1");
    }
};

/**
 * Reads a text file byte by byte (Latin-1, see LayoutsDxf).
 */
LayoutsDoc.readTextFileLatin1 = function(fileName) {
    var file = new QFile(fileName);
    if (!file.open(makeQIODeviceOpenMode(QIODevice.ReadOnly))) {
        return undefined;
    }
    var ts = new QTextStream(file);
    LayoutsDoc.setLatin1(ts);
    var ret = ts.readAll();
    file.close();
    return ret;
};

LayoutsDoc.writeTextFileLatin1 = function(fileName, str) {
    var file = new QFile(fileName);
    if (!file.open(makeQIODeviceOpenMode(QIODevice.WriteOnly, QIODevice.Truncate))) {
        return false;
    }
    var ts = new QTextStream(file);
    LayoutsDoc.setLatin1(ts);
    ts.writeString(str);
    ts.flush();
    file.close();
    return true;
};

LayoutsDoc.isLayoutBlockName = function(name) {
    return !isNull(name) && name.toLowerCase().indexOf("*paper_space")===0;
};

LayoutsDoc.getProperty = function(obj, key, def) {
    var v = obj.getCustomProperty(LayoutsDxf.propertyTitle, key, def);
    if (isNull(v)) {
        return def;
    }
    return v;
};

/**
 * \return true if layout names were already read for the given document.
 */
LayoutsDoc.hasNamedLayouts = function(doc) {
    var names = doc.getBlockNames();
    for (var i=0; i<names.length; i++) {
        if (!LayoutsDoc.isLayoutBlockName(names[i])) {
            continue;
        }
        var block = doc.queryBlock(names[i]);
        if (!isNull(block) && ("" + LayoutsDoc.getProperty(block, "LayoutName", "")).length>0) {
            return true;
        }
    }
    return false;
};

/**
 * \return Layouts of the given document in tab order:
 * [{ name, blockName, blockId, data }]
 * data: { plot, layout, limMin, limMax, main } (see LayoutsDxf.readLayouts)
 * or undefined.
 */
LayoutsDoc.getLayouts = function(doc) {
    var ret = [];
    var names = doc.getBlockNames();
    var i;
    var hasNamed = false;
    for (i=0; i<names.length; i++) {
        var blockName = names[i];
        if (!LayoutsDoc.isLayoutBlockName(blockName)) {
            continue;
        }
        var block = doc.queryBlock(blockName);
        if (isNull(block)) {
            continue;
        }
        var name = "" + LayoutsDoc.getProperty(block, "LayoutName", "");
        var tab = parseInt(LayoutsDoc.getProperty(block, "LayoutTab", "0"), 10);
        var data = undefined;
        var json = "" + LayoutsDoc.getProperty(block, "LayoutData", "");
        if (json.length>0) {
            try {
                data = JSON.parse(json);
            } catch (e) {
                data = undefined;
            }
        }
        if (name.length>0) {
            hasNamed = true;
        }
        ret.push({ name: name, blockName: blockName, blockId: block.getId(),
                   tab: isNaN(tab) ? 0 : tab, data: data,
                   empty: !doc.hasBlockEntities(block.getId()) });
    }

    // layouts without name (e.g. new drawing): only *Paper_Space or
    // layouts with content:
    var filtered = [];
    for (i=0; i<ret.length; i++) {
        var l = ret[i];
        if (l.name.length===0) {
            if (l.blockName.toLowerCase()==="*paper_space") {
                if (hasNamed && l.empty) {
                    continue;
                }
                l.name = "Layout1";
                l.tab = 1;
            }
            else if (l.empty) {
                continue;
            }
            else {
                l.name = l.blockName.substring(1);
                l.tab = 1000 + i;
            }
        }
        filtered.push(l);
    }
    filtered.sort(function(a, b) {
        if (a.tab!==b.tab) {
            return a.tab - b.tab;
        }
        return a.blockName < b.blockName ? -1 : 1;
    });
    return filtered;
};

/**
 * Reads the layouts of the given DXF file and remembers them for
 * the drawing with the given file name (applied after the import).
 */
LayoutsDoc.readFromDxfFile = function(dxfFile, forFileName) {
    try {
        var text = LayoutsDoc.readTextFileLatin1(dxfFile);
        if (isNull(text) || text.length===0) {
            return;
        }
        var layouts = LayoutsDxf.readLayouts(text);
        if (layouts.length>0) {
            LayoutsDoc.pending[forFileName] = layouts;
        }
        qDebug("SteteraCAD Layouts: " + layouts.length + " layouts in " + forFileName);
    } catch (e) {
        qWarning("SteteraCAD Layouts: cannot read layouts: " + e);
    }
};

LayoutsDoc.takePending = function(fileName) {
    var ret = LayoutsDoc.pending[fileName];
    delete LayoutsDoc.pending[fileName];
    return ret;
};

/**
 * Creates a viewport entity from a viewport read by LayoutsDxf.
 */
LayoutsDoc.createViewport = function(doc, vp, blockId) {
    if (vp.viewHeight<=0 || vp.height<=0 || vp.width<=0) {
        return undefined;
    }
    var e = new RViewportEntity(doc, new RViewportData());
    e.setCenter(new RVector(vp.center[0], vp.center[1]));
    e.setWidth(vp.width);
    e.setHeight(vp.height);
    e.setScale(vp.height / vp.viewHeight);
    e.setViewCenter(new RVector(vp.viewCenter[0], vp.viewCenter[1]));
    e.setViewTarget(new RVector(vp.target[0], vp.target[1], vp.target[2]));
    e.setRotation(vp.twist * Math.PI / 180.0);
    e.setStatus(vp.flags);
    e.setViewportId(vp.id);
    e.setBlockId(blockId);
    var layerId = doc.getLayerId(vp.layer);
    if (layerId===RObject.INVALID_ID) {
        layerId = doc.getLayerId("0");
    }
    e.setLayerId(layerId);
    if (vp.frozenLayers.length>0) {
        var ids = [];
        for (var i=0; i<vp.frozenLayers.length; i++) {
            var id = doc.getLayerId(vp.frozenLayers[i]);
            if (id!==RObject.INVALID_ID) {
                ids.push(id);
            }
        }
        try {
            e.setFrozenLayerIds(ids);
        } catch (err) {
            qWarning("SteteraCAD Layouts: cannot set frozen layers: " + err);
        }
    }
    return e;
};

/**
 * Applies layouts read from a DXF file (LayoutsDxf.readLayouts) to the
 * document: names / page setup to the layout blocks, viewports as entities.
 * Not undoable, the document stays unmodified.
 *
 * \return Number of layouts found in the document.
 */
LayoutsDoc.applyLayouts = function(di, layouts) {
    var doc = di.getDocument();
    var op = new RAddObjectsOperation(false);
    var count = 0;
    for (var i=0; i<layouts.length; i++) {
        var l = layouts[i];
        if (isNull(l.blockName)) {
            continue;
        }
        var block = doc.queryBlock(l.blockName);
        if (isNull(block)) {
            qWarning("SteteraCAD Layouts: block not found: " + l.blockName);
            continue;
        }
        block.setCustomProperty(LayoutsDxf.propertyTitle, "LayoutName", l.name);
        block.setCustomProperty(LayoutsDxf.propertyTitle, "LayoutTab", "" + (i+1));
        block.setCustomProperty(LayoutsDxf.propertyTitle, "LayoutData", JSON.stringify({
            plot: l.plot, layout: l.layout, limMin: l.limMin, limMax: l.limMax, main: l.main
        }));
        op.addObject(block, false);

        for (var k=0; k<l.viewports.length; k++) {
            var e = LayoutsDoc.createViewport(doc, l.viewports[k], block.getId());
            if (!isNull(e)) {
                op.addObject(e, false);
            }
        }
        count++;
    }
    if (count>0) {
        di.applyOperation(op);
        doc.setModified(false);
    }
    return count;
};

/**
 * Called after a drawing was imported: applies layouts read during the
 * import (DWG) or reads them from the DXF file.
 */
LayoutsDoc.postImport = function(di) {
    if (isNull(di)) {
        return;
    }
    var doc = di.getDocument();
    var fileName = doc.getFileName();
    var layouts = LayoutsDoc.takePending(fileName);
    if (isNull(layouts) && new QFileInfo(fileName).suffix().toLowerCase()==="dxf") {
        LayoutsDoc.readFromDxfFile(fileName, fileName);
        layouts = LayoutsDoc.takePending(fileName);
    }
    if (isNull(layouts)) {
        return;
    }
    var n = LayoutsDoc.applyLayouts(di, layouts);
    qDebug("SteteraCAD Layouts: applied " + n + " layouts");
};


// ----------------------------------------------------------------------------
// export
// ----------------------------------------------------------------------------

LayoutsDoc.renameBlock = function(doc, block, newName) {
    block.setName(newName);
    doc.getStorage().saveObject(block, false, true);
};

/**
 * Prepares the export of the layouts with the built-in DXF exporter:
 * layout blocks are renamed temporarily so that the exporter writes them
 * like normal blocks. finishExport must be called after the export.
 *
 * \return Export context (or undefined if there is nothing to export).
 */
LayoutsDoc.prepareExport = function(doc) {
    var layouts = LayoutsDoc.getLayouts(doc);
    var ctx = { renamed: [], layouts: [] };
    var used = {};
    var names = doc.getBlockNames();
    var i;
    for (i=0; i<names.length; i++) {
        used[names[i].toUpperCase()] = true;
    }

    // current layout is written as the active layout (first):
    var currentId = doc.getCurrentBlockId();
    for (i=0; i<layouts.length; i++) {
        if (layouts[i].blockId===currentId && i>0) {
            var cur = layouts.splice(i, 1)[0];
            layouts.unshift(cur);
            break;
        }
    }

    for (i=0; i<layouts.length; i++) {
        var l = layouts[i];
        if (l.empty && isNull(l.data)) {
            // nothing to write (e.g. empty Layout1 of a new drawing):
            continue;
        }
        var block = doc.queryBlock(l.blockName);
        if (isNull(block)) {
            continue;
        }
        var tempName = LayoutsDxf.tempPrefix + i;
        var n = 1;
        while (used[tempName.toUpperCase()]===true) {
            tempName = LayoutsDxf.tempPrefix + i + "_" + n;
            n++;
        }
        used[tempName.toUpperCase()] = true;

        var data = isNull(l.data) ? {} : l.data;
        var exp = {
            tempName: tempName,
            name: l.name,
            plot: data.plot,
            layout: data.layout,
            limMin: isNull(data.limMin) ? [0, 0] : data.limMin,
            limMax: isNull(data.limMax) ? [420, 297] : data.limMax,
            main: data.main,
            viewports: LayoutsDoc.getViewports(doc, l.blockId)
        };

        try {
            LayoutsDoc.renameBlock(doc, block, tempName);
        } catch (e) {
            qWarning("SteteraCAD Layouts: cannot rename " + l.blockName + ": " + e);
            continue;
        }
        ctx.renamed.push({ id: block.getId(), name: l.blockName });
        ctx.layouts.push(exp);
    }
    if (ctx.layouts.length===0) {
        return undefined;
    }
    return ctx;
};

/**
 * Restores the layout block names after the export.
 */
LayoutsDoc.finishExport = function(doc, ctx) {
    if (isNull(ctx)) {
        return;
    }
    for (var i=0; i<ctx.renamed.length; i++) {
        var block = doc.queryBlock(ctx.renamed[i].id);
        if (isNull(block)) {
            qWarning("SteteraCAD Layouts: block not found after export: " + ctx.renamed[i].name);
            continue;
        }
        LayoutsDoc.renameBlock(doc, block, ctx.renamed[i].name);
    }
};

/**
 * Writes the layouts into a DXF file written by the built-in exporter
 * (after prepareExport).
 *
 * \return true if the file was changed.
 */
LayoutsDoc.postProcessDxf = function(dxfFile, ctx) {
    if (isNull(ctx)) {
        return false;
    }
    var text = LayoutsDoc.readTextFileLatin1(dxfFile);
    if (isNull(text) || text.length===0) {
        return false;
    }
    var out = LayoutsDxf.postProcess(text, ctx.layouts);
    if (isNull(out)) {
        qWarning("SteteraCAD Layouts: layouts could not be written to " + dxfFile);
        return false;
    }
    return LayoutsDoc.writeTextFileLatin1(dxfFile, out);
};

/**
 * \return Viewports of the given layout block in the format of LayoutsDxf.
 */
LayoutsDoc.getViewports = function(doc, blockId) {
    var ret = [];
    var ids = doc.queryBlockEntities(blockId);
    for (var i=0; i<ids.length; i++) {
        var e = doc.queryEntity(ids[i]);
        if (!isViewportEntity(e)) {
            continue;
        }
        var c = e.getCenter();
        var vc = e.getViewCenter();
        var t = e.getViewTarget();
        var scale = e.getScale();
        var frozen = [];
        try {
            var fids = e.getFrozenLayerIds();
            for (var k=0; k<fids.length; k++) {
                var layer = doc.queryLayerDirect(fids[k]);
                if (!isNull(layer)) {
                    frozen.push(layer.getName());
                }
            }
        } catch (err) {
        }
        ret.push({
            center: [c.x, c.y], width: e.getWidth(), height: e.getHeight(),
            viewCenter: [vc.x, vc.y], target: [t.x, t.y, t.z],
            viewHeight: scale>0 ? e.getHeight()/scale : e.getHeight(),
            twist: e.getRotation() * 180.0 / Math.PI,
            status: 2, id: e.getViewportId(), flags: e.getStatus(),
            layer: e.getLayerName(), frozenLayers: frozen
        });
    }
    // keep the order of the viewport IDs:
    ret.sort(function(a, b) { return a.id - b.id; });
    return ret;
};
