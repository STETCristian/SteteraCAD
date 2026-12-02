/**
 * SteteraCAD - "Mod AutoCAD"
 *
 * Makes SteteraCAD (QCAD Community) behave more like AutoCAD:
 *
 *  - white drawing background and no grid as defaults (applied once,
 *    can be changed again in Edit > Preferences)
 *  - commands are confirmed with Space as well as Enter
 *    ("l" + Space starts a line, like in AutoCAD)
 *  - Space with an empty command line ends the running command or
 *    repeats the last command when no command is running
 *  - typing while the mouse / focus is in the drawing goes straight into
 *    the command line (no need to click into the command line first)
 *  - the usual AutoCAD command aliases (L, C, PL, M, CO, RO, TR, EX, O, E,
 *    Z, ...), see AutoCadMode.aliases
 *
 * Everything is done from scripts: no change to the QCAD program itself.
 */

var AutoCadMode = AutoCadMode || {};

/**
 * Version of the defaults: increase to apply changed defaults again
 * (once) on the next start.
 */
AutoCadMode.defaultsVersion = 1;

/**
 * AutoCAD aliases: [ existing command, [ aliases ], description ].
 * An alias that belongs to another command is taken over (the other
 * command keeps its other names).
 */
AutoCadMode.aliases = [
    // draw:
    [ "line",          [ "l" ],                         "Linie" ],
    [ "polyline",      [ "pl", "pline" ],               "Polilinie" ],
    [ "circlecr",      [ "c" ],                         "Cerc (centru, rază)" ],
    [ "arc3",          [ "a", "arc" ],                  "Arc prin 3 puncte" ],
    [ "rectangle",     [ "rec", "rectang" ],            "Dreptunghi" ],
    [ "polygon",       [ "pol" ],                       "Poligon" ],
    [ "ellipse",       [ "el" ],                        "Elipsă" ],
    [ "spline",        [ "spl" ],                       "Spline" ],
    [ "point",         [ "po" ],                        "Punct" ],
    [ "hatch",         [ "h", "bh" ],                   "Hașură" ],
    [ "text",          [ "t", "dt", "mt", "mtext" ],    "Text" ],
    [ "edittext",      [ "ed", "ddedit", "textedit" ],  "Editare text" ],

    // modify:
    // must come before "accopy", which takes over "copy":
    [ "copy",          [ "copyclip" ],                  "Copiere în clipboard (Ctrl+C)" ],
    [ "acmove",        [ "m", "move" ],                 "Mutare" ],
    [ "accopy",        [ "co", "cp", "copy" ],          "Copiere (multiplă)" ],
    [ "rotate",        [ "ro" ],                        "Rotire" ],
    [ "scale",         [ "sc" ],                        "Scalare" ],
    [ "mirror",        [ "mi" ],                        "Oglindire" ],
    [ "offset",        [ "o" ],                         "Offset (paralelă)" ],
    [ "trim",          [ "tr", "ex" ],                  "Trim / Extend" ],
    [ "delete",        [ "e", "erase" ],                "Ștergere" ],
    [ "explode",       [ "x" ],                         "Explode" ],
    [ "round",         [ "f", "fillet" ],               "Racordare (fillet)" ],
    [ "bevel",         [ "cha" ],                       "Teșire (chamfer)" ],
    [ "stretch",       [ "s" ],                         "Stretch" ],
    [ "lengthen",      [ "len" ],                       "Lungire / scurtare" ],
    [ "brk",           [ "br" ],                        "Break (rupere între 2 puncte)" ],

    // blocks:
    [ "blockcreate",   [ "b", "block" ],                "Creare bloc" ],
    [ "blockinsert",   [ "i" ],                         "Inserare bloc" ],
    [ "blockedit",     [ "be" ],                        "Editare bloc" ],

    // dimensions:
    [ "dimlinear",     [ "dli" ],                       "Cotă liniară" ],
    [ "dimaligned",    [ "dal" ],                       "Cotă aliniată" ],
    [ "dimrad",        [ "dra" ],                       "Cotă rază" ],
    [ "dimdia",        [ "ddi" ],                       "Cotă diametru" ],
    [ "dimangular",    [ "dan" ],                       "Cotă unghi" ],
    [ "leader",        [ "le", "qleader" ],             "Leader (săgeată cu text)" ],

    // information:
    [ "infodist",      [ "di", "dist" ],                "Distanță" ],
    [ "infoarea",      [ "aa", "area" ],                "Arie" ],
    [ "infopos",       [ "id" ],                        "Coordonate punct" ],

    // view:
    [ "aczoom",        [ "z", "zoom" ],                 "Zoom (E/W/P/I/O)" ],
    [ "zoomauto",      [ "ze" ],                        "Zoom extents" ],
    [ "zoompan",       [ "p", "pan" ],                  "Pan" ],

    // panels:
    [ "gy",            [ "la", "layer" ],               "Panou Layere (pornit/oprit)" ],
    [ "gp",            [ "pr", "props", "properties" ], "Panou Proprietăți (Ctrl+1)" ],

    // edit / file:
    [ "undo",          [ "u" ],                         "Undo" ],
    [ "save",          [ "qsave" ],                     "Salvare" ],
    [ "print",         [ "plot" ],                      "Printare" ],

    // object snaps (typed while a command asks for a point):
    [ "snapend",           [ "end" ],                   "Snap capăt" ],
    [ "snapmiddle",        [ "mid" ],                   "Snap mijloc" ],
    [ "snapcenter",        [ "cen" ],                   "Snap centru" ],
    [ "snapintersection",  [ "int" ],                   "Snap intersecție" ],
    [ "snapperpendicular", [ "per" ],                   "Snap perpendicular" ],
    [ "snaptangential",    [ "tan" ],                   "Snap tangent" ],
    [ "snaponentity",      [ "nea" ],                   "Snap pe obiect" ],
    [ "snapfree",          [ "non" ],                   "Fără snap" ]
];

