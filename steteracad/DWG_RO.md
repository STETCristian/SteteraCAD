# Fișiere DWG în SteteraCAD

SteteraCAD poate **deschide** și **salva** fișiere DWG (formatul AutoCAD).
Conversia se face automat, în fundal, cu un program gratuit separat:
**ODA File Converter**.

## Ce primești

- **Fișier → Deschide** acceptă acum și fișiere `.dwg`.
- **Fișier → Salvează** (Ctrl+S) pe un desen deschis din DWG îl salvează tot ca DWG.
  Versiunea veche este păstrată lângă el, ca `nume.bak` (exact ca AutoCAD).
- **Fișier → Salvează ca DWG…** salvează orice desen (și unul nou sau un DXF) ca DWG.
- **Dublu-clic** pe un fișier `.dwg` în Windows îl deschide direct în program.
- **Fișier → Convertor DWG…** arată ce program de conversie se folosește și te lasă să alegi altul.

## Instalare (o singură dată)

1. **Instalează ODA File Converter** (gratuit):
   deschide <https://www.opendesign.com/guestfiles/oda_file_converter>,
   descarcă varianta pentru *Windows 64-bit* și instalează-o cu Next, Next, Finish.
2. **Instalează suportul DWG**: în dosarul `steteracad\windows` fă dublu-clic pe
   `instaleaza-dwg.cmd` și apasă **Da** când Windows cere permisiunea.
   Programul copiază fișierele în `C:\Program Files\QCAD\scripts\File\DwgSupport`
   și leagă fișierele `.dwg` de program.
3. **Repornește** QCAD / SteteraCAD.

Dacă Windows deschide în continuare fișierele `.dwg` cu alt program:
clic dreapta pe un fișier `.dwg` → **Deschidere cu** → **Alegeți altă aplicație** →
alege **qcad** și bifează **Utilizați întotdeauna această aplicație**.

### Instalare manuală (dacă nu merge scriptul)

Copiază dosarul `scripts\File\DwgSupport` din acest proiect în
`C:\Program Files\QCAD\scripts\File\` (creează dosarele `scripts` și `File` dacă lipsesc),
apoi repornește programul.

## Bine de știut

- Desenul trece prin formatul DXF la deschidere și la salvare. Liniile, arcele,
  cercurile, polilinile, textele, cotele, hașurile, blocurile și straturile se păstrează.
  Obiectele speciale AutoCAD pe care QCAD nu le cunoaște (de ex. obiecte proxy,
  unele obiecte din programe verticale) se pot pierde la salvare. De aceea se păstrează
  mereu copia `.bak`.
- DWG-ul se salvează implicit în versiunea **AutoCAD 2013**, care se deschide în orice
  AutoCAD din 2013 încoace.
- Dacă fișierul DWG este deschis în același timp în AutoCAD, salvarea nu va reuși
  până nu îl închizi acolo.

## Pentru programatori

- `scripts/File/DwgSupport/DwgConverter.js` – găsește și rulează convertorul extern
  (ODA File Converter sau LibreDWG `dwg2dxf`/`dxf2dwg`).
- `scripts/File/DwgSupport/DwgImportExport.js` – importator DWG scris în script
  (`RFileImporterAdapter`, folosește intern importatorul DXF; se înregistrează doar
  dacă nu există deja un importator DWG nativ) și funcția `saveDwg`.
  Un exportator scris în script (`RFileExporterFactoryAdapter`) nu este apelat de
  QCAD 27, de aceea salvarea DWG se face prin preluarea comenzii Fișier → Salvează:
  `DwgSupportPostInit.js` îndreaptă acțiunea Save spre `DwgSave.js`, care
  „îmbracă” `Save.prototype.save` pentru fișierele `.dwg`.
- `scripts/File/DwgSupport/SaveAsDwg/` – comanda Fișier → Salvează ca DWG….
- Setări (în `QCAD3.ini`, grupul `DwgSupport`): `ConverterPath`, `DxfVersion`
  (implicit `ACAD2013`, păstrează diacriticele), `DwgVersion` (implicit `ACAD2013`).
- ODA File Converter este un program separat, gratuit dar cu sursă închisă; SteteraCAD
  doar îl pornește ca proces separat, nu îl include și nu se leagă de el, deci licența
  GPL a SteteraCAD nu este afectată. Alternativa complet liberă este LibreDWG (GPL),
  dar scrierea DWG în LibreDWG este încă experimentală.
