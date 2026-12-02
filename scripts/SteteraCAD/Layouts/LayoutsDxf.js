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
 * Model / Layout support: DXF level (pure ECMAScript, no Qt / QCAD API,
 * so that it can be tested outside of the application).
 *
 * The built-in DXF importer (dxflib) reads the content of the layouts
 * (blocks *Paper_Space, *Paper_Space0, ...) but not the layout names,
 * the page setup or the VIEWPORT entities. The built-in DXF exporter
 * writes neither layouts nor viewports.
 *
 * - readLayouts: reads layout names, page setup and viewports from DXF text
 *   (as written by AutoCAD or the ODA File Converter).
 * - postProcess: turns the layout blocks of a DXF file written by the
 *   built-in exporter back into real layouts (BLOCK_RECORD, LAYOUT objects,
 *   paper space entities, VIEWPORT entities).
 *
 * DXF text is handled as Latin-1 strings (one character per byte), see
 * DwgConverter.readTextFileLatin1.
 */
var LayoutsDxf = {};

/** Custom property title used to store layout information in blocks. */
LayoutsDxf.propertyTitle = "SteteraCAD";

/** Prefix for the temporary block names used while exporting. */
LayoutsDxf.tempPrefix = "STETERACAD_LAYOUT_";

// codes of the AcDbPlotSettings and AcDbLayout subclasses that are known
// in DXF R2000 (the version written by the built-in exporter):
LayoutsDxf.plotCodes = [1, 2, 4, 6, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49,
                        140, 141, 142, 143, 70, 72, 73, 74, 7, 75, 147, 148, 149];
LayoutsDxf.layoutCodes = [70, 10, 20, 11, 21, 12, 22, 32, 14, 24, 34, 15, 25, 35,
                          146, 13, 23, 33, 16, 26, 36, 17, 27, 37, 76];


// ----------------------------------------------------------------------------
// low level helpers
// ----------------------------------------------------------------------------

/**
 * Splits DXF text into group codes and values.
 * \return { codes: [int], values: [string], eol: "\n" or "\r\n" }
 */
LayoutsDxf.toPairs = function(text) {
    var eol = text.indexOf("\r\n")!==-1 ? "\r\n" : "\n";
    var lines = text.split("\n");
    var codes = [];
    var values = [];
    for (var i=0; i+1<lines.length; i+=2) {
        var c = parseInt(lines[i], 10);
        var v = lines[i+1];
        if (v.length>0 && v.charAt(v.length-1)==="\r") {
            v = v.substring(0, v.length-1);
        }
        codes.push(isNaN(c) ? -9999 : c);
        values.push(v);
    }
    return { codes: codes, values: values, eol: eol };
};

/**
 * Joins group codes and values to DXF text (group codes right aligned
 * to 3 characters like most DXF writers).
 */
LayoutsDxf.fromPairs = function(codes, values, eol) {
    var out = [];
    for (var i=0; i<codes.length; i++) {
        var c = "" + codes[i];
        while (c.length<3) {
            c = " " + c;
        }
        out.push(c);
        out.push(values[i]);
    }
    return out.join(eol) + eol;
};

/**
 * Decodes a Latin-1 string containing UTF-8 bytes. Returns the string
 * unchanged if it is not valid UTF-8.
 */
LayoutsDxf.decodeUtf8 = function(s) {
    if (!/[\x80-\xff]/.test(s)) {
        return s;
    }
    try {
        return decodeURIComponent(escape(s));
    } catch (e) {
        return s;
    }
};

/**
 * Decodes a name from DXF: UTF-8 bytes and \U+XXXX escapes.
 */
LayoutsDxf.decodeName = function(s) {
    s = LayoutsDxf.decodeUtf8(s);
    return s.replace(/\\U\+([0-9a-fA-F]{4})/g, function(m, hex) {
        return String.fromCharCode(parseInt(hex, 16));
    });
};

/**
 * Encodes a name for DXF: non-ASCII characters as \U+XXXX (like the
 * built-in exporter, independent of the code page).
 */