/**
 * Applies the SteteraCAD defaults once: white background, no grid.
 * The user can change them again in the preferences.
 */
AutoCadMode.applyDefaults = function() {
    if (RSettings.getIntValue("SteteraCAD/DefaultsVersion", 0) >= AutoCadMode.defaultsVersion) {
        return;
    }

    RSettings.setValue("GraphicsViewColors/BackgroundColor", new RColor(255, 255, 255));
    // colors that are readable on white (same as QCAD's first start dialog for white):
    RSettings.setValue("GraphicsViewColors/CrosshairColor", new RColor(178, 129, 0, 192));
    RSettings.setValue("GraphicsViewColors/TextLabelColor", new RColor(178, 129, 0));

    // grid off in all viewports:
    for (var i=0; i<4; i++) {
        RSettings.setValue("Grid/DisplayGrid0" + i, false);
    }

    RSettings.setValue("SteteraCAD/DefaultsVersion", AutoCadMode.defaultsVersion);
    qDebug("SteteraCAD: defaults applied (white background, no grid)");
};

AutoCadMode.postInit = function(basePath) {
    try { AutoCadMode.initAliases(); }
    catch (e) { qWarning("SteteraCAD: aliases: " + e); }

    try { AutoCadMode.initSpace(); }
    catch (e) { qWarning("SteteraCAD: space: " + e); }

    try { AutoCadMode.initCommandLine(); }
    catch (e) { qWarning("SteteraCAD: command line: " + e); }

    try { AutoCadMode.initLastCommand(); }
    catch (e) { qWarning("SteteraCAD: last command: " + e); }

    try { AutoCadMode.initTypeInDrawing(); }
    catch (e) { qWarning("SteteraCAD: typing in drawing: " + e); }
};

/**
 * \return True if a and b are the same GUI action.
 */
AutoCadMode.sameAction = function(a, b) {
    if (isNull(a) || isNull(b)) {
        return false;
    }
    if (a === b) {
        return true;
    }
    return a.getScriptFile() === b.getScriptFile() &&
           a.getMainCommand() === b.getMainCommand() &&
           a.text === b.text;
};

/**
 * Makes the given alias start the action of the given existing command.
 */
AutoCadMode.addAlias = function(targetCommand, alias) {
    alias = alias.toLowerCase();
    var target = RGuiAction.getByCommand(targetCommand);
    if (isNull(target)) {
        qWarning("SteteraCAD: command not found: " + targetCommand);
        return false;
    }

    // take the alias away from another action that uses it:
    var other = RGuiAction.getByCommand(alias);
    if (!isNull(other) && !AutoCadMode.sameAction(other, target)) {
        var otherCommands = other.getCommands();
        var keep = [];
        for (var i=0; i<otherCommands.length; i++) {
            if (otherCommands[i].toLowerCase() !== alias) {
                keep.push(otherCommands[i]);
            }
        }
        other.setCommands(keep);
    }

    var commands = target.getCommands();
    var found = false;
    for (var k=0; k<commands.length; k++) {
        if (commands[k].toLowerCase() === alias) {
            found = true;
            break;
        }
    }
    if (!found) {
        commands.push(alias);
        target.setCommands(commands);
    }
    return true;
};

AutoCadMode.initAliases = function() {
    for (var i=0; i<AutoCadMode.aliases.length; i++) {
        var a = AutoCadMode.aliases[i];
        for (var k=0; k<a[1].length; k++) {
            AutoCadMode.addAlias(a[0], a[1][k]);
        }
    }
};

/**
 * Space in the drawing: our Space action instead of QCAD's
 * "Focus on Command Line" (which keeps Ctrl+M).
 */
AutoCadMode.initSpace = function() {
    var focusAction = RGuiAction.getByScriptFile("scripts/View/CommandLineFocus/CommandLineFocus.js");
    if (!isNull(focusAction)) {
        focusAction.setShortcuts([ new QKeySequence("Ctrl+M") ]);
    }
};

