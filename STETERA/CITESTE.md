# Pachetul STETERA pentru GstarCAD

Comenzi LISP pentru biroul de instalații. Merg în GstarCAD și, la nevoie, și în AutoCAD sau BricsCAD.

## Instalare pe PC-urile din birou

1. Copiați folderul `STETERA` într-un loc comun din rețea, de exemplu `\\SERVER\STETERA` sau `S:\STETERA`.
2. Pe fiecare PC, o singură dată:
   - `OPTIONS` > *Files* > *Support File Search Path* > *Add*: folderul comun `STETERA`.
   - `APPLOAD` > *Startup Suite* > *Contents...* > *Add*: `STETERA.lsp` din folderul comun.
3. Reporniți GstarCAD. În linia de comandă apare `STETERA ... incarcat`.

Actualizările se pun doar în folderul comun și ajung pe toate PC-urile la următoarea pornire.

## ST-XREF: plan de arhitectură → bază XREF

1. Deschideți planul primit de la arhitect.
2. `ST-XREF-TEST` nu modifică nimic. Scrie `<plan>_XREF-raport.txt`, în care vedeți pentru fiecare strat ce se va întâmpla: PASTREAZA, NOPLOT sau STERGE, și pe ce strat nou ajunge.
3. `ST-XREF` curăță desenul și îl salvează ca `<plan>_XREF.dwg`. Planul original de pe disc rămâne neschimbat.
   - Pereții, structura, tâmplăria, mobilierul, sanitarele, denumirile încăperilor, suprafețele, hașurile și axele rămân pe straturi plotabile `ARH-...`, în gri.
   - Stratificațiile, parapeții, cotele, nivelurile și textele rămân vizibile, dar pe straturi care nu se plotează.
   - Cartușul, chenarele, layout-urile, imaginile, XREF-urile atașate și instalațiile arhitectului se șterg.
   - Straturile fără regulă devin NOPLOT, ca să nu se piardă nimic, și apar în raport ca `NECUNOSCUT`.
4. Atașați `<plan>_XREF.dwg` ca XREF în planul de instalații, cu inserare 0,0,0.

## Reguli (ST-XREF.cfg)

Regulile spun ce strat al arhitectului se păstrează, devine NOPLOT sau se șterge. Instrucțiunile sunt la începutul fișierului.

- `ST-XREF.cfg` din folderul STETERA conține regulile generale, valabile pentru toată lumea.
- Un `ST-XREF.cfg` pus lângă planul arhitectului are prioritate. Acolo puneți regulile pentru un arhitect care își numește straturile altfel.

După `ST-XREF-TEST`, straturile marcate `NECUNOSCUT` din raport sunt cele pentru care mai trebuie adăugată o regulă.
