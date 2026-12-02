/**
 * SteteraCAD - Model / Layout tabs: post init (global script engine).
 *
 * Installs a block listener which creates / updates the Model / Layout
 * tab bar below the drawing whenever a drawing is shown or its blocks
 * change (see LayoutTabs.js). Layouts of DWG / DXF files are read when
 * the drawing is shown for the first time.
 */
function postInit(basePath) {
    include(basePath + "/LayoutTabs.js");

    var appWin = RMainWindowQt.getMainWindow();
    if (isNull(appWin)) {
        return;
    }
    try {
        var adapter = new RBlockListenerAdapter();
        appWin.addBlockListener(adapter);
        adapter.blocksUpdated.connect(function(di) { LayoutTabs.refresh(); });
        adapter.currentBlockSet.connect(function(di) { LayoutTabs.refresh(); });
        LayoutTabs.blockListener = adapter;
    } catch (e) {
        qWarning("SteteraCAD Layouts: cannot install block listener: " + e);
    }
}
