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
 * DWG file importer and exporter implemented in script.
 *
 * Once registered, DWG files can be opened and saved like any other
 * format: File > Open, File > Save, File > Save As, recent files,
 * drag and drop and double click in the file manager.
 *
 * Internally the DWG file is converted to a temporary DXF file with an
 * external converter (see DwgConverter.js) and then read or written with
 * the built-in DXF importer / exporter.
 */

include("DwgConverter.js");

// optional Model / Layout support (layout names, page setup and viewports
// are read on open and written back on save):
if (exists("scripts/SteteraCAD/Layouts/LayoutsDoc.js")) {
    include("scripts/SteteraCAD/Layouts/LayoutsDoc.js");
}

// "R27" makes File > Save As preselect this filter for .dwg files:
var DwgImportExport = {};
DwgImportExport.importFilter = "DWG Desen [convertor extern] (*.dwg)";
DwgImportExport.exportFilter = "R27 [2013] DWG Desen [convertor extern] (*.dwg)";

DwgImportExport.isDwg = function(fileName, nameFilter) {
    if (!isNull(fileName) && new QFileInfo(fileName).suffix().toLowerCase()==="dwg") {
        return true;
    }
    if (!isNull(nameFilter) && nameFilter.toLowerCase().indexOf("*.dwg")!==-1) {
        return true;
    }
    return false;
};

DwgImportExport.destroy = function(obj) {
    if (!isNull(obj) && isFunction(obj.destroy)) {
        obj.destroy();
    }
};


/**
 * \return A DXF importer for the given document. Tries the registry first,
 * then the built-in dxflib importer directly (the registry call does not
 * return a usable object in all script engine versions).
 */
DwgImportExport.createDxfImporter = function(doc, fileName) {
    var imp = undefined;
    try {
        imp = RFileImporterRegistry.getFileImporter(fileName, "", doc);
    } catch (e) {
        qWarning("DwgSupport: getFileImporter failed: " + e);
        imp = undefined;
    }
    if (isNull(imp) || !isFunction(imp.importFile)) {
        try {
            imp = new RDxfImporter(doc);
        } catch (e2) {
            qWarning("DwgSupport: new RDxfImporter failed: " + e2);
            imp = undefined;
        }
    }
    if (isNull(imp) || !isFunction(imp.importFile)) {
        try {
            imp = new RDxfImporterFactory().instantiate(doc, null, null);
        } catch (e3) {
            qWarning("DwgSupport: RDxfImporterFactory failed: " + e3);
            imp = undefined;
        }
    }
    if (isNull(imp) || !isFunction(imp.importFile)) {
        return undefined;
    }
    return imp;
};

/**
 * Renames anonymous blocks (*U... used by AutoCAD for dynamic block
 * instances, *X...) to normal names (_U..., _X...).
 *
 * The built-in DXF exporter does not write anonymous block definitions
 * but keeps the block references to them. When converted back to DWG,
 * those references would point to missing blocks and the converter
 * replaces them with empty blocks: the content of all dynamic block
 * instances would be lost. Block references point to blocks by id, so
 * renaming keeps everything linked.
 *
 * \return Number of renamed blocks.
 */
DwgImportExport.renameAnonymousBlocks = function(doc) {
    var storage = doc.getStorage();
    var names = doc.getBlockNames();
    var used = {};
    var i;
    for (i=0; i<names.length; i++) {
        used[names[i].toLowerCase()] = true;
    }
    var count = 0;
    for (i=0; i<names.length; i++) {
        var name = names[i];
        // *U: dynamic block instances, *X: hatch / AEC object blocks:
        var t = name.length<2 ? "" : name[1].toUpperCase();
        if (name[0]!=="*" || (t!=="U" && t!=="X")) {
            continue;
        }
        var newName = "_" + name.substring(1);
        var n = 1;
        while (used[newName.toLowerCase()]===true) {
            newName = "_" + name.substring(1) + "_" + n;
            n++;
        }
        var block = doc.queryBlock(name);
        if (isNull(block)) {
            continue;
        }
        try {
            block.setName(newName);
            storage.saveObject(block, false, true);
            used[newName.toLowerCase()] = true;
            count++;
        } catch (e) {
            qWarning("DwgSupport: cannot rename block " + name + ": " + e);
        }
    }
    if (count>0) {
        qDebug("DwgSupport: renamed " + count + " anonymous blocks");
    }
    return count;
};

/**
 * Importer factory.
 */
function DwgImporterFactory() {
    RFileImporterFactoryAdapter.call(this);
}