LayoutsDxf.encodeName = function(s) {
    var ret = "";
    for (var i=0; i<s.length; i++) {
        var ch = s.charCodeAt(i);
        if (ch<128) {
            ret += s.charAt(i);
        }
        else {
            var hex = ch.toString(16).toUpperCase();
            while (hex.length<4) {
                hex = "0" + hex;
            }
            ret += "\\U+" + hex;
        }
    }
    return ret;
};

LayoutsDxf.formatReal = function(v) {
    if (typeof(v)!=="number" || !isFinite(v)) {
        return "0.0";
    }
    var s = "" + v;
    if (s.indexOf(".")===-1 && s.indexOf("e")===-1 && s.indexOf("E")===-1) {
        s += ".0";
    }
    return s;
};

LayoutsDxf.inArray = function(arr, v) {
    for (var i=0; i<arr.length; i++) {
        if (arr[i]===v) {
            return true;
        }
    }
    return false;
};

/**
 * \return Index of the next group code 0 after index i.
 */
LayoutsDxf.nextZero = function(codes, i) {
    var k = i+1;
    while (k<codes.length && codes[k]!==0) {
        k++;
    }
    return k;
};

/**
 * \return First value of the given code in [start, end) or def.
 */
LayoutsDxf.groupValue = function(p, start, end, code, def) {
    for (var i=start; i<end; i++) {
        if (p.codes[i]===code) {
            return p.values[i];
        }
    }
    return def;
};

LayoutsDxf.groupNumber = function(p, start, end, code, def) {
    var v = LayoutsDxf.groupValue(p, start, end, code, undefined);
    if (v===undefined) {
        return def;
    }
    var n = parseFloat(v);
    return isNaN(n) ? def : n;
};

/**
 * \return Ranges of all sections: { NAME: { start: index of "0 SECTION", end: index of "0 ENDSEC" } }
 */
LayoutsDxf.findSections = function(p) {
    var ret = {};
    for (var i=0; i+1<p.codes.length; i++) {
        if (p.codes[i]===0 && p.values[i].trim()==="SECTION" && p.codes[i+1]===2) {
            var name = p.values[i+1].trim();
            var k = i+2;
            while (k<p.codes.length && !(p.codes[k]===0 && p.values[k].trim()==="ENDSEC")) {
                k++;
            }
            ret[name] = { start: i, end: k };
            i = k;
        }
    }
    return ret;
};


// ----------------------------------------------------------------------------
// reading
// ----------------------------------------------------------------------------

/**
 * Parses a VIEWPORT entity group [start, end).
 */
LayoutsDxf.parseViewport = function(p, start, end, layerNamesByHandle) {
    var vp = {
        center: [0, 0], width: 0, height: 0,
        viewCenter: [0, 0], target: [0, 0, 0], viewHeight: 0,
        twist: 0, status: 0, id: 0, flags: 0, layer: "0",
        frozenLayers: [], paperSpace: false, owner: undefined
    };
    var inEntity = true;
    for (var i=start+1; i<end; i++) {
        var c = p.codes[i];
        var v = p.values[i];
        var n = parseFloat(v);
        switch (c) {
        case 5: vp.handle = v.trim(); break;
        case 330:
            if (vp.owner===undefined) {
                vp.owner = v.trim();
            }
            break;
        case 67: vp.paperSpace = (parseInt(v, 10)===1); break;
        case 8: vp.layer = LayoutsDxf.decodeName(v); break;
        case 10: vp.center[0] = n; break;
        case 20: vp.center[1] = n; break;
        case 40: vp.width = n; break;
        case 41: vp.height = n; break;
        case 68: vp.status = parseInt(v, 10); break;
        case 69: vp.id = parseInt(v, 10); break;
        case 12: vp.viewCenter[0] = n; break;
        case 22: vp.viewCenter[1] = n; break;
        case 17: vp.target[0] = n; break;
        case 27: vp.target[1] = n; break;
        case 37: vp.target[2] = n; break;
        case 45: vp.viewHeight = n; break;
        case 51: vp.twist = n; break;
        case 90: vp.flags = parseInt(v, 10); break;
        case 331:
            var ln = layerNamesByHandle[v.trim().toUpperCase()];
            if (ln!==undefined) {
                vp.frozenLayers.push(ln);
            }
            break;
        }
    }
    return vp;
};

