/**
 * SteteraCAD - F3: object snap on / off (like AutoCAD).
 * On = QCAD auto snap, off = free.
 */
include("AcToggle.js");

function AcOsnap(guiAction) {
    AcToggle.call(this, guiAction);
}

AcOsnap.prototype = new AcToggle();

AcOsnap.prototype.beginEvent = function() {
    // snap is "on" when free snap is NOT checked:
    var free = RGuiAction.getByCommand("snapfree");
    var isOff = !isNull(free) && free.checked===true;
    AcToggle.toggle(this, "snapfree", "snapfree", "snapauto");
    EAction.handleUserMessage(isOff ? "Snap PORNIT" : "Snap OPRIT");
};
