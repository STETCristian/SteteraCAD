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
 * Model / Layout tabs below the drawing (like AutoCAD).
 *
 * One tab bar per drawing window, below its (first) viewport. Clicking a
 * tab shows the model or the layout (paper space). Runs in the global
 * script engine (listeners installed in LayoutsPostInit.js).
 */
include("LayoutsDoc.js");

var LayoutTabs = {};
LayoutTabs.objectName = "SteteraLayoutTabs";
LayoutTabs.controllers = {};
LayoutTabs.counter = 0;
LayoutTabs.busy = false;

/**
 * \return Graphics views of the given document interface.
 */
LayoutTabs.getViews = function(di) {
    var ret = [];
    var scenes = di.getGraphicsScenes();
    for (var i=0; i<scenes.length; i++) {
        ret = ret.concat(scenes[i].getGraphicsViews());
    }
    return ret;
};

/**
 * \return Controller of the tab bar of the given MDI child or undefined.
 */
LayoutTabs.getController = function(mdiChild) {
    var vp = mdiChild.findChild("Viewport00");
    if (isNull(vp)) {
        return undefined;
    }
    var tb = vp.findChild(LayoutTabs.objectName);
    if (isNull(tb)) {
        return undefined;
    }
    var id = tb.property("SteteraLayoutTabsId");
    return LayoutTabs.controllers[id];
};

/**
 * Creates the tab bar for the given MDI child.
 */
LayoutTabs.createController = function(mdiChild) {
    var vp = mdiChild.findChild("Viewport00");
    if (isNull(vp)) {
        return undefined;
    }
    var layout = vp.layout();
    if (isNull(layout)) {
        return undefined;
    }

    var tb = new QTabBar(vp);
    tb.objectName = LayoutTabs.objectName;
    try {
        tb.shape = QTabBar.RoundedSouth;
    } catch (e) {
    }
    tb.expanding = false;
    tb.usesScrollButtons = true;
    tb.documentMode = true;
    tb.drawBase = false;
    tb.focusPolicy = Qt.NoFocus;
    tb.toolTip = "Model / Layout";
    layout.addWidget(tb);

    LayoutTabs.counter++;
    var id = "" + LayoutTabs.counter;
    tb.setProperty("SteteraLayoutTabsId", id);

    var ctrl = {
        id: id,
        tabBar: tb,
        di: mdiChild.getDocumentInterface(),
        items: [],
        updating: false
    };
    LayoutTabs.controllers[id] = ctrl;

    tb.currentChanged.connect(function(index) {
        LayoutTabs.tabChanged(ctrl, index);
    });
    tb.destroyed.connect(function() {
        delete LayoutTabs.controllers[id];
    });

    return ctrl;
};

/**
 * Updates the tab bar of the current drawing window (creates it if needed).
 * Called by the block listener (document switched, blocks changed,
 * current block changed).
 */
LayoutTabs.refresh = function() {
    if (LayoutTabs.busy) {
        return;
    }
    var appWin = RMainWindowQt.getMainWindow();
    if (isNull(appWin)) {
        return;
    }
    var mdiChild = appWin.getMdiChild();
    if (isNull(mdiChild)) {
        return;
    }

    LayoutTabs.busy = true;
    try {
        var ctrl = LayoutTabs.getController(mdiChild);
        if (isNull(ctrl)) {
            ctrl = LayoutTabs.createController(mdiChild);
            if (isNull(ctrl)) {
                return;
            }
            // first time this drawing is shown: read its layouts:
            LayoutTabs.loadLayouts(ctrl.di);
        }
        LayoutTabs.update(ctrl);
    } catch (e) {
        qWarning("SteteraCAD Layouts: " + e);
    } finally {
        LayoutTabs.busy = false;
    }
};

/**
 * Applies the layouts read while opening the drawing (DWG) or reads
 * them from the drawing file (DXF).
 */
LayoutTabs.loadLayouts = function(di) {
    var doc = di.getDocument();
    var fileName = doc.getFileName();
    if (isNull(fileName) || fileName.length===0) {
        return;
    }
    var layouts = LayoutsDoc.takePending(fileName);
    if (isNull(layouts) && new QFileInfo(fileName).suffix().toLowerCase()==="dxf" && !doc.isModified()) {
        // already read (e.g. drawing window reopened):
        if (LayoutsDoc.hasNamedLayouts(doc)) {
            return;
        }
        LayoutsDoc.readFromDxfFile(fileName, fileName);
        layouts = LayoutsDoc.takePending(fileName);
    }
    if (isNull(layouts)) {
        return;
    }
    var n = LayoutsDoc.applyLayouts(di, layouts);
    qDebug("SteteraCAD Layouts: applied " + n + " layouts to " + fileName);
};