/**
 * Reads layouts and viewports from DXF text.
 *
 * \return Array of layouts sorted by tab order:
 * {
 *   name, tabOrder, blockName,
 *   plot: [[code, value], ...]     page setup (AcDbPlotSettings, R2000 codes)
 *   layout: [[code, value], ...]   limits, extents, ... (AcDbLayout, R2000 codes)
 *   limMin: [x,y], limMax: [x,y],  paper limits
 *   main: viewport or undefined    main (paper space) viewport
 *   viewports: [viewport]          model space viewports
 * }
 */
LayoutsDxf.readLayouts = function(text) {
    var p = LayoutsDxf.toPairs(text);
    var sections = LayoutsDxf.findSections(p);

    var layerNamesByHandle = {};
    var recordsByHandle = {};     // block record handle -> name
    var layouts = [];
    var viewportsByBlock = {};    // upper case block name -> [viewport]

    var i, k, t;

    // TABLES: layers and block records:
    var sec = sections["TABLES"];
    if (sec!==undefined) {
        for (i=sec.start+1; i<sec.end; i=k) {
            k = LayoutsDxf.nextZero(p.codes, i);
            if (p.codes[i]!==0) {
                continue;
            }
            t = p.values[i].trim();
            if (t==="LAYER") {
                var lh = LayoutsDxf.groupValue(p, i, k, 5, undefined);
                var lname = LayoutsDxf.groupValue(p, i, k, 2, undefined);
                if (lh!==undefined && lname!==undefined) {
                    layerNamesByHandle[lh.trim().toUpperCase()] = LayoutsDxf.decodeName(lname);
                }
            }
            else if (t==="BLOCK_RECORD") {
                var bh = LayoutsDxf.groupValue(p, i, k, 5, undefined);
                var bname = LayoutsDxf.groupValue(p, i, k, 2, undefined);
                if (bh!==undefined && bname!==undefined) {
                    recordsByHandle[bh.trim().toUpperCase()] = LayoutsDxf.decodeName(bname);
                }
            }
        }
    }

    var addViewport = function(blockName, vp) {
        var key = blockName.toUpperCase();
        if (viewportsByBlock[key]===undefined) {
            viewportsByBlock[key] = [];
        }
        viewportsByBlock[key].push(vp);
    };

    // BLOCKS: viewports of the not active layouts:
    sec = sections["BLOCKS"];
    if (sec!==undefined) {
        var currentBlock = undefined;
        for (i=sec.start+1; i<sec.end; i=k) {
            k = LayoutsDxf.nextZero(p.codes, i);
            if (p.codes[i]!==0) {
                continue;
            }
            t = p.values[i].trim();
            if (t==="BLOCK") {
                currentBlock = LayoutsDxf.decodeName(LayoutsDxf.groupValue(p, i, k, 2, ""));
            }
            else if (t==="ENDBLK") {
                currentBlock = undefined;
            }
            else if (t==="VIEWPORT" && currentBlock!==undefined) {
                addViewport(currentBlock, LayoutsDxf.parseViewport(p, i, k, layerNamesByHandle));
            }
        }
    }

    // ENTITIES: viewports of the active layout:
    sec = sections["ENTITIES"];
    if (sec!==undefined) {
        for (i=sec.start+1; i<sec.end; i=k) {
            k = LayoutsDxf.nextZero(p.codes, i);
            if (p.codes[i]!==0 || p.values[i].trim()!=="VIEWPORT") {
                continue;
            }
            var vp = LayoutsDxf.parseViewport(p, i, k, layerNamesByHandle);
            var owner = vp.owner===undefined ? undefined : recordsByHandle[vp.owner.toUpperCase()];
            if (owner===undefined || owner.toUpperCase()==="*MODEL_SPACE") {
                if (!vp.paperSpace) {
                    continue;
                }
                owner = "*Paper_Space";
            }
            addViewport(owner, vp);
        }
    }

    // OBJECTS: layouts:
    sec = sections["OBJECTS"];
    if (sec!==undefined) {
        for (i=sec.start+1; i<sec.end; i=k) {
            k = LayoutsDxf.nextZero(p.codes, i);
            if (p.codes[i]!==0 || p.values[i].trim()!=="LAYOUT") {
                continue;
            }
            var layout = {
                name: "", tabOrder: 0, blockName: undefined,
                plot: [], layout: [], limMin: [0, 0], limMax: [420, 297],
                main: undefined, viewports: []
            };
            var subclass = "";
            var inReactors = false;
            for (var m=i+1; m<k; m++) {
                var c = p.codes[m];
                var v = p.values[m];
                if (c===102) {
                    inReactors = (v.trim().charAt(0)==="{");
                    continue;
                }
                if (inReactors) {
                    continue;
                }
                if (c===100) {
                    subclass = v.trim();
                    continue;
                }
                if (subclass==="AcDbPlotSettings") {
                    if (LayoutsDxf.inArray(LayoutsDxf.plotCodes, c)) {
                        layout.plot.push([c, v]);
                    }
                }
                else if (subclass==="AcDbLayout") {
                    if (c===1) {
                        layout.name = LayoutsDxf.decodeName(v);
                    }
                    else if (c===71) {
                        layout.tabOrder = parseInt(v, 10);
                    }
                    else if (c===330) {
                        layout.blockName = recordsByHandle[v.trim().toUpperCase()];
                    }
                    else if (LayoutsDxf.inArray(LayoutsDxf.layoutCodes, c)) {
                        layout.layout.push([c, v]);
                        var n = parseFloat(v);
                        if (c===10) layout.limMin[0] = n;
                        else if (c===20) layout.limMin[1] = n;
                        else if (c===11) layout.limMax[0] = n;
                        else if (c===21) layout.limMax[1] = n;
                    }
                }
            }
            if (layout.blockName===undefined || layout.blockName.toUpperCase()==="*MODEL_SPACE"
                    || layout.name.toUpperCase()==="MODEL") {
                continue;
            }
            var vps = viewportsByBlock[layout.blockName.toUpperCase()] || [];
            for (var j=0; j<vps.length; j++) {
                // main viewport: first with status 1 or id 1 (see ezdxf):
                if (layout.main===undefined && (vps[j].status===1 || vps[j].id===1)) {
                    layout.main = vps[j];
                }
                else {
                    layout.viewports.push(vps[j]);
                }
            }
            layouts.push(layout);
        }
    }

    layouts.sort(function(a, b) { return a.tabOrder - b.tabOrder; });
    return layouts;
};


