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
    DwgImportExport.saveAsDialog(this.getDocumentInterface(), true);
    this.terminate();
};
