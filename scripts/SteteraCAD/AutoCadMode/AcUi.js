/**
 * SteteraCAD - interface arranged like AutoCAD:
 *
 *  - toolbars grouped like AutoCAD's Home tab: Draw, Modify, Annotation,
 *    Block, Utilities (second toolbar row)
 *  - Layers (+ Blocks) docked on the left, Properties on the right,
 *    command line at the bottom; QCAD's vertical CAD toolbar hidden
 *    (the layout is applied once, the user can change it afterwards)
 *  - AutoCAD keys: F3 object snap on/off, F7 grid, F8 ortho,
 *    Ctrl+1 properties, Ctrl+9 command line
 *  - dark interface (applied once)
 */

var AutoCadUi = AutoCadUi || {};

/** increase to apply the layout again (once) on the next start */
AutoCadUi.layoutVersion = 1;
/** increase to apply the theme again (once) on the next start */
AutoCadUi.themeVersion = 1;

/**
 * Toolbars like AutoCAD's Home tab: [ object name, title, [ commands ] ].
 * "-" is a separator.
 */
AutoCadUi.toolBars = [
    [ "AcDrawToolBar", "Draw", [
        "line", "polyline", "circlecr", "arc3", "rectangle", "polygon", "-",
        "ellipse", "spline", "hatch", "point"
    ] ],
    [ "AcModifyToolBar", "Modify", [
        "acmove", "accopy", "rotate", "mirror", "scale", "stretch", "-",
        "trim", "offset", "round", "bevel", "lengthen", "brk", "-",
        "explode", "delete"
    ] ],
    [ "AcAnnotationToolBar", "Annotation", [
        "text", "edittext", "-",
        "dimlinear", "dimaligned", "dimangular", "dimrad", "dimdia", "leader"
    ] ],
    [ "AcBlockToolBar", "Block", [
        "blockinsert", "blockcreate", "blockedit"
    ] ],
    [ "AcUtilitiesToolBar", "Utilities", [
        "infodist", "infoarea", "infopos"
    ] ]
];

/** QCAD toolbars hidden by the AutoCAD layout (replaced by the ones above) */
AutoCadUi.hiddenToolBars = [
    "CadToolBar", "DrawToolBar", "LineToolBar", "ArcToolBar", "CircleToolBar",
    "EllipseToolBar", "PointToolBar", "PolylineToolBar", "ShapeToolBar",
    "SplineToolBar", "HatchToolBar", "DimensionToolBar", "ModifyToolBar",
    "BlockToolBar", "InformationToolBar", "SelectToolBar", "ProjectionToolBar",
    "DrawOrderToolBar", "WidgetsToolBar", "WindowToolBar", "HelpToolBar",
    "MiscDrawToolBar", "MiscModifyToolBar", "MiscBlockToolBar", "MiscSelectToolBar",
    "MiscInformationToolBar", "MiscIOToolBar", "MiscDevelopmentToolBar",
    "IsometricProjection", "IsometricViewToolBar"
];

/** QCAD toolbars shown by the AutoCAD layout (first row) */
AutoCadUi.shownToolBars = [
    "FileToolBar", "EditToolBar", "ViewToolBar", "Pen", "LayerToolBar", "SnapToolBar", "Options"
];

/**
 * Called from init: theme and (empty) toolbars, so that the window state
 * saved on exit also restores our toolbars.
 */
AutoCadUi.init = function(basePath) {
    try { AutoCadUi.applyTheme(); }
    catch (e) { qWarning("SteteraCAD: theme: " + e); }

    for (var i=0; i<AutoCadUi.toolBars.length; i++) {
        var t = AutoCadUi.toolBars[i];
        try {
            EAction.getToolBar(t[1], t[0]);
        }
        catch (e) {
            qWarning("SteteraCAD: toolbar " + t[0] + ": " + e);
        }
    }
};

AutoCadUi.postInit = function(basePath) {
    try { AutoCadUi.fillToolBars(); }
    catch (e) { qWarning("SteteraCAD: toolbars: " + e); }

    try { AutoCadUi.initKeys(); }
    catch (e) { qWarning("SteteraCAD: keys: " + e); }

    try { AutoCadUi.applyLayout(); }
    catch (e) { qWarning("SteteraCAD: layout: " + e); }

    if (AutoCadUi.themeChanged===true) {
        try { RGuiAction.updateIcons(); }
        catch (e) { qWarning("SteteraCAD: icons: " + e); }
    }
};

