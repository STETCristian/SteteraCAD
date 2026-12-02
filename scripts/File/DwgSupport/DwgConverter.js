/**
 * Copyright (c) 2026 SteteraCAD contributors.
 *
 * This file is part of SteteraCAD, a fork of QCAD Community Edition.
 *
 * SteteraCAD is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * SteteraCAD is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 */

/**
 * \class DwgConverter
 * \brief Converts DWG <-> DXF by running an external converter program.
 *
 * Supported converters (separate programs, installed by the user):
 *  - ODA File Converter (free download from opendesign.com, closed source)
 *  - LibreDWG (GPL, programs dwg2dxf / dxf2dwg)
 *
 * The converter is run as a separate process, the drawing is exchanged
 * through temporary DXF files which are then read / written by the
 * built-in DXF importer / exporter.
 */
function DwgConverter() {
}

DwgConverter.ODA = "oda";
DwgConverter.LIBREDWG = "libredwg";

DwgConverter.odaDownloadUrl = "https://www.opendesign.com/guestfiles/oda_file_converter";
DwgConverter.libreDwgUrl = "https://www.gnu.org/software/libredwg/";

// DXF version used when ODA converts DWG -> DXF. ACAD2013 DXF is UTF-8 and
// keeps Romanian diacritics (ACAD2000 turned s-comma / t-comma into ?).
// Not ACAD2018: its MTEXT "Embedded Object" (101) subsection is misread by
// dxflib (text height overwritten, giant texts, drawing extents wrong).
DwgConverter.getDxfVersion = function() {
    return RSettings.getStringValue("DwgSupport/DxfVersion", "ACAD2013");
};

// DWG version written by ODA when saving (ACAD2013 = R27, opens in
// AutoCAD 2013 and newer):
DwgConverter.getDwgVersion = function() {
    return RSettings.getStringValue("DwgSupport/DwgVersion", "ACAD2013");
};

DwgConverter.isWindows = function() {
    return RS.getSystemId()==="win";
};

DwgConverter.fileExists = function(path) {
    if (isNull(path) || path.length===0) {
        return false;
    }
    var fi = new QFileInfo(path);
    return fi.exists() && fi.isFile();
};

/**
 * \return Type of converter (DwgConverter.ODA or DwgConverter.LIBREDWG)
 * based on the file name of the program.
 */
DwgConverter.getConverterType = function(path) {
    var name = new QFileInfo(path).fileName().toLowerCase();
    if (name.indexOf("dwg2dxf")!==-1 || name.indexOf("dxf2dwg")!==-1) {
        return DwgConverter.LIBREDWG;
    }
    return DwgConverter.ODA;
};

/**
 * Searches the usual installation folders of ODA File Converter.
 */
DwgConverter.findOda = function() {
    var candidates = [];
    if (DwgConverter.isWindows()) {
        var bases = [ "C:/Program Files/ODA", "C:/Program Files (x86)/ODA" ];
        var env = QProcessEnvironment.systemEnvironment();
        if (env.contains("ProgramFiles")) {
            bases.unshift(QDir.fromNativeSeparators(env.value("ProgramFiles")) + "/ODA");
        }
        for (var b=0; b<bases.length; b++) {
            var dir = new QDir(bases[b]);
            if (!dir.exists()) {
                continue;
            }
            var subDirs = dir.entryList(["ODAFileConverter*"],
                makeQDirFilters(QDir.Dirs, QDir.NoDotAndDotDot),
                makeQDirSortFlags(QDir.Name));
            // newest version last -> try newest first:
            for (var i=subDirs.length-1; i>=0; i--) {
                candidates.push(bases[b] + "/" + subDirs[i] + "/ODAFileConverter.exe");
            }
        }
    }
    else {
        candidates.push("/usr/bin/ODAFileConverter");
        candidates.push("/usr/local/bin/ODAFileConverter");
        candidates.push("/Applications/ODAFileConverter.app/Contents/MacOS/ODAFileConverter");
    }

    for (var k=0; k<candidates.length; k++) {
        if (DwgConverter.fileExists(candidates[k])) {
            return candidates[k];
        }
    }
    return undefined;
};

/**
 * Searches the usual installation folders of LibreDWG.
 */
