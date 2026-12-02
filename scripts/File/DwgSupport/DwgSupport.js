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
include("DwgConverter.js");

/**
 * \class DwgSupport
 * \brief Shows which DWG converter is used and lets the user choose another one.
 */
function DwgSupport(guiAction) {
    EAction.call(this, guiAction);
}

DwgSupport.prototype = new EAction();

DwgSupport.prototype.beginEvent = function() {
    EAction.prototype.beginEvent.call(this);

    var appWin = EAction.getMainWindow();
    var path = DwgConverter.getConverterPath();

    if (isNull(path)) {
        DwgConverter.askForConverter();
    }
    else {
        var type = DwgConverter.getConverterType(path)===DwgConverter.LIBREDWG
            ? "LibreDWG" : "ODA File Converter";
        var msg = new QMessageBox(appWin);
        msg.icon = QMessageBox.Information;
        msg.windowTitle = "Convertor DWG";
        msg.text = "Fișierele DWG se deschid și se salvează cu: <b>" + type + "</b>";
        msg.informativeText = QDir.toNativeSeparators(path) + "<br/><br/>"
            + "Versiune DWG la salvare: " + DwgConverter.getDwgVersion();
        msg.textFormat = Qt.RichText;
        var changeButton = msg.addButton("Alege alt program...", QMessageBox.ActionRole);
        msg.addButton(QMessageBox.Ok);
        msg.exec();
        if (msg.clickedButton()===changeButton) {
            DwgConverter.chooseConverter(appWin);
        }
        destrDialog(msg);
    }

    EAction.activateMainWindow();
    this.terminate();
};