/**
 * Dark interface, once. The drawing background stays white.
 */
AutoCadUi.applyTheme = function() {
    if (RSettings.getIntValue("SteteraCAD/ThemeVersion", 0) >= AutoCadUi.themeVersion) {
        return;
    }
    RSettings.setValue("SteteraCAD/ThemeVersion", AutoCadUi.themeVersion);

    var theme = AutoCadUi.getDarkTheme();
    if (isNull(theme)) {
        qWarning("SteteraCAD: no dark theme available");
        return;
    }

    if (theme==="Appearance:Dark") {
        RSettings.setValue("Ui/Appearance", "Dark");
        if (isFunction(RSettings.applyAppearance)) {
            RSettings.applyAppearance();
        }
    }
    else {
        RSettings.setValue("Theme/ThemeName", theme);
        applyTheme();
    }
    AutoCadUi.themeChanged = true;
    qDebug("SteteraCAD: dark interface: " + theme);
};

/**
 * \return The best dark theme available in this installation.
 */
AutoCadUi.getDarkTheme = function() {
    // dark appearance of QCAD 27 (Qt color scheme, light icons):
    if (isFunction(RSettings.applyAppearance)) {
        return "Appearance:Dark";
    }
    // QCAD dark theme, needs the dark style plugin:
    if (new QFileInfo("themes/Dark/stylesheet.css").exists() &&
        RPluginLoader.hasPlugin("DARKSTYLE")) {
        return "Dark";
    }
    if (new QFileInfo("themes/Dark Grey/stylesheet.css").exists()) {
        return "Dark Grey";
    }
    return undefined;
};

AutoCadUi.fillToolBars = function() {
    var appWin = RMainWindowQt.getMainWindow();
    for (var i=0; i<AutoCadUi.toolBars.length; i++) {
        var t = AutoCadUi.toolBars[i];
        var tb = appWin.findChild(t[0]);
        if (isNull(tb)) {
            continue;
        }
        tb.clear();
        var commands = t[2];
        // QToolBar.addAction does not accept QCAD's actions from scripts:
        // use RGuiAction.addToToolBar with per toolbar sort orders that
        // keep our order (a new group after each "-" gets a separator):
        var group = 1;
        for (var k=0; k<commands.length; k++) {
            if (commands[k]==="-") {
                group++;
                continue;
            }
            var action = RGuiAction.getByCommand(commands[k]);
            if (isNull(action)) {
                qWarning("SteteraCAD: toolbar command not found: " + commands[k]);
                continue;
            }
            action.setGroupSortOrderOverride(t[0], group * 100);
            action.setSortOrderOverride(t[0], k + 1);
            action.addToToolBar(tb);
        }
    }
};

/**
 * Adds a shortcut to the given action (keeps the others).
 */
AutoCadUi.addShortcut = function(action, key) {
    if (isNull(action)) {
        return;
    }
    var scs = action.getShortcuts();
    for (var i=0; i<scs.length; i++) {
        if (scs[i].toString()===key) {
            return;
        }
    }
    scs.push(new QKeySequence(key));
    action.setShortcuts(scs);
};

AutoCadUi.removeShortcut = function(action, key) {
    if (isNull(action)) {
        return;
    }
    var scs = action.getShortcuts();
    var keep = [];
    for (var i=0; i<scs.length; i++) {
        if (scs[i].toString()!==key) {
            keep.push(scs[i]);
        }
    }
    action.removeShortcuts();
    action.setShortcuts(keep);
};

AutoCadUi.initKeys = function() {
    // F8 was "display distance / angle" in QCAD, in AutoCAD it's ortho:
    AutoCadUi.removeShortcut(
        RGuiAction.getByScriptFile("scripts/View/DisplayDistanceAngle/DisplayDistanceAngle.js"), "F8");

    AutoCadUi.addShortcut(RGuiAction.getByCommand("acosnap"), "F3");
    AutoCadUi.addShortcut(RGuiAction.getByScriptFile("scripts/View/ToggleGrid/ToggleGrid.js"), "F7");
    AutoCadUi.addShortcut(RGuiAction.getByCommand("acortho"), "F8");
    AutoCadUi.addShortcut(RGuiAction.getByCommand("gp"), "Ctrl+1");
    AutoCadUi.addShortcut(RGuiAction.getByCommand("gm"), "Ctrl+9");
};