DwgConverter.findLibreDwg = function() {
    var candidates = [];
    if (DwgConverter.isWindows()) {
        var appDir = QDir.fromNativeSeparators(RSettings.getApplicationPath());
        candidates.push(appDir + "/libredwg/dwg2dxf.exe");
        candidates.push("C:/Program Files/LibreDWG/dwg2dxf.exe");
        candidates.push("C:/Program Files/libredwg/bin/dwg2dxf.exe");
        candidates.push("C:/libredwg/dwg2dxf.exe");
    }
    else {
        candidates.push("/usr/bin/dwg2dxf");
        candidates.push("/usr/local/bin/dwg2dxf");
        candidates.push("/opt/homebrew/bin/dwg2dxf");
    }
    for (var k=0; k<candidates.length; k++) {
        if (DwgConverter.fileExists(candidates[k])) {
            return candidates[k];
        }
    }
    return undefined;
};

/**
 * \return Path of the converter program to use or undefined if none was found.
 * A path configured by the user takes priority, then ODA, then LibreDWG.
 */
DwgConverter.getConverterPath = function() {
    var configured = RSettings.getStringValue("DwgSupport/ConverterPath", "");
    if (DwgConverter.fileExists(configured)) {
        return configured;
    }
    var p = DwgConverter.findOda();
    if (!isNull(p)) {
        return p;
    }
    return DwgConverter.findLibreDwg();
};

/**
 * Lets the user pick the converter program. Stores the choice.
 * \return Chosen path or undefined.
 */
DwgConverter.chooseConverter = function(parent) {
    var filter = DwgConverter.isWindows()
        ? "ODAFileConverter.exe / dwg2dxf.exe (*.exe)"
        : "ODAFileConverter / dwg2dxf (*)";
    var startDir = DwgConverter.isWindows() ? "C:/Program Files" : "/usr/bin";
    var current = DwgConverter.getConverterPath();
    if (!isNull(current)) {
        startDir = new QFileInfo(current).absolutePath();
    }
    var path = QFileDialog.getOpenFileName(parent,
        "Alege programul de conversie DWG (ODAFileConverter sau dwg2dxf)",
        startDir, filter);
    if (isNull(path) || path.length===0) {
        return undefined;
    }
    RSettings.setValue("DwgSupport/ConverterPath", path);
    return path;
};

/**
 * Explains that no converter is installed and offers to pick one.
 * \return Converter path or undefined.
 */
DwgConverter.askForConverter = function() {
    var appWin = RMainWindowQt.getMainWindow();
    var msg = new QMessageBox(appWin);
    msg.icon = QMessageBox.Warning;
    msg.windowTitle = "Lipsește convertorul DWG";
    msg.text = "Pentru a deschide și salva fișiere DWG, SteteraCAD folosește un program "
        + "gratuit de conversie, care nu a fost găsit pe acest calculator.";
    msg.informativeText = "Instalați <b>ODA File Converter</b> (gratuit) de la:<br/>"
        + "<a href='" + DwgConverter.odaDownloadUrl + "'>" + DwgConverter.odaDownloadUrl + "</a><br/><br/>"
        + "Sau, dacă îl aveți deja instalat în alt loc, apăsați „Caută programul...” "
        + "și alegeți fișierul ODAFileConverter.exe (sau dwg2dxf.exe din LibreDWG).";
    msg.textFormat = Qt.RichText;
    var browseButton = msg.addButton("Caută programul...", QMessageBox.AcceptRole);
    var downloadButton = msg.addButton("Deschide pagina de descărcare", QMessageBox.HelpRole);
    msg.addButton("Renunță", QMessageBox.RejectRole);
    msg.exec();
    var clicked = msg.clickedButton();
    var ret = undefined;
    if (clicked===browseButton) {
        ret = DwgConverter.chooseConverter(appWin);
    }
    else if (clicked===downloadButton) {
        QDesktopServices.openUrl(new QUrl(DwgConverter.odaDownloadUrl));
    }
    destrDialog(msg);
    return ret;
};

/**
 * \return Converter path, asking the user if necessary.
 */
DwgConverter.getOrAskConverterPath = function() {
    var p = DwgConverter.getConverterPath();
    if (isNull(p)) {
        p = DwgConverter.askForConverter();
    }
    return p;
};

/**
 * Creates a new, empty temporary folder.
 */
DwgConverter.createTempDir = function() {
    var base = QDir.fromNativeSeparators(RSettings.getTempLocation()) + "/SteteraCAD-DWG";
    var name = base + "/" + new Date().getTime() + "-" + Math.floor(Math.random()*1000000);
    new QDir().mkpath(name);
    return name;
};