DwgImporterFactory.prototype = new RFileImporterFactoryAdapter();

DwgImporterFactory.prototype.getFilterStrings = function() {
    return [ DwgImportExport.importFilter ];
};

DwgImporterFactory.prototype.canImport = function(fileName, nameFilter) {
    if (new QFileInfo(fileName).suffix().toLowerCase()==="dwg") {
        // low priority: a native DWG importer (if any) wins:
        return 10;
    }
    return -1;
};

DwgImporterFactory.prototype.instantiate = function(document, messageHandler, progressHandler) {
    return new DwgImporter(document, messageHandler, progressHandler);
};



/**
 * Importer: DWG -> temporary DXF -> document.
 */
function DwgImporter(document, messageHandler, progressHandler) {
    if (isNull(document)) {
        RFileImporterAdapter.call(this);
        return;
    }
    RFileImporterAdapter.call(this, document, messageHandler, progressHandler);
    this.setDocument(document);
}

DwgImporter.prototype = new RFileImporterAdapter();

DwgImporter.prototype.canImport = function(fileName, nameFilter) {
    return DwgImporterFactory.prototype.canImport(fileName, nameFilter);
};

DwgImporter.prototype.importFile = function(fileName, nameFilter, params) {
    var doc = this.getDocument();
    var appWin = RMainWindowQt.getMainWindow();
    if (!isNull(appWin)) {
        appWin.setProgressText("Se convertește fișierul DWG...");
    }

    var workDir = DwgConverter.createTempDir();
    var res = DwgConverter.convert(fileName, "DXF", workDir);
    if (!res.ok) {
        DwgConverter.removeDir(workDir);
        if (!isNull(appWin)) {
            appWin.setProgressText();
        }
        DwgConverter.showError("Eroare la deschiderea DWG",
            "Fișierul nu a putut fi deschis:\n" + fileName + "\n\n" + res.error);
        return false;
    }

    var dxfImporter = DwgImportExport.createDxfImporter(doc, res.file);
    if (isNull(dxfImporter)) {
        DwgConverter.removeDir(workDir);
        DwgConverter.showError("Eroare la deschiderea DWG", "Nu a fost găsit importatorul DXF.");
        return false;
    }

    var ok = dxfImporter.importFile(res.file, "");
    DwgImportExport.destroy(dxfImporter);
    if (ok) {
        DwgImportExport.renameAnonymousBlocks(doc);
        if (typeof(LayoutsDoc)!=="undefined") {
            // layouts are applied when the drawing is shown (LayoutTabs.js):
            LayoutsDoc.readFromDxfFile(res.file, fileName);
        }
    }
    DwgConverter.removeDir(workDir);

    if (!isNull(appWin)) {
        appWin.setProgressText();
    }

    if (!ok) {
        DwgConverter.showError("Eroare la deschiderea DWG",
            "Fișierul DXF convertit nu a putut fi citit:\n" + fileName);
        return false;
    }

    // remember that this drawing came from a DWG so that
    // File > Save writes a DWG again:
    doc.setFileName(fileName);
    doc.setFileVersion(DwgImportExport.exportFilter);
    return true;
};



DwgImportExport.layoutWarned = {};

/**
 * \return Number of entities in all layout (paper space) blocks.
 */
DwgImportExport.countLayoutEntities = function(doc) {
    var count = 0;
    try {
        var names = doc.getBlockNames();
        for (var i=0; i<names.length; i++) {
            if (names[i].toLowerCase().indexOf("*paper_space")!==0) {
                continue;
            }
            var id = doc.getBlockId(names[i]);
            var ids = doc.queryBlockEntities(id);
            for (var k=0; k<ids.length; k++) {
                var e = doc.queryEntityDirect(ids[k]);
                // every layout has a default viewport, ignore viewports:
                if (isNull(e) || isViewportEntity(e)) {
                    continue;
                }
                count++;
            }
        }
    } catch (e) {
        qWarning("DwgSupport: countLayoutEntities: " + e);
    }
    return count;
};

/**
 * Saves the document of the given document interface as DWG.
 *
 * Note: a DWG exporter registered from script (RFileExporterFactoryAdapter)
 * is not used by QCAD 27, so saving is done here and called from the
 * hooked File > Save action (see DwgSave.js) and File > Save as DWG.
 *
 * \return true on success.
 */
