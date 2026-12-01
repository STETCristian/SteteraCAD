function init(basePath) {
    var appWin = RMainWindowQt.getMainWindow();

    var action = new RGuiAction("&Radiator…", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/Radiator.js");
    action.setDefaultCommands(["radiator", "rad"]);
    action.setStatusTip("Desenează un radiator parametric (tip, H x L, putere)");
    action.setGroupSortOrder(11900);
    action.setSortOrder(100);
    action.setWidgetNames(["DrawMenu"]);

    action = new RGuiAction("&Modifică radiator…", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/RadiatorEdit.js");
    action.setDefaultCommands(["radiatoredit", "radedit", "mrad"]);
    action.setStatusTip("Schimbă dimensiunile unui radiator existent");
    action.setGroupSortOrder(11900);
    action.setSortOrder(200);
    action.setWidgetNames(["DrawMenu"]);
}
