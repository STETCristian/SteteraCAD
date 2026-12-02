/**
 * SteteraCAD - self test for the Model / Layout tabs.
 *
 * Run (Windows):
 *   qcad.exe -exec scripts\SteteraCAD\Layouts\Tests\LayoutsSelfTest.js
 *
 * - opens Tests\LayoutsTest.dxf (3 layouts, 4 viewports), checks tabs,
 *   viewports and switching between model and layouts
 * - saves it as DXF and (if the DWG converter is installed) as DWG,
 *   reopens the files and checks that the layouts are still there
 * - optional: drawings listed in %TEMP%\steteracad-layouts-test-files.txt
 *   (one path per line) are opened and their layouts are listed
 *
 * Writes the result to %TEMP%\steteracad-layouts-test.txt and closes
 * the program.
 */
include("scripts/File/NewFile/NewFile.js");
include("scripts/SteteraCAD/Layouts/LayoutTabs.js");

(function() {
    var out = [];
    var failed = 0;
    function check(name, ok, info) {
        out.push((ok ? "OK   " : "FAIL ") + name + (isNull(info) ? "" : " (" + info + ")"));
        if (!ok) {
            failed++;
        }
    }
    function processEvents() {
        for (var n=0; n<5; n++) {
            QCoreApplication.processEvents();
        }
    }

    var appWin = RMainWindowQt.getMainWindow();
    var tmp = QDir.tempPath();

    function openDrawing(fileName) {
        var mdi = NewFile.createMdiChild(fileName, "", undefined, undefined, true);
        processEvents();
        LayoutTabs.refresh();
        processEvents();
        return mdi;
    }

    function closeDrawing() {
        var di = appWin.getDocumentInterface();
        if (!isNull(di)) {
            di.getDocument().setModified(false);
        }
        var mdiArea = appWin.getMdiArea();
        mdiArea.closeActiveSubWindow();
        processEvents();
    }

    function describe(di) {
        var doc = di.getDocument();
        var layouts = LayoutsDoc.getLayouts(doc);
        var parts = [];
        for (var i=0; i<layouts.length; i++) {
            var vps = LayoutsDoc.getViewports(doc, layouts[i].blockId);
            var n = doc.queryBlockEntities(layouts[i].blockId).length;
            parts.push(layouts[i].name + " [" + n + " ent, " + vps.length + " vp]");
        }
        return parts;
    }

    function tabNames(mdi) {
        var ctrl = LayoutTabs.getController(mdi);
        if (isNull(ctrl)) {
            return [];
        }
        var ret = [];
        for (var i=0; i<ctrl.tabBar.count; i++) {
            ret.push(ctrl.tabBar.tabText(i));
        }
        return ret;
    }

    function checkLayouts(prefix, mdi) {
        var di = mdi.getDocumentInterface();
        var names = tabNames(mdi);
        check(prefix + ": tabs", names.join("|")==="Model|Planșă 1|Plan parter|Detalii", names.join("|"));
        var d = describe(di);
        check(prefix + ": viewports", d.join("|").indexOf("Plan parter [") !== -1
              && d[1].indexOf("2 vp")!==-1 && d[0].indexOf("1 vp")!==-1 && d[2].indexOf("1 vp")!==-1, d.join(", "));
        return di;
    }

    try {
        check("QTabBar available", typeof(QTabBar)!=="undefined");
        check("RViewportEntity available", typeof(RViewportEntity)!=="undefined");
        out.push("--   block listener in this script engine: " + (!isNull(LayoutTabs.blockListener)));

        var testFile = new QFileInfo("scripts/SteteraCAD/Layouts/Tests/LayoutsTest.dxf").absoluteFilePath();
        var mdi = openDrawing(testFile);
        check("test drawing open", !isNull(mdi));
        var di = checkLayouts("DXF", mdi);
        var doc = di.getDocument();

        // switch to layout 2 and back:
        var ctrl = LayoutTabs.getController(mdi);
        if (!isNull(ctrl)) {
            ctrl.tabBar.setCurrentIndex(2);
            processEvents();
            check("switch to layout", doc.getCurrentBlockId()===ctrl.items[2].blockId,
                  doc.getBlockName(doc.getCurrentBlockId()));
            var view = di.getLastKnownViewWithFocus();
            if (!isNull(view)) {
                check("layout zoom", true, "factor " + view.getFactor().toFixed(3));
            }
            ctrl.tabBar.setCurrentIndex(0);
            processEvents();
            check("switch to model", doc.getCurrentBlockId()===doc.getModelSpaceBlockId());
        }

        // save as DXF, reopen:
        var dxfOut = tmp + "/steteracad-layouts-test.dxf";
        QFile.remove(dxfOut);
        var ctx = LayoutsDoc.prepareExport(doc);
        var ok = di.exportFile(dxfOut, "", false);
        LayoutsDoc.finishExport(doc, ctx);
        check("export DXF", ok);
        check("layout names restored", describe(di).length===3, describe(di).join(", "));
        check("post process DXF", LayoutsDoc.postProcessDxf(dxfOut, ctx));
        closeDrawing();

        mdi = openDrawing(dxfOut);
        checkLayouts("DXF saved+reopened", mdi);
        closeDrawing();

        // save as DWG, reopen:
        if (typeof(DwgImportExport)!=="undefined" && isFunction(DwgImportExport.saveDwg)) {
            mdi = openDrawing(testFile);
            di = mdi.getDocumentInterface();
            var dwgOut = tmp + "/steteracad-layouts-test.dwg";
            QFile.remove(dwgOut);
            ok = DwgImportExport.saveDwg(di, dwgOut, false);
            check("save DWG", ok);
            closeDrawing();
            if (ok) {
                mdi = openDrawing(dwgOut);
                checkLayouts("DWG saved+reopened", mdi);
                closeDrawing();
            }
        }
        else {
            out.push("--   DWG: add-on DwgSupport not loaded, skipped");
        }

        // optional: user drawings:
        var listFile = tmp + "/steteracad-layouts-test-files.txt";
        if (new QFileInfo(listFile).exists()) {
            var lines = readTextFile(listFile).split("\n");
            for (var i=0; i<lines.length; i++) {
                var f = lines[i].trim();
                if (f.length===0) {
                    continue;
                }
                mdi = openDrawing(f);
                if (isNull(mdi)) {
                    check("open " + f, false);
                    continue;
                }
                di = mdi.getDocumentInterface();
                out.push("INFO " + new QFileInfo(f).fileName() + ": tabs " + tabNames(mdi).join(" | "));
                out.push("     " + describe(di).join(", "));
                if (f.toLowerCase().endsWith(".dwg") && typeof(DwgImportExport)!=="undefined") {
                    var copy = tmp + "/steteracad-layouts-copy-" + i + ".dwg";
                    QFile.remove(copy);
                    ok = DwgImportExport.saveDwg(di, copy, false);
                    closeDrawing();
                    check("save copy " + copy, ok);
                    if (ok) {
                        mdi = openDrawing(copy);
                        out.push("INFO copy: tabs " + tabNames(mdi).join(" | "));
                        out.push("     " + describe(mdi.getDocumentInterface()).join(", "));
                        closeDrawing();
                    }
                }
                else {
                    closeDrawing();
                }
            }
        }
    }
    catch (e) {
        check("exception", false, e.toString() + (isNull(e.stack) ? "" : "\n" + e.stack));
    }

    out.push(failed===0 ? "TOTUL OK" : ("ERORI: " + failed));

    var fileName = tmp + "/steteracad-layouts-test.txt";
    writeTextFile(fileName, out.join("\n") + "\n");
    qDebug("SteteraCAD layouts self test:\n" + out.join("\n"));

    appWin.close();
})();