DwgConverter.removeDir = function(path) {
    if (isNull(path) || path.length===0 || path.indexOf("SteteraCAD-DWG")===-1) {
        // safety: only remove our own temporary folders:
        return;
    }
    var dir = new QDir(path);
    if (!dir.exists()) {
        return;
    }
    var subDirs = dir.entryList(makeQDirFilters(QDir.Dirs, QDir.NoDotAndDotDot), makeQDirSortFlags(QDir.NoSort));
    for (var i=0; i<subDirs.length; i++) {
        DwgConverter.removeDir(path + "/" + subDirs[i]);
    }
    var files = dir.entryList(makeQDirFilters(QDir.Files, QDir.Hidden, QDir.System), makeQDirSortFlags(QDir.NoSort));
    for (var k=0; k<files.length; k++) {
        QFile.remove(path + "/" + files[k]);
    }
    new QDir().rmdir(path);
};

/**
 * Runs the given program and waits for it to finish.
 * \return Object { ok, output }
 */
DwgConverter.runProcess = function(program, args) {
    qDebug("DwgConverter: running: ", program, args.join(" "));
    var process = new QProcess();
    if (!isNull(QProcess.MergedChannels)) {
        process.setProcessChannelMode(QProcess.MergedChannels);
    }
    process.start(program, args);
    if (!process.waitForStarted(30000)) {
        return { ok: false, output: "Programul nu a putut fi pornit: " + program };
    }
    // conversion of big drawings can take a while (max. 10 minutes):
    var finished = process.waitForFinished(600000);
    var output = DwgConverter.readDeviceText(process);
    if (!finished) {
        process.kill();
        return { ok: false, output: "Conversia a durat prea mult și a fost oprită.\n" + output };
    }
    return { ok: process.exitStatus()===QProcess.NormalExit, output: output };
};

/**
 * Finds the first file with the given suffix in the given folder.
 */
DwgConverter.findFileWithSuffix = function(dirPath, suffix) {
    var dir = new QDir(dirPath);
    var files = dir.entryList(["*." + suffix, "*." + suffix.toUpperCase()],
        makeQDirFilters(QDir.Files), makeQDirSortFlags(QDir.Name));
    if (files.length===0) {
        return undefined;
    }
    var f = dirPath + "/" + files[0];
    if (new QFileInfo(f).size()===0) {
        return undefined;
    }
    return f;
};

/**
 * Converts a file between DWG and DXF.
 *
 * \param inputFile Path of the input file (.dwg or .dxf)
 * \param outputType "DXF" or "DWG"
 * \param workDir Empty temporary folder to work in
 *
 * \return Object { ok, file, error }. file is the converted file inside workDir.
 */
DwgConverter.convert = function(inputFile, outputType, workDir) {
    var converter = DwgConverter.getOrAskConverterPath();
    if (isNull(converter)) {
        return { ok: false, error: "Nu este instalat niciun program de conversie DWG (ODA File Converter)." };
    }

    var inSuffix = (outputType==="DXF") ? "dwg" : "dxf";
    var outSuffix = outputType.toLowerCase();

    // copy the input to a simple ASCII file name in a separate folder.
    // this avoids problems with spaces, diacritics and other files in the
    // same folder (ODA converts whole folders):
    var inDir = workDir + "/in";
    var outDir = workDir + "/out";
    new QDir().mkpath(inDir);
    new QDir().mkpath(outDir);
    var tmpIn = inDir + "/drawing." + inSuffix;
    if (!QFile.copy(inputFile, tmpIn)) {
        return { ok: false, error: "Nu pot copia fișierul în dosarul temporar:\n" + inputFile };
    }

    var res;
    if (DwgConverter.getConverterType(converter)===DwgConverter.LIBREDWG) {
        var program = converter;
        if (outputType==="DWG") {
            // dxf2dwg is installed next to dwg2dxf:
            program = new QFileInfo(converter).absolutePath() + "/"
                + new QFileInfo(converter).fileName().replace(/dwg2dxf/i, "dxf2dwg");
        }
        res = DwgConverter.runProcess(program, ["-y", "-o", outDir + "/drawing." + outSuffix, tmpIn]);
    }
    else {
        // ODAFileConverter <in folder> <out folder> <version> <type> <recurse> <audit> [filter]
        var version = (outputType==="DXF") ? DwgConverter.getDxfVersion() : DwgConverter.getDwgVersion();
        res = DwgConverter.runProcess(converter, [
            QDir.toNativeSeparators(inDir),
            QDir.toNativeSeparators(outDir),
            version, outputType, "0", "1", "*." + inSuffix.toUpperCase()
        ]);
    }

    var outFile = DwgConverter.findFileWithSuffix(outDir, outSuffix);
    if (isNull(outFile)) {
        var err = "Conversia " + inSuffix.toUpperCase() + " → " + outputType + " a eșuat.";
        if (!isNull(res.output) && res.output.length>0) {
            err += "\n\nMesajul convertorului:\n" + res.output.substring(0, 2000);
        }
        // ODA also writes an error report next to the output:
        var errFile = DwgConverter.findFileWithSuffix(outDir, "err");
        if (!isNull(errFile)) {
            var errText = DwgConverter.readTextFileLatin1(errFile);
            if (!isNull(errText)) {
                err += "\n\n" + errText.substring(0, 2000);
            }
        }
        return { ok: false, error: err };
    }

    return { ok: true, file: outFile };
};