DwgImportExport.saveDwg = function(di, fileName, overwriteWarning) {
    var appWin = RMainWindowQt.getMainWindow();
    if (isNull(di)) {
        return false;
    }
    var doc = di.getDocument();

    if (new QFileInfo(fileName).suffix().toLowerCase()!=="dwg") {
        fileName = fileName + ".dwg";
    }

    if (overwriteWarning===true && new QFileInfo(fileName).exists()) {
        var ret = QMessageBox.warning(appWin, "Suprascrie fișierul?",
            "Fișierul „" + QDir.toNativeSeparators(fileName) + "” există deja. Îl suprascrieți?",
            makeQMessageBoxStandardButtons(QMessageBox.Yes, QMessageBox.No));
        if (ret!==QMessageBox.Yes) {
            return false;
        }
    }

    // layouts (paper space) are not written by the built-in DXF exporter:
    // warn before overwriting an existing file that has layout content:
    // (not needed when the Model / Layout add-on writes the layouts back)
    if (typeof(LayoutsDoc)==="undefined"
            && new QFileInfo(fileName).exists() && DwgImportExport.countLayoutEntities(doc)>0
            && DwgImportExport.layoutWarned[fileName]!==true) {
        var mb = new QMessageBox(appWin);
        mb.icon = QMessageBox.Warning;
        mb.windowTitle = "Atenție: layout-urile se pierd";
        mb.text = "Acest desen are conținut în Layout-uri (chenare, cartușe).\n"
            + "SteteraCAD nu poate încă salva Layout-urile: dacă salvați peste\n"
            + QDir.toNativeSeparators(fileName) + "\n"
            + "ele vor dispărea din fișier (rămâne doar copia .bak).";
        var saveAsButton = mb.addButton("Salvează cu alt nume...", QMessageBox.AcceptRole);
        var anywayButton = mb.addButton("Salvează oricum", QMessageBox.DestructiveRole);
        mb.addButton("Renunță", QMessageBox.RejectRole);
        mb.setDefaultButton(saveAsButton);
        mb.exec();
        var clicked = mb.clickedButton();
        destrDialog(mb);
        if (clicked===saveAsButton) {
            return DwgImportExport.saveAsDialog(di, false);
        }
        if (clicked!==anywayButton) {
            return false;
        }
        DwgImportExport.layoutWarned[fileName] = true;
    }

    if (!isNull(appWin)) {
        appWin.setProgressText("Se salvează fișierul DWG...");
    }

    var workDir = DwgConverter.createTempDir();
    var tmpDxf = workDir + "/drawing.dxf";

    // layouts: written by the exporter as normal blocks, turned back into
    // layouts afterwards:
    var layoutCtx = undefined;
    if (typeof(LayoutsDoc)!=="undefined") {
        layoutCtx = LayoutsDoc.prepareExport(doc);
    }

    // write temporary DXF with the native exporter. last argument false:
    // keep file name and modified flag of the document unchanged:
    var ok = false;
    try {
        ok = di.exportFile(tmpDxf, "", false);
    } finally {
        if (!isNull(layoutCtx)) {
            LayoutsDoc.finishExport(doc, layoutCtx);
        }
    }
    if (ok && !isNull(layoutCtx)) {
        LayoutsDoc.postProcessDxf(tmpDxf, layoutCtx);
    }
    if (!ok) {
        DwgConverter.removeDir(workDir);
        if (!isNull(appWin)) {
            appWin.setProgressText();
        }
        DwgConverter.showError("Eroare la salvarea DWG", "Desenul nu a putut fi scris temporar ca DXF.");
        return false;
    }

    DwgConverter.fixHandseed(tmpDxf);

    var res = DwgConverter.convert(tmpDxf, "DWG", workDir + "/conv");
    if (!res.ok) {
        DwgConverter.removeDir(workDir);
        if (!isNull(appWin)) {
            appWin.setProgressText();
        }
        DwgConverter.showError("Eroare la salvarea DWG",
            "Fișierul nu a putut fi salvat:\n" + fileName + "\n\n" + res.error);
        return false;
    }

    // keep a backup of the previous version (like AutoCAD: drawing.bak):
    var fi = new QFileInfo(fileName);
    if (fi.exists()) {
        var bak = fi.absolutePath() + "/" + fi.completeBaseName() + ".bak";
        if (new QFileInfo(bak).exists()) {
            QFile.remove(bak);
        }
        QFile.copy(fileName, bak);
        QFile.remove(fileName);
    }

    ok = QFile.copy(res.file, fileName);
    DwgConverter.removeDir(workDir);

    if (!isNull(appWin)) {
        appWin.setProgressText();
    }

    if (!ok) {
        DwgConverter.showError("Eroare la salvarea DWG",
            "Nu pot scrie fișierul:\n" + fileName
            + "\n\nVerificați dacă fișierul nu este deschis în alt program (de ex. AutoCAD).");
        return false;
    }

    doc.setFileName(fileName);
    doc.setFileVersion(DwgImportExport.exportFilter);
    doc.setModified(false);

    DwgImportExport.updateAfterSave(di, fileName, "DWG");
    return true;
};

