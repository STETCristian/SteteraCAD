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

include("scripts/EAction.js");
include("../DwgImportExport.js");

/**
 * \class SaveAsDwg
 * \brief File > Save as DWG: saves the current drawing as DWG file.
 */
function SaveAsDwg(guiAction) {
    EAction.call(this, guiAction);
}

SaveAsDwg.prototype = new EAction();

SaveAsDwg.prototype.beginEvent = function() {
    EAction.prototype.beginEvent.call(this);

    var appWin = EAction.getMainWindow();
    var di = this.getDocumentInterface();
    var doc = this.getDocument();

    var fileName = doc.getFileName();
    var startPath;
    if (fileName.length>0) {
        var fi = new QFileInfo(fileName);
        startPath = fi.absolutePath() + "/" + fi.completeBaseName() + ".dwg";
    }
    else {
        startPath = RSettings.getStringValue("DwgSupport/SavePath", QDir.homePath()) + "/desen.dwg";
    }

    var fileDialog = new QFileDialog(appWin, "Salvează ca DWG", startPath, "Desen DWG (*.dwg)");
    fileDialog.setOption(QFileDialog.DontUseNativeDialog, getDontUseNativeDialog());
    fileDialog.setOption(QFileDialog.DontConfirmOverwrite, true);
    fileDialog.fileMode = QFileDialog.AnyFile;
    fileDialog.acceptMode = QFileDialog.AcceptSave;
    fileDialog.defaultSuffix = "dwg";
    fileDialog.selectFile(startPath);

    if (!fileDialog.exec()) {
        destrDialog(fileDialog);
        EAction.activateMainWindow();
        this.terminate();
        return;
    }
    var target = fileDialog.selectedFiles()[0];
    RSettings.setValue("DwgSupport/SavePath", fileDialog.directory().absolutePath());
    destrDialog(fileDialog);
    EAction.activateMainWindow();

    DwgImportExport.saveDwg(di, target, true);
    this.terminate();
};
