# SteteraCAD – „Mod AutoCAD”

Add-on (doar scripturi, fără recompilare) care face programul să se poarte ca AutoCAD:

- **Fundal alb și fără grid** la pornire (se aplică o singură dată; se pot schimba din *Edit > Preferences*).
- **Spațiu = Enter**: scrieți `L` și apăsați **Spațiu** – pornește linia.
- **Spațiu când nu ați scris nimic**:
  - în timpul unei comenzi → o termină (ca în AutoCAD după ultima linie);
  - fără comandă activă → repetă ultima comandă.
- **Scrieți direct în desen**: nu mai trebuie să dați clic în linia de comandă; literele și cifrele tastate merg direct acolo
  (inclusiv coordonate: `100,50`, `@200,0`, `@500<45`).
- `Ctrl+M` duce cursorul în linia de comandă (înainte era Spațiu).

## Interfața ca în AutoCAD

La prima pornire după instalare (o singură dată, apoi le puteți muta cum vreți):

- interfață **gri închis** (desenul rămâne pe fundal alb);
- panoul **Layere** (cu **Blocuri** ca a doua filă) în stânga, **Proprietăți** în dreapta, **linia de comandă** jos;
- bara verticală de unelte din stânga (specifică QCAD) este ascunsă;
- un al doilea rând de bare de unelte, grupate ca tab-ul *Home* din AutoCAD: **Draw**, **Modify**, **Annotation**, **Block**, **Utilities**.

Taste ca în AutoCAD: **F3** snap pornit/oprit, **F7** grid, **F8** ortho, **Ctrl+1** proprietăți, **Ctrl+9** linia de comandă.
Comenzi: `LA` panoul de layere, `PR` panoul de proprietăți, `OSNAP`, `ORTHO`.

Nu se pot face în QCAD Community: Ribbon-ul cu tab-uri mari și tab-urile Model/Layout.

> Comenzile de modificare (M, CO, RO, TR, ...) lucrează pe obiectele **selectate înainte** de comandă
> (selectați cu clic/fereastră, apoi `M` + Spațiu). Selecția după comandă, ca în AutoCAD, va veni într-o versiune următoare.

## Comenzi (aliasuri) disponibile

| Tastați | Comandă |
|---|---|
| `L` | Linie |
| `PL`, `PLINE` | Polilinie |
| `C` | Cerc (centru, rază) |
| `A`, `ARC` | Arc prin 3 puncte |
| `REC`, `RECTANG` | Dreptunghi |
| `POL` | Poligon |
| `EL` | Elipsă |
| `SPL` | Spline |
| `PO` | Punct |
| `H`, `BH` | Hașură |
| `T`, `DT`, `MT`, `MTEXT` | Text |
| `ED`, `DDEDIT` | Editare text |
| `M`, `MOVE` | Mutare (punct de bază → al doilea punct, fără dialog) |
| `CO`, `CP`, `COPY` | Copiere multiplă (Spațiu/Esc termină) |
| `RO` | Rotire |
| `SC` | Scalare |
| `MI` | Oglindire |
| `O` | Offset (paralelă) |
| `TR`, `EX` | Trim / Extend |
| `E`, `ERASE` | Ștergere |
| `X` | Explode |
| `F`, `FILLET` | Racordare |
| `CHA` | Teșire (chamfer) |
| `S` | Stretch |
| `LEN` | Lungire / scurtare |
| `BR` | Break între 2 puncte |
| `B`, `BLOCK` | Creare bloc |
| `I` | Inserare bloc |
| `BE` | Editare bloc |
| `DLI`, `DAL`, `DRA`, `DDI`, `DAN` | Cote: liniară, aliniată, rază, diametru, unghi |
| `LE`, `QLEADER` | Leader (săgeată cu text) |
| `DI`, `DIST` | Distanță |
| `AA`, `AREA` | Arie |
| `ID` | Coordonatele unui punct |
| `Z`, `ZOOM` | Zoom, apoi `E` (tot desenul), `W` (fereastră), `P` (anterior), `I`, `O` |
| `ZE` | Zoom pe tot desenul |
| `P`, `PAN` | Pan |
| `U` | Undo |
| `COPYCLIP` | Copiere în clipboard (sau Ctrl+C) |
| `QSAVE`, `PLOT` | Salvare, printare |
| `END`, `MID`, `CEN`, `INT`, `PER`, `TAN`, `NEA`, `NON` | Snap-uri (în timpul unei comenzi) |

Rămân valabile și comenzile QCAD (`line`, `circle`, `rad` pentru radiator etc.).
Lista se completează în `scripts/SteteraCAD/AutoCadMode/AutoCadMode.js` (`AutoCadMode.aliases`).

## Instalare

Dublu-clic pe `steteracad\windows\instaleaza-mod-autocad.cmd` (cere drepturi de administrator).
Copiază `scripts\SteteraCAD\AutoCadMode` în `C:\Program Files\QCAD\scripts\SteteraCAD\AutoCadMode`.
Cu `-Test` rulează și un test automat (rezultat în `%TEMP%\steteracad-mod-autocad-test.txt`).