/**
 * Updates window title, tab tool tip and recent files after saving.
 */
DwgImportExport.updateAfterSave = function(di, fileName, format) {
    var appWin = RMainWindowQt.getMainWindow();
    var title = new QFileInfo(fileName).fileName().replace(/&/g, "&&");
    var mdiChild = isNull(appWin) ? undefined : appWin.getMdiChild();
    if (!isNull(mdiChild) && !isDeleted(mdiChild)) {
        mdiChild.setWindowTitle(title);
    }
    if (!isNull(appWin)) {
        var tabBar = appWin.getTabBar();
        if (!isNull(tabBar)) {
            tabBar.setTabToolTip(tabBar.currentIndex, fileName);
        }
        appWin.setWindowTitle(new QFileInfo(fileName).fileName() + " - " + qApp.applicationName);
        var mdiArea = appWin.getMdiArea();
        if (!isNull(mdiArea) && isFunction(mdiArea.updateTabBar)) {
            mdiArea.updateTabBar();
        }
        appWin.handleUserMessage("Fișier salvat (" + format + "): " + QDir.toNativeSeparators(fileName));
    }
    RSettings.addRecentFile(fileName, di.getThumbnail());
};

/**
 * Saves the document as DXF with the built-in exporter.
 */
DwgImportExport.saveDxf = function(di, fileName, overwriteWarning) {
    var appWin = RMainWindowQt.getMainWindow();
    if (new QFileInfo(fileName).suffix().toLowerCase()!=="dxf") {
        fileName = fileName + ".dxf";
    }
    if (overwriteWarning===true && new QFileInfo(fileName).exists()) {
        var ret = QMessageBox.warning(appWin, "Suprascrie fișierul?",
            "Fișierul „" + QDir.toNativeSeparators(fileName) + "” există deja. Îl suprascrieți?",
            makeQMessageBoxStandardButtons(QMessageBox.Yes, QMessageBox.No));
        if (ret!==QMessageBox.Yes) {
            return false;
        }
    }
    var layoutCtx = undefined;
    if (typeof(LayoutsDoc)!=="undefined") {
        layoutCtx = LayoutsDoc.prepareExport(di.getDocument());
    }
    var ok = false;
    try {
        ok = di.exportFile(fileName, "", true);
    } finally {
        if (!isNull(layoutCtx)) {
            LayoutsDoc.finishExport(di.getDocument(), layoutCtx);
        }
    }
    if (!ok) {
        DwgConverter.showError("Eroare la salvare", "Fișierul nu a putut fi salvat:\n" + fileName);
        return false;
    }
    if (!isNull(layoutCtx)) {
        LayoutsDoc.postProcessDxf(fileName, layoutCtx);
    }
    DwgImportExport.updateAfterSave(di, fileName, "DXF");
    return true;
};

/**
 * File > Save As dialog with DWG as default format (DXF also offered).
 * \return true if saved.
 */
DwgImportExport.saveAsDialog = function(di, dwgOnly) {
    var appWin = RMainWindowQt.getMainWindow();
    var doc = di.getDocument();
    var dwgFilter = "Desen DWG (*.dwg)";
    var dxfFilter = "Desen DXF (*.dxf)";

    var fileName = doc.getFileName();
    var startPath;
    if (fileName.length>0) {
        var fi = new QFileInfo(fileName);
        startPath = fi.absolutePath() + "/" + fi.completeBaseName() + ".dwg";
    }
    else {
        startPath = RSettings.getStringValue("DwgSupport/SavePath", QDir.homePath()) + "/desen.dwg";
    }

    var filters = dwgOnly===true ? [dwgFilter] : [dwgFilter, dxfFilter];
    var fileDialog = new QFileDialog(appWin, dwgOnly===true ? "Salvează ca DWG" : "Salvează ca");
    fileDialog.setNameFilters(filters);
    fileDialog.selectNameFilter(dwgFilter);
    fileDialog.setOption(QFileDialog.DontUseNativeDialog, getDontUseNativeDialog());
    fileDialog.setOption(QFileDialog.DontConfirmOverwrite, true);
    fileDialog.fileMode = QFileDialog.AnyFile;
    fileDialog.acceptMode = QFileDialog.AcceptSave;
    fileDialog.setDirectory(new QFileInfo(startPath).absolutePath());
    fileDialog.selectFile(new QFileInfo(startPath).fileName());

    if (!fileDialog.exec()) {
        destrDialog(fileDialog);
        if (!isNull(appWin)) {
            appWin.activateWindow();
        }
        return false;
    }
    var target = fileDialog.selectedFiles()[0];
    var filter = fileDialog.selectedNameFilter();
    RSettings.setValue("DwgSupport/SavePath", fileDialog.directory().absolutePath());
    destrDialog(fileDialog);
    if (!isNull(appWin)) {
        appWin.activateWindow();
    }

    var suffix = new QFileInfo(target).suffix().toLowerCase();
    if (suffix==="dxf" || (suffix!=="dwg" && filter===dxfFilter)) {
        return DwgImportExport.saveDxf(di, target, true);
    }
    return DwgImportExport.saveDwg(di, target, true);
};

