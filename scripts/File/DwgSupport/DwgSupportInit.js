function init(basePath) {
    // register DWG importer / exporter (external converter):
    include(basePath + "/DwgImportExport.js");
    DwgImportExport.register();

    // menu entry to choose / check the DWG converter:
    var action = new RGuiAction("Convertor DWG…", RMainWindowQt.getMainWindow());
    action.setRequiresDocument(false);
    action.setScriptFile(basePath + "/DwgSupport.js");
    action.setDefaultCommands(["dwgconverter"]);
    action.setStatusTip("Alege programul folosit pentru a deschide și salva fișiere DWG");
    action.setNoState();
    action.setGroupSortOrder(1300);
    action.setSortOrder(900);
    action.setWidgetNames(["FileMenu"]);
}
