function init(basePath) {
    var action = new RGuiAction("Salvează ca &DWG…", RMainWindowQt.getMainWindow());
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/SaveAsDwg.js");
    action.setDefaultCommands(["saveasdwg"]);
    action.setStatusTip("Salvează desenul curent ca fișier DWG (AutoCAD)");
    action.setNoState();
    action.setGroupSortOrder(1100);
    action.setSortOrder(250);
    action.setWidgetNames(["FileMenu"]);
}