/**
 * Wraps Save.prototype.save (scripts/File/Save/Save.js) so that saving a
 * drawing with extension .dwg goes through saveDwg. Must be called in
 * every script engine in which Save.js was included (idempotent).
 */
DwgImportExport.hookSave = function() {
    if (typeof(Save)==="undefined" || isNull(Save.prototype) || Save.prototype.dwgHooked===true) {
        return;
    }
    var origSave = Save.prototype.save;
    Save.prototype.save = function(fileName, fileVersion, overwriteWarning) {
        var suffix = isNull(fileName) ? "" : new QFileInfo(fileName).suffix().toLowerCase();
        var di = this.getDocumentInterface();
        if (isNull(di)) {
            di = EAction.getDocumentInterface();
        }
        if (suffix==="dwg" && !DwgImportExport.hasNativeDwgExport()) {
            return DwgImportExport.saveDwg(di, fileName, overwriteWarning!==false);
        }
        if (suffix==="dxf" && typeof(LayoutsDoc)!=="undefined" && !isNull(di)
                && !DwgImportExport.hasNativeDwgExport()) {
            // DXF: keep layouts (the built-in exporter does not write them):
            var doc = di.getDocument();
            var layoutCtx = LayoutsDoc.prepareExport(doc);
            var ret = false;
            try {
                ret = origSave.call(this, fileName, fileVersion, overwriteWarning);
            } finally {
                LayoutsDoc.finishExport(doc, layoutCtx);
            }
            if (ret===true && !isNull(layoutCtx)) {
                LayoutsDoc.postProcessDxf(doc.getFileName(), layoutCtx);
            }
            return ret;
        }
        return origSave.call(this, fileName, fileVersion, overwriteWarning);
    };
    Save.prototype.dwgHooked = true;
};

/**
 * Replaces the File > Save As dialog (scripts/File/SaveAs/SaveAs.js) by
 * DwgImportExport.saveAsDialog, which saves DWG by default. Also used
 * when saving a new drawing with File > Save. Command line use with
 * arguments (saveas file.dxf) keeps the original behavior.
 */
DwgImportExport.hookSaveAs = function() {
    if (typeof(SaveAs)==="undefined" || isNull(SaveAs.prototype) || SaveAs.prototype.dwgHooked===true) {
        return;
    }
    var origBeginEvent = SaveAs.prototype.beginEvent;
    SaveAs.prototype.beginEvent = function() {
        if (!isNull(this.args) && this.args.length>=1) {
            origBeginEvent.call(this);
            return;
        }
        var di = this.getDocumentInterface();
        if (isNull(di)) {
            di = EAction.getDocumentInterface();
        }
        DwgImportExport.saveAsDialog(di, false);
        this.terminate();
    };
    SaveAs.prototype.dwgHooked = true;
};

DwgImportExport.hasNativeDwgExport = function() {
    return RFileExporterRegistry.getFilterStrings().join(";").toLowerCase().indexOf("*.dwg")!==-1;
};

/**
 * Registers the DWG importer unless a native DWG implementation
 * (e.g. a DWG plugin) is already available.
 */
DwgImportExport.register = function() {
    var importers = RFileImporterRegistry.getFilterStrings().join(";").toLowerCase();
    if (importers.indexOf("*.dwg")===-1) {
        RFileImporterRegistry.registerFileImporter(new DwgImporterFactory());
        qDebug("DwgSupport: registered DWG importer (external converter)");
    }
};