// ----------------------------------------------------------------------------
// writing
// ----------------------------------------------------------------------------

/**
 * \return Default AcDbPlotSettings pairs (as written by dxflib).
 */
LayoutsDxf.defaultPlot = function() {
    return [[1, ""], [2, "none_device"], [4, ""], [6, ""],
            [40, "0.0"], [41, "0.0"], [42, "0.0"], [43, "0.0"], [44, "0.0"], [45, "0.0"],
            [46, "0.0"], [47, "0.0"], [48, "0.0"], [49, "0.0"],
            [140, "0.0"], [141, "0.0"], [142, "1.0"], [143, "1.0"],
            [70, "688"], [72, "0"], [73, "0"], [74, "5"], [7, ""], [75, "16"],
            [147, "1.0"], [148, "0.0"], [149, "0.0"]];
};

LayoutsDxf.defaultLayout = function(limMin, limMax) {
    return [[70, "1"],
            [10, LayoutsDxf.formatReal(limMin[0])], [20, LayoutsDxf.formatReal(limMin[1])],
            [11, LayoutsDxf.formatReal(limMax[0])], [21, LayoutsDxf.formatReal(limMax[1])],
            [12, "0.0"], [22, "0.0"], [32, "0.0"],
            [14, "1.0E+20"], [24, "1.0E+20"], [34, "1.0E+20"],
            [15, "-1.0E+20"], [25, "-1.0E+20"], [35, "-1.0E+20"],
            [146, "0.0"], [13, "0.0"], [23, "0.0"], [33, "0.0"],
            [16, "1.0"], [26, "0.0"], [36, "0.0"],
            [17, "0.0"], [27, "1.0"], [37, "0.0"], [76, "0"]];
};

/**
 * \return Main (paper space) viewport for the given paper limits.
 */
