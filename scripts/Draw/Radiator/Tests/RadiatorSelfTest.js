/**
 * SteteraCAD - test automat (fara interfata) pentru biblioteca Radiator.
 *
 * Rulare (Windows, din dosarul programului):
 *   qcadcmd.com -no-gui -autostart scripts\Draw\Radiator\Tests\RadiatorSelfTest.js [iesire.dxf]
 *
 * Deseneaza cateva radiatoare in diferite orientari, le citeste inapoi,
 * modifica unul si salveaza rezultatul intr-un DXF.
 */

include("scripts/library.js");
include("../RadiatorLib.js");

var failures = 0;

function check(cond, msg) {
    if (cond) {
        print("OK   " + msg);
    }
    else {
        print("FAIL " + msg);
        failures++;
    }
}

function main() {
    var outFile = args[args.length-1];
    if (isNull(outFile) || !/\.dxf$/i.test(outFile)) {
        outFile = RSettings.getLaunchPath() + "/radiator-test.dxf";
    }

    var doc = new RDocument(new RMemoryStorage(), new RSpatialIndexSimple());
    var di = new RDocumentInterface(doc);
    doc.setUnit(RS.Millimeter);

    var v = {
        type: "22K", height: 600, length: 1000, depth: 100, power: "958", valve: "½\"",
        textHeight: 200, showLabel: true, layer: "INC_ELEM"
    };

    var angles = [0, 90, 180, 270, 30, 200];
    var ids = [];
    for (var i=0; i<angles.length; i++) {
        doc.startTransactionGroup();
        var layerId = RadiatorLib.ensureLayer(di, v.layer, "Radiator");
        var pos = new RVector(i * 2000, 0);
        var id = RadiatorLib.insert(di, v, pos, RMath.deg2rad(angles[i]), layerId, "Radiator");
        ids.push(id);
        var ref = doc.queryEntity(id);
        check(isBlockReferenceEntity(ref), "radiator " + angles[i] + " grade inserat ca bloc");
        if (!isBlockReferenceEntity(ref)) {
            continue;
        }
        check(ref.getReferencedBlockName()==="RAD_22K_600x1000_D100", "nume bloc: " + ref.getReferencedBlockName());
        var atts = doc.queryChildEntities(id, RS.EntityAttribute);
        check(atts.length===2, "2 atribute vizibile (gasite: " + atts.length + ")");
        var bb = ref.getBoundingBox();
        print("     marime: " + RadiatorLib.fmt(bb.getWidth()) + " x " + RadiatorLib.fmt(bb.getHeight()));
    }

    check(doc.queryBlockReferences(doc.getBlockId("RAD_22K_600x1000_D100")).length===angles.length,
          "un singur bloc refolosit pentru aceeasi dimensiune");

    // geometry of the first radiator (angle 0): body 1000 x 100 above insertion point
    var ref0 = doc.queryEntity(ids[0]);
    var r = RadiatorLib.readValues(doc, ref0);
    check(r.type==="22K" && r.height===600 && r.length===1000 && r.depth===100 && r.power==="958" && r.valve==="½\"",
          "citire valori: " + r.type + " " + r.height + "x" + r.length + " D" + r.depth + " P" + r.power + " V" + r.valve);
    check(RadiatorLib.getLabelText(r)==="22K×600×1000", "eticheta: " + RadiatorLib.getLabelText(r));
    check(RadiatorLib.getPowerText(r)==="Q=958W; V=½\"", "putere: " + RadiatorLib.getPowerText(r));
    var bodyIds = doc.queryBlockEntities(doc.getBlockId("RAD_22K_600x1000_D100"));
    var nHatch = 0, nCircle = 0, nPoly = 0;
    for (var b=0; b<bodyIds.length; b++) {
        var be = doc.queryEntityDirect(bodyIds[b]);
        if (isHatchEntity(be)) nHatch++;
        else if (isCircleEntity(be)) nCircle++;
        else if (isPolylineEntity(be)) { nPoly++; check(be.countVertices()===6, "contur cu tesituri (6 varfuri)"); }
    }
    check(nHatch===1 && nCircle===2 && nPoly===1, "bloc: 1 contur, 1 umplutura, 2 cercuri racord");
    check(r.showLabel===true, "eticheta vizibila");
    check(Math.abs(r.textHeight-200)<0.01, "inaltime text 200");

    // modify radiator 2 (180 degrees):
    var nv = {
        type: "33K", height: 900, length: 1400, depth: 150, power: "", valve: "½\"",
        textHeight: 150, showLabel: true, layer: "Radiatoare"
    };
    var oldRef = doc.queryEntity(ids[2]);
    var newId = RadiatorLib.replace(di, oldRef, nv, "Modifica radiator");
    var newRef = doc.queryEntity(newId);
    check(isBlockReferenceEntity(newRef) && newRef.getReferencedBlockName()==="RAD_33K_900x1400_D150",
          "radiator modificat: " + (isNull(newRef) ? "-" : newRef.getReferencedBlockName()));
    check(isNull(doc.queryEntity(ids[2])) || doc.queryEntity(ids[2]).isUndone(), "radiatorul vechi a fost sters");
    check(newRef.getPosition().equalsFuzzy(oldRef.getPosition()), "pozitie pastrata");
    check(Math.abs(RMath.getAngleDifference180(newRef.getRotation(), oldRef.getRotation()))<1e-6, "rotatie pastrata");

    // undo / redo of the modification as a single step:
    di.undo();
    check(!isNull(doc.queryEntity(ids[2])) && !doc.queryEntity(ids[2]).isUndone(), "Undo readuce radiatorul vechi");
    di.redo();

    // radiator without label: no attributes, values from block name:
    var vNo = { type: "11K", height: 500, length: 800, depth: 50, power: "", valve: "",
                textHeight: 200, showLabel: false, layer: "INC_ELEM" };
    doc.startTransactionGroup();
    var idNo = RadiatorLib.insert(di, vNo, new RVector(0, -3000), 0, doc.getLayerId("INC_ELEM"), "Radiator");
    check(doc.queryChildEntities(idNo, RS.EntityAttribute).length===0, "fara eticheta: fara atribute");
    var rNo = RadiatorLib.readValues(doc, doc.queryEntity(idNo));
    check(rNo.type==="11K" && rNo.height===500 && rNo.length===800 && rNo.depth===50 && rNo.showLabel===false,
          "fara eticheta: valori din numele blocului");

    // label with unknown power:
    var vX = { type: "33K", height: 600, length: 1200, depth: 150, power: "", valve: "½\"",
               textHeight: 125, showLabel: true, layer: "INC_ELEM" };
    check(RadiatorLib.getPowerText(vX)==="Q=xxxW; V=½\"", "putere necunoscuta: " + RadiatorLib.getPowerText(vX));
    doc.startTransactionGroup();
    var idX = RadiatorLib.insert(di, vX, new RVector(3000, -3000), 0, doc.getLayerId("INC_ELEM"), "Radiator");
    var rX = RadiatorLib.readValues(doc, doc.queryEntity(idX));
    check(rX.power==="" && rX.valve==="½\"" && Math.abs(rX.textHeight-125)<0.01, "citire xxx -> putere goala, V pastrat");

    // unit conversion: drawing in meters:
    var docM = new RDocument(new RMemoryStorage(), new RSpatialIndexSimple());
    var diM = new RDocumentInterface(docM);
    docM.setUnit(RS.Meter);
    docM.startTransactionGroup();
    var idM = RadiatorLib.insert(diM, v, new RVector(0,0), 0, docM.getCurrentLayerId(), "Radiator");
    var bbM = RadiatorLib.getBodyShapes(docM, v)[0].getBoundingBox();
    check(Math.abs(bbM.getWidth()-1.0)<1e-9 && Math.abs(bbM.getHeight()-0.1)<1e-9,
          "desen in metri: 1.0 x 0.1 m");
    destr(diM);

    if (di.exportFile(outFile)) {
        print("Salvat: " + outFile);
    }
    else {
        print("FAIL nu pot salva " + outFile);
        failures++;
    }
    destr(di);

    print(failures===0 ? "TOATE TESTELE AU TRECUT" : ("ESUATE: " + failures));
}

if (typeof(including)=='undefined' || including===false) {
    main();
}
