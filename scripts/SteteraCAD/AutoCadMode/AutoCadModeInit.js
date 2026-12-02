/**
 * SteteraCAD - "Mod AutoCAD": init (runs at startup, before the main
 * window is shown and before any drawing is opened).
 *
 * - applies the SteteraCAD defaults once (white background, no grid)
 * - creates the AutoCAD-like helper actions (Space, Move, Copy, Zoom)
 *
 * Aliases, Space-confirm in the command line and typing directly into the
 * drawing are set up in AutoCadModePostInit.js (after all actions exist).
 */
function init(basePath) {
    include(basePath + "/AutoCadMode.js");
    include(basePath + "/AcUi.js");
    AutoCadMode.applyDefaults();
    AutoCadUi.init(basePath);

    var appWin = RMainWindowQt.getMainWindow();
    var action;

    // Space: confirm / end the current command, or repeat the last one:
    action = new RGuiAction("Confirmare / repetare comandă (Spațiu)", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/AcSpace.js");
    action.setDefaultShortcut(new QKeySequence(" "));
    action.setOverride();
    action.setNoState();
    action.setGroupSortOrder(2700);
    action.setSortOrder(110);
    action.setWidgetNames(["EditMenu"]);
    AutoCadMode.spaceAction = action;

    // Move (AutoCAD MOVE: no dialog):
    action = new RGuiAction("Mutare (AutoCAD)", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/AcMove.js");
    action.setDefaultCommands(["acmove"]);
    action.setIcon(basePath + "/AcMove.svg");
    action.setGroupSortOrder(13100);
    action.setSortOrder(110);
    action.setWidgetNames([]);

    // Copy (AutoCAD COPY: no dialog, multiple copies until Space / Esc):
    action = new RGuiAction("Copiere (AutoCAD)", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/AcCopy.js");
    action.setDefaultCommands(["accopy"]);
    action.setIcon(basePath + "/AcCopy.svg");
    action.setGroupSortOrder(13100);
    action.setSortOrder(120);
    action.setWidgetNames([]);

    // Zoom with options (AutoCAD ZOOM: E / W / P / I / O):
    action = new RGuiAction("Zoom (AutoCAD)", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/AcZoom.js");
    action.setDefaultCommands(["aczoom"]);
    action.setIcon(basePath + "/AcZoom.svg");
    action.setGroupSortOrder(3300);
    action.setSortOrder(900);
    action.setWidgetNames([]);

    // F3: object snap on / off:
    action = new RGuiAction("Snap pornit / oprit (F3)", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/AcOsnap.js");
    action.setDefaultCommands(["acosnap", "osnap"]);
    action.setOverride();
    action.setNoState();
    action.setGroupSortOrder(15000);
    action.setSortOrder(50);
    action.setWidgetNames(["SnapMenu"]);

    // F8: ortho on / off:
    action = new RGuiAction("Ortho pornit / oprit (F8)", appWin);
    action.setRequiresDocument(true);
    action.setScriptFile(basePath + "/AcOrtho.js");
    action.setDefaultCommands(["acortho", "ortho"]);
    action.setOverride();
    action.setNoState();
    action.setGroupSortOrder(15600);
    action.setSortOrder(50);
    action.setWidgetNames(["SnapMenu"]);
}
