/**
 * SteteraCAD - helper for on/off keys (F3 object snap, F8 ortho):
 * starts command 'on' or 'off' depending on the checked state of the
 * action of command 'check'.
 */
include("scripts/EAction.js");

function AcToggle(guiAction) {
    EAction.call(this, guiAction);
}

AcToggle.prototype = new EAction();

AcToggle.toggle = function(action, check, on, off) {
    var a = RGuiAction.getByCommand(check);
    var target = (!isNull(a) && a.checked===true) ? off : on;

    action.terminate();

    var appWin = EAction.getMainWindow();
    var timer = new QTimer(appWin);
    timer.singleShot = true;
    timer.interval = 0;
    timer.timeout.connect(function() {
        RGuiAction.triggerByCommand(target);
        timer.deleteLater();
    });
    timer.start();
};