/**
 * Arranges docks and toolbars like AutoCAD, once.
 */
AutoCadUi.applyLayout = function() {
    if (RSettings.getIntValue("SteteraCAD/LayoutVersion", 0) >= AutoCadUi.layoutVersion) {
        return;
    }
    RSettings.setValue("SteteraCAD/LayoutVersion", AutoCadUi.layoutVersion);

    var appWin = RMainWindowQt.getMainWindow();
    var i, w;

    function tryDo(name, f) {
        try { f(); }
        catch (e) { qWarning("SteteraCAD: layout " + name + ": " + e); }
    }

    var layerDock = appWin.findChild("LayerListDock");
    var blockDock = appWin.findChild("BlockListDock");
    var propDock = appWin.findChild("PropertyEditorDock");
    var libDock = appWin.findChild("LibraryBrowserDock");
    var cmdDock = appWin.findChild("CommandLineDock");
    var matrixDock = appWin.findChild("ToolMatrixDock");

    // left: layers, blocks as second tab:
    if (!isNull(layerDock)) {
        tryDo("layers", function() {
            layerDock.floating = false;
            appWin.addDockWidget(Qt.LeftDockWidgetArea, layerDock);
            layerDock.show();
        });
    }
    if (!isNull(blockDock)) {
        tryDo("blocks", function() {
            blockDock.floating = false;
            appWin.addDockWidget(Qt.LeftDockWidgetArea, blockDock);
            blockDock.show();
            if (!isNull(layerDock)) {
                appWin.tabifyDockWidget(layerDock, blockDock);
            }
        });
    }

    // right: properties, library as second tab:
    if (!isNull(propDock)) {
        tryDo("properties", function() {
            propDock.floating = false;
            appWin.addDockWidget(Qt.RightDockWidgetArea, propDock);
            propDock.show();
        });
    }
    if (!isNull(libDock)) {
        tryDo("library", function() {
            libDock.floating = false;
            appWin.addDockWidget(Qt.RightDockWidgetArea, libDock);
            if (!isNull(propDock)) {
                appWin.tabifyDockWidget(propDock, libDock);
            }
        });
    }

    // bottom: command line:
    if (!isNull(cmdDock)) {
        tryDo("command line", function() {
            cmdDock.floating = false;
            appWin.addDockWidget(Qt.BottomDockWidgetArea, cmdDock);
            cmdDock.show();
        });
    }

    if (!isNull(matrixDock)) {
        tryDo("tool matrix", function() { matrixDock.hide(); });
    }

    // front tabs:
    tryDo("raise", function() {
        if (!isNull(layerDock)) layerDock.raise();
        if (!isNull(propDock)) propDock.raise();
    });

    tryDo("dock sizes", function() {
        var docks = [], sizes = [];
        if (!isNull(layerDock)) { docks.push(layerDock); sizes.push(260); }
        if (!isNull(propDock)) { docks.push(propDock); sizes.push(280); }
        if (docks.length>0 && isFunction(appWin.resizeDocks)) {
            appWin.resizeDocks(docks, sizes, Qt.Horizontal);
        }
    });

    // toolbars:
    for (i=0; i<AutoCadUi.hiddenToolBars.length; i++) {
        w = appWin.findChild(AutoCadUi.hiddenToolBars[i]);
        if (!isNull(w)) {
            w.hide();
        }
    }
    for (i=0; i<AutoCadUi.shownToolBars.length; i++) {
        w = appWin.findChild(AutoCadUi.shownToolBars[i]);
        if (!isNull(w)) {
            w.show();
        }
    }

    // our toolbars in a second row:
    tryDo("toolbar row", function() {
        appWin.addToolBarBreak(Qt.TopToolBarArea);
        for (var k=0; k<AutoCadUi.toolBars.length; k++) {
            var tb = appWin.findChild(AutoCadUi.toolBars[k][0]);
            if (!isNull(tb)) {
                appWin.addToolBar(Qt.TopToolBarArea, tb);
                tb.show();
            }
        }
    });

    qDebug("SteteraCAD: AutoCAD layout applied");
};