AutoCadMode.getSpaceAction = function() {
    if (isNull(AutoCadMode.spaceAction)) {
        AutoCadMode.spaceAction = RGuiAction.getByScriptFile(includeBasePath + "/AcSpace.js");
    }
    if (isNull(AutoCadMode.spaceAction)) {
        AutoCadMode.spaceAction = RGuiAction.getByScriptFile("scripts/SteteraCAD/AutoCadMode/AcSpace.js");
    }
    return AutoCadMode.spaceAction;
};

AutoCadMode.getCommandEdit = function() {
    return objectFromPath("MainWindow::CommandLine::CommandEdit");
};

/**
 * Space in the command line confirms the command, like Enter.
 * Space in an empty command line: like Space in the drawing.
 */
AutoCadMode.initCommandLine = function() {
    var leCommand = AutoCadMode.getCommandEdit();
    if (isNull(leCommand)) {
        qWarning("SteteraCAD: command line not found");
        return;
    }

    leCommand.textEdited.connect(function(text) {
        if (text.length===0 || text.charAt(text.length-1)!==" ") {
            return;
        }
        // only when the space was typed at the end:
        if (leCommand.cursorPosition !== text.length) {
            return;
        }

        var cmd = text.replace(/\s+$/, "");

        if (cmd.length===0) {
            // space in empty command line:
            leCommand.clear();
            var spaceAction = AutoCadMode.getSpaceAction();
            if (!isNull(spaceAction)) {
                spaceAction.slotTrigger();
            }
            return;
        }

        // text with spaces (e.g. a text value) or math expression (=...):
        // space is part of the input:
        if (/\s/.test(cmd) || cmd.charAt(0)==="=") {
            return;
        }

        leCommand.text = cmd;
        if (isFunction(leCommand.triggerCommand)) {
            leCommand.triggerCommand(cmd);
        }
        else {
            leCommand.commandConfirmed(cmd);
        }
    });
};

/**
 * Remembers the last command that started a tool (for Space = repeat).
 */
AutoCadMode.initLastCommand = function() {
    var appWin = RMainWindowQt.getMainWindow();
    appWin.userCommand.connect(function(message) {
        if (isNull(message) || message.length===0) {
            return;
        }
        var cmd = message.toLowerCase();
        if (cmd==="escape") {
            return;
        }
        var action = RGuiAction.getByCommand(cmd);
        if (isNull(action) || action.isOverride()) {
            return;
        }
        appWin.setProperty("SteteraCADLastCommand", cmd);
    });
};

/**
 * Keys typed while the drawing has the focus go into the command line.
 */
AutoCadMode.initTypeInDrawing = function() {
    if (typeof(RKeyListenerAdapter)==="undefined") {
        qWarning("SteteraCAD: RKeyListenerAdapter not available: typing in drawing not redirected");
        return;
    }

    var appWin = RMainWindowQt.getMainWindow();
    AutoCadMode.keyAdapter = new RKeyListenerAdapter();
    appWin.addKeyListener(AutoCadMode.keyAdapter);
    AutoCadMode.keyAdapter.keyPressEvent.connect(function(event) {
        try {
            AutoCadMode.redirectKey(event);
        }
        catch (e) {
            qWarning("SteteraCAD: redirectKey: " + e);
        }
    });

    AutoCadMode.keyLogTimer = new QTimer(appWin);
    AutoCadMode.keyLogTimer.singleShot = true;
    AutoCadMode.keyLogTimer.interval = 0;
    AutoCadMode.keyLogTimer.timeout.connect(function() {
        appWin.clearKeyLog();
    });
};

AutoCadMode.redirectKey = function(event) {
    if (isNull(event)) {
        return;
    }

    var mods = event.modifiers().valueOf();
    var noMods = Qt.ControlModifier.valueOf() | Qt.AltModifier.valueOf() | Qt.MetaModifier.valueOf();
    if ((mods & noMods) !== 0) {
        return;
    }

    var txt = event.text();
    if (isNull(txt) || txt.length!==1) {
        return;
    }
    var code = txt.charCodeAt(0);
    // printable characters only (no space, no control characters):
    if (code<=32 || code===127) {
        return;
    }

    var leCommand = AutoCadMode.getCommandEdit();
    if (isNull(leCommand) || !leCommand.visible || leCommand.focus) {
        return;
    }

    if (!isNull(QApplication.activeModalWidget())) {
        return;
    }

    var appWin = RMainWindowQt.getMainWindow();
    if (isNull(appWin.getDocumentInterface())) {
        return;
    }

    leCommand.setFocus(Qt.OtherFocusReason);
    leCommand.text = leCommand.text + txt;

    // QCAD would also record the key for its two letter shortcuts
    // (e.g. "l,i"): clear that, the command line handles the input now:
    if (!isNull(AutoCadMode.keyLogTimer)) {
        AutoCadMode.keyLogTimer.start();
    }
};

/**
 * \return Text with the list of available aliases (for the documentation).
 */
AutoCadMode.getAliasList = function() {
    var ret = [];
    for (var i=0; i<AutoCadMode.aliases.length; i++) {
        var a = AutoCadMode.aliases[i];
        ret.push(a[1].join(", ").toUpperCase() + " = " + a[2]);
    }
    return ret.join("\n");
};
