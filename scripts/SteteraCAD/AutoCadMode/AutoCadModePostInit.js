/**
 * SteteraCAD - "Mod AutoCAD": post init (runs once all actions exist and
 * the main window is shown).
 */
function postInit(basePath) {
    include(basePath + "/AutoCadMode.js");
    include(basePath + "/AcUi.js");
    AutoCadMode.postInit(basePath);
    AutoCadUi.postInit(basePath);
}
