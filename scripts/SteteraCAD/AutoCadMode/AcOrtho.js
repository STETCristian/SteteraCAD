/**
 * SteteraCAD - F8: ortho on / off (like AutoCAD).
 */
include("AcToggle.js");

function AcOrtho(guiAction) {
    AcToggle.call(this, guiAction);
}

AcOrtho.prototype = new AcToggle();

AcOrtho.prototype.beginEvent = function() {
    var ortho = RGuiAction.getByCommand("restrictorthogonal");
    var isOn = !isNull(ortho) && ortho.checked===true;
    AcToggle.toggle(this, "restrictorthogonal", "restrictorthogonal", "restrictoff");
    EAction.handleUserMessage(isOn ? "Ortho OPRIT" : "Ortho PORNIT");
};
