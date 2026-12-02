/**
 * SteteraCAD - self test for "Mod AutoCAD".
 *
 * Run (Windows):
 *   qcad.exe -exec scripts\SteteraCAD\AutoCadMode\Tests\AutoCadModeSelfTest.js
 *
 * Writes the result to %TEMP%\steteracad-mod-autocad-test.txt and closes
 * the program.
 */
(function() {
    var out = [];
    var failed = 0;
    function check(name, ok, info) {
        out.push((ok ? "OK   " : "FAIL ") + name + (isNull(info) ? "" : " (" + info + ")"));
        if (!ok) {
            failed++;
        }
    }

    var appWin = RMainWindowQt.getMainWindow();

    try {
        check("add-on loaded", typeof(AutoCadMode)!=="undefined");
        check("background white",
              RSettings.getColor("GraphicsViewColors/BackgroundColor", new RColor(0,0,0)).name() === "#ffffff",
              RSettings.getColor("GraphicsViewColors/BackgroundColor", new RColor(0,0,0)).name());
        check("grid off", RSettings.getBoolValue("Grid/DisplayGrid00", true)===false);

        var expect = {
            "l": "Line2P.js", "c": "CircleCR.js", "pl": "DrawPolyline.js", "m": "AcMove.js",
            "co": "AcCopy.js", "ro": "Rotate.js", "tr": "Trim.js", "ex": "Trim.js", "o": "Offset.js",
            "e": "Delete.js", "z": "AcZoom.js", "x": "Explode.js", "f": "Round.js", "sc": "Scale.js",
            "rec": "ShapeRectanglePP.js", "h": "HatchFromSelection.js", "t": "Text.js", "u": "Undo.js",
            "di": "InfoDistancePP.js", "le": "Leader.js", "copyclip": "Copy.js"
        };
        for (var alias in expect) {
            var a = RGuiAction.getByCommand(alias);
            var sf = isNull(a) ? "-" : a.getScriptFile();
            check("alias " + alias, sf.endsWith("/" + expect[alias]), sf);
        }

        var focusAction = RGuiAction.getByScriptFile("scripts/View/CommandLineFocus/CommandLineFocus.js");
        if (!isNull(focusAction)) {
            check("space removed from 'focus command line'",
                  focusAction.getShortcutsString().indexOf("Space")===-1, focusAction.getShortcutsString());
        }

        // interface like AutoCAD:
        var tbNames = ["AcDrawToolBar", "AcModifyToolBar", "AcAnnotationToolBar", "AcBlockToolBar", "AcUtilitiesToolBar"];
        for (var t=0; t<tbNames.length; t++) {
            var tb = appWin.findChild(tbNames[t]);
            check("toolbar " + tbNames[t], !isNull(tb) && tb.actions().length>0 && tb.visible,
                  isNull(tb) ? "-" : (tb.actions().length + " buttons, visible=" + tb.visible));
        }
        var cadTb = appWin.findChild("CadToolBar");
        check("QCAD left toolbar hidden", isNull(cadTb) || !cadTb.visible);
        var keys = { "acosnap": "F3", "acortho": "F8", "gp": "Ctrl+1", "gm": "Ctrl+9" };
        for (var kc in keys) {
            var ka = RGuiAction.getByCommand(kc);
            var kstr = isNull(ka) ? "-" : ka.getShortcutsString();
            check("key " + keys[kc] + " -> " + kc, kstr.indexOf(keys[kc])!==-1, kstr);
        }
        var gridA = RGuiAction.getByScriptFile("scripts/View/ToggleGrid/ToggleGrid.js");
        check("key F7 -> grid", !isNull(gridA) && gridA.getShortcutsString().indexOf("F7")!==-1,
              isNull(gridA) ? "-" : gridA.getShortcutsString());
        check("dark interface", RSettings.getIntValue("SteteraCAD/ThemeVersion", 0)>=1,
              "theme=" + RSettings.getStringValue("Theme/ThemeName", "") + " appearance=" + RSettings.getStringValue("Ui/Appearance", ""));
        var layerDock = appWin.findChild("LayerListDock");
        check("layers panel visible", !isNull(layerDock) && layerDock.visible);
        var propDock = appWin.findChild("PropertyEditorDock");
        check("properties panel visible", !isNull(propDock) && propDock.visible);

        check("key listener available", typeof(RKeyListenerAdapter)!=="undefined");
        check("key listener installed", !isNull(AutoCadMode.keyAdapter));

        var di = appWin.getDocumentInterface();
        check("drawing open", !isNull(di));

        if (!isNull(di)) {
            var leCommand = objectFromPath("MainWindow::CommandLine::CommandEdit");

            // typing in the drawing goes to the command line:
            var view = di.getLastKnownViewWithFocus();
            var w = isNull(view) ? null : getRGraphicsView(view).getWidget();
            if (!isNull(w)) {
                w.setFocus(Qt.OtherFocusReason);
                QCoreApplication.processEvents();
                QCoreApplication.sendEvent(w, new QKeyEvent(QEvent.KeyPress, Qt.Key_L, Qt.NoModifier, "l"));
                QCoreApplication.processEvents();
                check("type 'l' in drawing -> command line", leCommand.text==="l", "'" + leCommand.text + "'");
            }

            // space in the command line confirms:
            leCommand.setFocus(Qt.OtherFocusReason);
            leCommand.text = "l";
            leCommand.cursorPosition = 1;
            QCoreApplication.sendEvent(leCommand, new QKeyEvent(QEvent.KeyPress, Qt.Key_Space, Qt.NoModifier, " "));
            QCoreApplication.processEvents();
            QCoreApplication.processEvents();
            var cur = di.getCurrentAction();
            var curName = (isNull(cur) || isNull(cur.getGuiAction())) ? "-" : cur.getGuiAction().getScriptFile();
            check("'l' + Space starts line", curName.endsWith("Line2P.js"), curName);

            // space in empty command line ends it:
            leCommand.text = "";
            QCoreApplication.sendEvent(leCommand, new QKeyEvent(QEvent.KeyPress, Qt.Key_Space, Qt.NoModifier, " "));
            QCoreApplication.processEvents();
            QCoreApplication.processEvents();
            cur = di.getCurrentAction();
            curName = (isNull(cur) || isNull(cur.getGuiAction())) ? "-" : cur.getGuiAction().getScriptFile();
            check("Space ends line", !curName.endsWith("Line2P.js"), curName);

            di.killAllActions();
            di.getDocument().setModified(false);
        }
    }
    catch (e) {
        check("exception", false, e.toString());
    }

    // the test window may be closed without saving the window layout:
    // apply the AutoCAD layout again on the next normal start:
    RSettings.setValue("SteteraCAD/LayoutVersion", 0);

    out.push(failed===0 ? "TOTUL OK" : ("ERORI: " + failed));

    var fileName = QDir.tempPath() + "/steteracad-mod-autocad-test.txt";
    writeTextFile(fileName, out.join("\n") + "\n");
    qDebug("SteteraCAD self test:\n" + out.join("\n"));

    appWin.close();
})();