LayoutsDxf.defaultMainViewport = function(limMin, limMax) {
    var w = Math.abs(limMax[0]-limMin[0]);
    var h = Math.abs(limMax[1]-limMin[1]);
    if (w<1e-6 || h<1e-6) {
        w = 420;
        h = 297;
    }
    var cx = (limMin[0]+limMax[0])/2;
    var cy = (limMin[1]+limMax[1])/2;
    return {
        center: [cx, cy], width: w*1.1, height: h*1.1,
        viewCenter: [cx, cy], target: [0, 0, 0], viewHeight: h*1.1,
        twist: 0, status: 1, id: 1, flags: 557088, layer: "0", frozenLayers: []
    };
};

/**
 * Appends a VIEWPORT entity (DXF R2000) to the given code / value arrays.
 */
LayoutsDxf.writeViewport = function(codes, values, vp, handle, ownerHandle, paperSpace, layerHandles) {
    var r = LayoutsDxf.formatReal;
    var add = function(c, v) {
        codes.push(c);
        values.push(v);
    };
    add(0, "VIEWPORT");
    add(5, handle);
    if (ownerHandle!==undefined) {
        add(330, ownerHandle);
    }
    add(100, "AcDbEntity");
    if (paperSpace) {
        add(67, "1");
    }
    add(8, LayoutsDxf.encodeName(vp.layer || "0"));
    add(100, "AcDbViewport");
    add(10, r(vp.center[0]));
    add(20, r(vp.center[1]));
    add(30, "0.0");
    add(40, r(vp.width));
    add(41, r(vp.height));
    add(68, "" + vp.status);
    add(69, "" + vp.id);
    add(12, r(vp.viewCenter[0]));
    add(22, r(vp.viewCenter[1]));
    add(13, "0.0");
    add(23, "0.0");
    add(14, "10.0");
    add(24, "10.0");
    add(15, "10.0");
    add(25, "10.0");
    add(16, "0.0");
    add(26, "0.0");
    add(36, "1.0");
    add(17, r(vp.target[0]));
    add(27, r(vp.target[1]));
    add(37, r(vp.target[2] || 0));
    add(42, "50.0");
    add(43, "0.0");
    add(44, "0.0");
    add(45, r(vp.viewHeight));
    add(50, "0.0");
    add(51, r(vp.twist));
    add(72, "1000");
    var frozen = vp.frozenLayers || [];
    for (var i=0; i<frozen.length; i++) {
        var lh = layerHandles[frozen[i].toUpperCase()];
        if (lh!==undefined) {
            add(331, lh);
        }
    }
    add(90, "" + vp.flags);
    add(281, "0");
    add(71, "1");
    add(74, "0");
    add(110, "0.0");
    add(120, "0.0");
    add(130, "0.0");
    add(111, "1.0");
    add(121, "0.0");
    add(131, "0.0");
    add(112, "0.0");
    add(122, "1.0");
    add(132, "0.0");
    add(79, "0");
    add(146, "0.0");
};

/**
 * Turns the temporary layout blocks of a DXF file written by the built-in
 * exporter into real layouts.
 *
 * \param text DXF text (Latin-1)
 * \param layouts Array of layouts in tab order:
 * {
 *   tempName: name of the temporary block holding the layout content
 *   name, plot, layout, limMin, limMax, main: see readLayouts
 *   viewports: [viewport] model space viewports
 * }
 * The first layout becomes the active layout (*Paper_Space), the others
 * *Paper_Space0, *Paper_Space1, ...
 *
 * \return Changed DXF text or undefined if nothing was changed.
 */
