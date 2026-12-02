function postInit(basePath) {
    include(basePath + "/DwgImportExport.js");

    // hook Save in the global script engine (used e.g. by the
    // "Save changes?" dialog when closing a drawing):
    include("scripts/File/Save/Save.js");
    include("scripts/File/SaveAs/SaveAs.js");
    DwgImportExport.hookSave();
    DwgImportExport.hookSaveAs();

    // File > Save (Ctrl+S) runs in the script engine of each drawing:
    // point it to DwgSave.js which hooks Save there too:
    var saveAction = RGuiAction.getByCommand("save");
    if (!isNull(saveAction)) {
        saveAction.setScriptFile(basePath + "/DwgSave.js");
    }
    else {
        qWarning("DwgSupport: File > Save action not found");
    }

    // File > Save As: DWG as default format:
    var saveAsAction = RGuiAction.getByCommand("saveas");
    if (!isNull(saveAsAction)) {
        saveAsAction.setScriptFile(basePath + "/DwgSaveAs.js");
    }
    else {
        qWarning("DwgSupport: File > Save As action not found");
    }
}
