/**
 * SteteraCAD - Space key, like in AutoCAD:
 *  - a command is running: end it (like pressing Esc until it stops)
 *  - no command is running: repeat the last command
 */
include("scripts/EAction.js");

function AcSpace(guiAction) {
    EAction.call(this, guiAction);
}

AcSpace.prototype = new EAction();

AcSpace.prototype.beginEvent = function() {
    EAction.prototype.beginEvent.call(this);

    var appWin = EAction.getMainWindow();
    appWin.clearKeyLog();

    var base = this.getOverrideBase();
    if (!isNull(base) && !isNull(base.getGuiAction()) && !base.isTerminated()) {
        // end the running command:
        for (var i=0; i<6 && !base.isTerminated(); i++) {
            base.escapeEvent();
        }
        this.terminate();
        return;
    }

    // repeat the last command:
    var last = appWin.property("SteteraCADLastCommand");
    this.terminate();
    if (isNull(last) || last.length===0) {
        return;
    }

    // start it after this action has ended:
    var timer = new QTimer(appWin);
    timer.singleShot = true;
    timer.interval = 0;
    timer.timeout.connect(function() {
        RGuiAction.triggerByCommand(last);
        timer.deleteLater();
    });
    timer.start();
};
