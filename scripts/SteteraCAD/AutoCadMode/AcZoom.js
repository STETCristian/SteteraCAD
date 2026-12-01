/**
 * SteteraCAD - Zoom like AutoCAD ZOOM: Z + Space, then
 * E (extents / all), W (window), P (previous), I (in), O (out).
 */
include("scripts/EAction.js");

function AcZoom(guiAction) {
    EAction.call(this, guiAction);
}

AcZoom.prototype = new EAction();

AcZoom.options = {
    "e": "zoomauto",
    "a": "zoomauto",
    "w": "zoomwindow",
    "p": "zoomprevious",
    "i": "zoomin",
    "o": "zoomout"
};

AcZoom.prototype.beginEvent = function() {
    EAction.prototype.beginEvent.call(this);
    this.getDocumentInterface().setClickMode(RAction.PickingDisabled);
    this.setCommandPrompt("Zoom [E]xtents / [W]indow / [P]revious / [I]n / [O]ut");
    this.setLeftMouseTip("");
    this.setRightMouseTip(EAction.trCancel);
};

AcZoom.prototype.commandEvent = function(event) {
    var cmd = event.getCommand().toLowerCase();
    var target = AcZoom.options[cmd.charAt(0)];
    if (isNull(target) || cmd.length===0) {
        return;
    }
    event.accept();
    this.terminate();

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