LayoutsDxf.postProcess = function(text, layouts) {
    if (layouts===undefined || layouts.length===0) {
        return undefined;
    }

    var p = LayoutsDxf.toPairs(text);
    var sections = LayoutsDxf.findSections(p);
    if (sections["TABLES"]===undefined || sections["BLOCKS"]===undefined
            || sections["ENTITIES"]===undefined || sections["OBJECTS"]===undefined) {
        return undefined;
    }

    var i, k, t, j;

    // next free handle:
    var maxHandle = 0;
    for (i=0; i<p.codes.length; i++) {
        if (p.codes[i]===5 || p.codes[i]===105) {
            var hv = parseInt(p.values[i], 16);
            if (!isNaN(hv) && hv>maxHandle) {
                maxHandle = hv;
            }
        }
    }
    var nextHandle = maxHandle+1;
    var newHandle = function() {
        return (nextHandle++).toString(16).toUpperCase();
    };

    // map temporary block name -> layout:
    var byTemp = {};
    for (i=0; i<layouts.length; i++) {
        var lay = layouts[i];
        lay.targetName = i===0 ? "*Paper_Space" : "*Paper_Space" + (i-1);
        lay.layoutHandle = newHandle();
        lay.recordHandle = undefined;
        byTemp[lay.tempName.toUpperCase()] = lay;
    }

    var isDefaultPaper = function(name) {
        var u = name.toUpperCase();
        return u==="*PAPER_SPACE" || u==="*PAPER_SPACE0";
    };

    // ranges [start, end) to remove and insertions (index -> {codes, values}):
    var removed = {};          // index -> true
    var replaced = {};         // index -> new value
    var inserts = {};          // index -> { codes: [], values: [] } inserted before index
    var addInsert = function(index, codes, values) {
        if (inserts[index]===undefined) {
            inserts[index] = { codes: [], values: [] };
        }
        for (var n=0; n<codes.length; n++) {
            inserts[index].codes.push(codes[n]);
            inserts[index].values.push(values[n]);
        }
    };
    var removeRange = function(start, end) {
        for (var n=start; n<end; n++) {
            removed[n] = true;
        }
    };

    // TABLES: layers (for frozen layers of viewports) and block records:
    var layerHandles = {};
    var modelRecordHandle = undefined;
    var sec = sections["TABLES"];
    for (i=sec.start+1; i<sec.end; i=k) {
        k = LayoutsDxf.nextZero(p.codes, i);
        if (p.codes[i]!==0) {
            continue;
        }
        t = p.values[i].trim();
        if (t==="LAYER") {
            var lh = LayoutsDxf.groupValue(p, i, k, 5, undefined);
            var lname = LayoutsDxf.groupValue(p, i, k, 2, undefined);
            if (lh!==undefined && lname!==undefined) {
                layerHandles[LayoutsDxf.decodeName(lname).toUpperCase()] = lh.trim();
            }
        }
        else if (t==="BLOCK_RECORD") {
            var bname = LayoutsDxf.groupValue(p, i, k, 2, "");
            var bh = LayoutsDxf.groupValue(p, i, k, 5, undefined);
            if (bname.toUpperCase()==="*MODEL_SPACE") {
                modelRecordHandle = bh;
            }
            if (isDefaultPaper(bname)) {
                removeRange(i, k);
                continue;
            }
            var tl = byTemp[bname.toUpperCase()];
            if (tl===undefined) {
                continue;
            }
            if (bh===undefined) {
                bh = newHandle();
                addInsert(i+1, [5], [bh]);
            }
            tl.recordHandle = bh.trim();
            var has340 = false;
            for (j=i+1; j<k; j++) {
                if (p.codes[j]===2) {
                    replaced[j] = tl.targetName;
                }
                else if (p.codes[j]===340) {
                    replaced[j] = tl.layoutHandle;
                    has340 = true;
                }
            }
            if (!has340) {
                addInsert(k, [340], [tl.layoutHandle]);
            }
        }
    }

    for (i=0; i<layouts.length; i++) {
        if (layouts[i].recordHandle===undefined) {
            // layout block not found in exported file: abort, keep file:
            return undefined;
        }
    }

    // BLOCKS:
    var activeEntities = { codes: [], values: [] };
    sec = sections["BLOCKS"];
    var blockStart = -1;
    var blockName = undefined;
    var blockLayout = undefined;
    var contentStart = -1;
    for (i=sec.start+1; i<sec.end; i=k) {
        k = LayoutsDxf.nextZero(p.codes, i);
        if (p.codes[i]!==0) {
            continue;
        }
        t = p.values[i].trim();
        if (t==="BLOCK") {
            blockStart = i;
            blockName = LayoutsDxf.groupValue(p, i, k, 2, "");
            blockLayout = byTemp[blockName.toUpperCase()];
            contentStart = k;
            if (blockLayout!==undefined) {
                var hasOwner = false;
                for (j=i+1; j<k; j++) {
                    if (p.codes[j]===2 || p.codes[j]===3) {
                        replaced[j] = blockLayout.targetName;
                    }
                    if (p.codes[j]===330) {
                        replaced[j] = blockLayout.recordHandle;
                        hasOwner = true;
                    }
                }
                if (!hasOwner) {
                    // owner (block record) right after handle:
                    var h5 = -1;
                    for (j=i+1; j<k; j++) {
                        if (p.codes[j]===5) {
                            h5 = j;
                            break;
                        }
                    }
                    if (h5!==-1) {
                        addInsert(h5+1, [330], [blockLayout.recordHandle]);
                    }
                }
            }
        }
        else if (t==="ENDBLK") {
            if (blockName!==undefined && isDefaultPaper(blockName)) {
                // remove empty default paper space block of the exporter:
                removeRange(blockStart, k);
            }
            else if (blockLayout!==undefined) {
                var isActive = (blockLayout===layouts[0]);
                var vpCodes = [];
                var vpValues = [];
                var vps = [];
                vps.push(blockLayout.main!==undefined ? blockLayout.main :
                         LayoutsDxf.defaultMainViewport(blockLayout.limMin, blockLayout.limMax));
                for (j=0; j<blockLayout.viewports.length; j++) {
                    vps.push(blockLayout.viewports[j]);
                }
                for (j=0; j<vps.length; j++) {
                    var vp = {};
                    for (var key in vps[j]) {
                        vp[key] = vps[j][key];
                    }
                    vp.id = j+1;
                    vp.status = j+1;
                    if (j===0) {
                        blockLayout.mainHandle = newHandle();
                    }
                    LayoutsDxf.writeViewport(vpCodes, vpValues, vp,
                                             j===0 ? blockLayout.mainHandle : newHandle(),
                                             blockLayout.recordHandle, isActive, layerHandles);
                }

                if (isActive) {
                    // entities of the active layout go to the ENTITIES section
                    // (marked as paper space with group code 67):
                    for (j=0; j<vpCodes.length; j++) {
                        activeEntities.codes.push(vpCodes[j]);
                        activeEntities.values.push(vpValues[j]);
                    }
                    var e;
                    for (j=contentStart; j<i; j=e) {
                        e = LayoutsDxf.nextZero(p.codes, j);
                        var has67 = false;
                        var inserted = false;
                        for (var m=j; m<e; m++) {
                            if (p.codes[m]===67) {
                                has67 = true;
                            }
                        }
                        for (m=j; m<e; m++) {
                            if (!has67 && !inserted && p.codes[m]===8) {
                                activeEntities.codes.push(67);
                                activeEntities.values.push("1");
                                inserted = true;
                            }
                            activeEntities.codes.push(p.codes[m]);
                            activeEntities.values.push(p.codes[m]===67 ? "1" : p.values[m]);
                        }
                    }
                    removeRange(contentStart, i);
                }
                else {
                    addInsert(i, vpCodes, vpValues);
                }
            }
            blockName = undefined;
            blockLayout = undefined;
        }
    }

    // ENTITIES: append entities of the active layout:
    sec = sections["ENTITIES"];
    addInsert(sec.end, activeEntities.codes, activeEntities.values);

    // OBJECTS: layout dictionary and LAYOUT objects:
    sec = sections["OBJECTS"];
    var layoutDictHandle = undefined;
    // root dictionary is the first DICTIONARY:
    for (i=sec.start+1; i<sec.end; i=k) {
        k = LayoutsDxf.nextZero(p.codes, i);
        if (p.codes[i]===0 && p.values[i].trim()==="DICTIONARY") {
            for (j=i+1; j+1<k; j++) {
                if (p.codes[j]===3 && p.values[j].trim()==="ACAD_LAYOUT" && p.codes[j+1]===350) {
                    layoutDictHandle = p.values[j+1].trim().toUpperCase();
                }
            }
            break;
        }
    }
    if (layoutDictHandle===undefined) {
        return undefined;
    }

    var removedLayoutHandles = {};
    var modelLayoutHandle = undefined;
    for (i=sec.start+1; i<sec.end; i=k) {
        k = LayoutsDxf.nextZero(p.codes, i);
        if (p.codes[i]!==0 || p.values[i].trim()!=="DICTIONARY") {
            continue;
        }
        var dh = LayoutsDxf.groupValue(p, i, k, 5, "").trim().toUpperCase();
        if (dh!==layoutDictHandle) {
            continue;
        }
        // keep everything up to the first entry, rebuild entries:
        var firstEntry = k;
        for (j=i+1; j+1<k; j++) {
            if (p.codes[j]===3 && p.codes[j+1]===350) {
                if (firstEntry===k) {
                    firstEntry = j;
                }
                var entryName = p.values[j].trim();
                var entryHandle = p.values[j+1].trim().toUpperCase();
                if (entryName.toUpperCase()==="MODEL") {
                    modelLayoutHandle = entryHandle;
                }
                else {
                    removedLayoutHandles[entryHandle] = true;
                }
            }
        }
        removeRange(firstEntry, k);
        var dCodes = [];
        var dValues = [];
        if (modelLayoutHandle!==undefined) {
            dCodes.push(3, 350);
            dValues.push("Model", modelLayoutHandle);
        }
        for (j=0; j<layouts.length; j++) {
            dCodes.push(3, 350);
            dValues.push(LayoutsDxf.encodeName(layouts[j].name), layouts[j].layoutHandle);
        }
        addInsert(k, dCodes, dValues);
    }

    // remove LAYOUT objects of the exporter (other than Model):
    for (i=sec.start+1; i<sec.end; i=k) {
        k = LayoutsDxf.nextZero(p.codes, i);
        if (p.codes[i]!==0 || p.values[i].trim()!=="LAYOUT") {
            continue;
        }
        var oh = LayoutsDxf.groupValue(p, i, k, 5, "").trim().toUpperCase();
        if (removedLayoutHandles[oh]===true) {
            removeRange(i, k);
        }
    }

    // new LAYOUT objects:
    var oCodes = [];
    var oValues = [];
    for (j=0; j<layouts.length; j++) {
        var l = layouts[j];
        oCodes.push(0, 5, 330, 100);
        oValues.push("LAYOUT", l.layoutHandle, layoutDictHandle, "AcDbPlotSettings");
        var plot = (l.plot!==undefined && l.plot.length>0) ? l.plot : LayoutsDxf.defaultPlot();
        for (var pi=0; pi<plot.length; pi++) {
            oCodes.push(plot[pi][0]);
            oValues.push(plot[pi][1]);
        }
        oCodes.push(100, 1);
        oValues.push("AcDbLayout", LayoutsDxf.encodeName(l.name));
        var lp = (l.layout!==undefined && l.layout.length>0) ? l.layout : LayoutsDxf.defaultLayout(l.limMin, l.limMax);
        var tabWritten = false;
        for (pi=0; pi<lp.length; pi++) {
            oCodes.push(lp[pi][0]);
            oValues.push(lp[pi][1]);
            if (lp[pi][0]===70) {
                oCodes.push(71);
                oValues.push("" + (j+1));
                tabWritten = true;
            }
        }
        if (!tabWritten) {
            oCodes.push(71);
            oValues.push("" + (j+1));
        }
        oCodes.push(330);
        oValues.push(l.recordHandle);
        if (l.mainHandle!==undefined) {
            oCodes.push(331);
            oValues.push(l.mainHandle);
        }
    }
    addInsert(sec.end, oCodes, oValues);

    // build result:
    var codes = [];
    var values = [];
    for (i=0; i<=p.codes.length; i++) {
        var ins = inserts[i];
        if (ins!==undefined) {
            for (j=0; j<ins.codes.length; j++) {
                codes.push(ins.codes[j]);
                values.push(ins.values[j]);
            }
        }
        if (i===p.codes.length) {
            break;
        }
        if (removed[i]===true) {
            continue;
        }
        codes.push(p.codes[i]);
        values.push(replaced[i]!==undefined ? replaced[i] : p.values[i]);
    }

    return LayoutsDxf.fromPairs(codes, values, p.eol);
};

if (typeof(module)!=="undefined" && typeof(module.exports)!=="undefined") {
    module.exports = LayoutsDxf;
}