DwgConverter.setLatin1 = function(ts) {
    if (RSettings.getQtVersion() >= 0x060000) {
        ts.setEncoding(QStringConverter.Latin1);
    }
    else {
        ts.setCodec("ISO-8859-1");
    }
};

/**
 * Reads all remaining text of a QIODevice (e.g. a finished QProcess).
 */
DwgConverter.readDeviceText = function(device) {
    try {
        var ts = new QTextStream(device);
        DwgConverter.setLatin1(ts);
        return ts.readAll();
    } catch (e) {
        return "";
    }
};

/**
 * Reads a text file byte by byte (Latin-1), so that writing it back with
 * writeTextFileLatin1 does not change any byte.
 */
DwgConverter.readTextFileLatin1 = function(fileName) {
    var file = new QFile(fileName);
    if (!file.open(makeQIODeviceOpenMode(QIODevice.ReadOnly))) {
        return undefined;
    }
    var ts = new QTextStream(file);
    DwgConverter.setLatin1(ts);
    var ret = ts.readAll();
    file.close();
    return ret;
};

DwgConverter.writeTextFileLatin1 = function(fileName, str) {
    var file = new QFile(fileName);
    if (!file.open(makeQIODeviceOpenMode(QIODevice.WriteOnly, QIODevice.Truncate))) {
        return false;
    }
    var ts = new QTextStream(file);
    DwgConverter.setLatin1(ts);
    ts.writeString(str);
    ts.flush();
    file.close();
    return true;
};

/**
 * The built-in DXF exporter always writes $HANDSEED FFFF. For drawings
 * with handles above that (big drawings from AutoCAD), the converter
 * then creates objects with colliding handles and aborts. This sets
 * $HANDSEED to the highest handle used in the file + 1.
 *
 * \return true if the file was changed.
 */
DwgConverter.fixHandseed = function(dxfFile) {
    var s = DwgConverter.readTextFileLatin1(dxfFile);
    if (isNull(s) || s.length===0) {
        return false;
    }
    var lines = s.split("\n");
    var maxHandle = 0;
    var seedIndex = -1;
    for (var i=0; i+1<lines.length; i+=2) {
        var code = lines[i].trim();
        if (code==="5" || code==="105") {
            var h = parseInt(lines[i+1].trim(), 16);
            if (!isNaN(h) && h>maxHandle) {
                maxHandle = h;
            }
        }
        else if (code==="9" && lines[i+1].trim()==="$HANDSEED" && i+3<lines.length) {
            seedIndex = i+3;
        }
    }
    if (seedIndex<0) {
        return false;
    }
    var current = parseInt(lines[seedIndex].trim(), 16);
    if (!isNaN(current) && current>maxHandle) {
        return false;
    }
    var cr = lines[seedIndex].endsWith("\r") ? "\r" : "";
    lines[seedIndex] = (maxHandle+1).toString(16).toUpperCase() + cr;
    qDebug("DwgSupport: $HANDSEED set to " + (maxHandle+1).toString(16));
    return DwgConverter.writeTextFileLatin1(dxfFile, lines.join("\n"));
};

DwgConverter.showError = function(title, text) {
    qWarning("DwgConverter: " + text);
    var appWin = RMainWindowQt.getMainWindow();
    if (!isNull(appWin)) {
        appWin.handleUserWarning(text);
        QMessageBox.warning(appWin, title, text);
    }
};
