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
 * Replacement script for File > Save As (Ctrl+Shift+S): DWG is the
 * default format, DXF can still be chosen.
 */
include("scripts/File/Save/Save.js");
include("scripts/File/SaveAs/SaveAs.js");
include("DwgImportExport.js");

DwgImportExport.hookSave();
DwgImportExport.hookSaveAs();

function DwgSaveAs(guiAction) {
    SaveAs.call(this, guiAction);
}

DwgSaveAs.prototype = new SaveAs();
