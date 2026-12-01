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
 * \return The document interface that owns the given document, or undefined.
 * Exporting through the owning document interface uses the native (C++)
 * dxflib exporter directly. Calling exportFile on an exporter object
 * returned to the script does not work in all script engine versions.
 */
DwgImportExport.findDocumentInterface = function(doc) {
    var candidates = [];
    var appWin = RMainWindowQt.getMainWindow();
    if (!isNull(appWin) && isFunction(appWin.getDocumentInterface)) {
        var cur = appWin.getDocumentInterface();
        if (!isNull(cur)) {
            candidates.push(cur);
        }
    }
    if (!isNull(appWin)) {
        var mdiArea = appWin.getMdiArea();
        if (!isNull(mdiArea)) {
            var children = mdiArea.subWindowList();
            for (var i=0; i<children.length; i++) {
                if (isFunction(children[i].getDocumentInterface)) {
                    candidates.push(children[i].getDocumentInterface());
                }
            }
        }
    }

    var fileName = doc.getFileName();
    var count = doc.queryAllEntities().length;
    for (var k=0; k<candidates.length; k++) {
        var di = candidates[k];
        if (isNull(di)) {
            continue;
        }
        var d = di.getDocument();
        if (isNull(d)) {
            continue;
        }
        if (d===doc ||
            (d.getFileName()===fileName && d.queryAllEntities().length===count)) {
            return di;
        }
    }
    return undefined;
};

/**
 * Writes the given document to a DXF file without changing its file name.
 */
DwgImportExport.exportDxf = function(doc, dxfFileName) {
    var di = DwgImportExport.findDocumentInterface(doc);
    if (isNull(di)) {
        qWarning("DwgSupport: no document interface found for document");
        return false;
    }
    // last argument false: do not set the file name of the document
    // and do not reset its modified flag:
    return di.exportFile(dxfFileName, "", false);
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



/**
 * Exporter factory.
 */
function DwgExporterFactory() {
    RFileExporterFactoryAdapter.call(this);
}

DwgExporterFactory.prototype = new RFileExporterFactoryAdapter();

DwgExporterFactory.prototype.getFilterStrings = function() {
    return [ DwgImportExport.exportFilter ];
};

DwgExporterFactory.prototype.canExport = function(fileName, nameFilter) {
    if (DwgImportExport.isDwg(fileName, nameFilter)) {
        // low priority: a native DWG exporter (if any) wins:
        return 10;
    }
    return -1;
};

DwgExporterFactory.prototype.instantiate = function(document, messageHandler, progressHandler) {
    return new DwgExporter(document, messageHandler, progressHandler);
};



/**
 * Exporter: document -> temporary DXF -> DWG.
 */
function DwgExporter(document, messageHandler, progressHandler) {
    RFileExporterAdapter.call(this, document, messageHandler, progressHandler);
}

DwgExporter.prototype = new RFileExporterAdapter();

DwgExporter.prototype.getCorrectedFileName = function(fileName, nameFilter) {
    if (new QFileInfo(fileName).suffix().toLowerCase()!=="dwg") {
        return fileName + ".dwg";
    }
    return fileName;
};

DwgExporter.prototype.exportFile = function(fileName, nameFilter, setFileName) {
    var doc = this.getDocument();
    var appWin = RMainWindowQt.getMainWindow();
    if (!isNull(appWin)) {
        appWin.setProgressText("Se salvează fișierul DWG...");
    }

    var workDir = DwgConverter.createTempDir();
    var tmpDxf = workDir + "/drawing.dxf";

    var ok = DwgImportExport.exportDxf(doc, tmpDxf);
    if (!ok) {
        DwgConverter.removeDir(workDir);
        DwgConverter.showError("Eroare la salvarea DWG", "Desenul nu a putut fi scris temporar ca DXF.");
        return false;
    }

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

    if (setFileName) {
        doc.setFileName(fileName);
        doc.setFileVersion(DwgImportExport.exportFilter);
    }
    return true;
};



/**
 * Registers the DWG importer / exporter unless a native DWG
 * implementation (e.g. a DWG plugin) is already available.
 */
DwgImportExport.register = function() {
    var importers = RFileImporterRegistry.getFilterStrings().join(";").toLowerCase();
    if (importers.indexOf("*.dwg")===-1) {
        RFileImporterRegistry.registerFileImporter(new DwgImporterFactory());
        qDebug("DwgSupport: registered DWG importer (external converter)");
    }

    var exporters = RFileExporterRegistry.getFilterStrings().join(";").toLowerCase();
    if (exporters.indexOf("*.dwg")===-1) {
        RFileExporterRegistry.registerFileExporter(new DwgExporterFactory());
        qDebug("DwgSupport: registered DWG exporter (external converter)");
    }
};