LayoutTabs.update = function(ctrl) {
    var di = ctrl.di;
    var tb = ctrl.tabBar;
    if (isNull(di) || isNull(tb) || isDeleted(tb)) {
        return;
    }
    var doc = di.getDocument();

    var items = [{ name: "Model", blockName: doc.getBlockName(doc.getModelSpaceBlockId()),
                   blockId: doc.getModelSpaceBlockId(), data: undefined }];
    var layouts = LayoutsDoc.getLayouts(doc);
    var i;
    for (i=0; i<layouts.length; i++) {
        items.push(layouts[i]);
    }

    var changed = items.length!==ctrl.items.length;
    for (i=0; !changed && i<items.length; i++) {
        changed = items[i].name!==ctrl.items[i].name || items[i].blockId!==ctrl.items[i].blockId;
    }

    ctrl.updating = true;
    try {
        if (changed) {
            while (tb.count>0) {
                tb.removeTab(0);
            }
            for (i=0; i<items.length; i++) {
                tb.addTab(items[i].name);
            }
        }
        ctrl.items = items;

        var currentId = doc.getCurrentBlockId();
        for (i=0; i<items.length; i++) {
            if (items[i].blockId===currentId) {
                if (tb.currentIndex!==i) {
                    tb.setCurrentIndex(i);
                }
                break;
            }
        }
    } finally {
        ctrl.updating = false;
    }
};

LayoutTabs.tabChanged = function(ctrl, index) {
    if (ctrl.updating || index<0 || index>=ctrl.items.length) {
        return;
    }
    LayoutTabs.show(ctrl.di, ctrl.items[index]);
};

/**
 * Shows the model or the given layout in all views of the drawing.
 * Remembers the zoom of each model / layout (like AutoCAD).
 */
LayoutTabs.show = function(di, item) {
    var doc = di.getDocument();
    if (doc.getCurrentBlockId()===item.blockId) {
        return;
    }
    if (doc.isEditingWorkingSet()) {
        RMainWindowQt.getMainWindow().handleUserWarning("Terminați întâi editarea blocului.");
        LayoutTabs.refresh();
        return;
    }

    var views = LayoutTabs.getViews(di);
    var i, view, w;

    // remember zoom of the current model / layout:
    var oldId = doc.getCurrentBlockId();
    for (i=0; i<views.length; i++) {
        view = views[i];
        w = view.getWidget();
        if (isNull(w) || !isFunction(w.setProperty)) {
            continue;
        }
        w.setProperty("SteteraZoomFactor_" + oldId, view.getFactor());
        w.setProperty("SteteraZoomOffset_" + oldId, view.getOffset());
    }

    di.setCurrentBlock(item.blockName);

    for (i=0; i<views.length; i++) {
        view = views[i];
        w = view.getWidget();
        var factor = undefined;
        var offset = undefined;
        if (!isNull(w) && isFunction(w.property)) {
            factor = w.property("SteteraZoomFactor_" + item.blockId);
            offset = w.property("SteteraZoomOffset_" + item.blockId);
        }
        if (!isNull(factor) && !isNull(offset)) {
            view.setFactor(factor);
            view.setOffset(offset);
            continue;
        }
        var box = LayoutTabs.getPaperBox(item);
        if (!isNull(box)) {
            view.zoomTo(box, 20);
        }
        else {
            view.autoZoom(-1, true);
        }
    }
    di.regenerateScenes();
};

/**
 * \return Paper limits of the given layout as RBox or undefined.
 */
LayoutTabs.getPaperBox = function(item) {
    if (isNull(item.data) || isNull(item.data.limMin) || isNull(item.data.limMax)) {
        return undefined;
    }
    var w = item.data.limMax[0] - item.data.limMin[0];
    var h = item.data.limMax[1] - item.data.limMin[1];
    if (!(w>1e-6) || !(h>1e-6) || w>1e9 || h>1e9) {
        return undefined;
    }
    return new RBox(new RVector(item.data.limMin[0], item.data.limMin[1]),
                    new RVector(item.data.limMax[0], item.data.limMax[1]));
};
