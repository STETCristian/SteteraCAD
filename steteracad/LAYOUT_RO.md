# Tab-uri Model / Layout (SteteraCAD)

Sub desen apare o bară de tab-uri ca în AutoCAD: **Model** și câte un tab pentru
fiecare layout din desen (de ex. „Planșă 1”, „Plan parter”).

- Clic pe un tab: se afișează modelul sau foaia (layout-ul). Zoom-ul fiecărui tab
  este ținut minte; la prima deschidere a unui layout se face zoom pe foaie.
- Viewport-urile din layout arată modelul la scara lor, decupat la chenarul
  viewport-ului, cu layerele înghețate în viewport ascunse.
- La deschiderea unui DWG/DXF se citesc numele layout-urilor, ordinea tab-urilor,
  setările de pagină (imprimantă, format, scară) și viewport-urile.
- La salvare (DWG sau DXF) layout-urile, conținutul lor și viewport-urile se scriu
  înapoi, cu aceleași setări de pagină. Layout-ul afișat la salvare devine layout-ul
  activ din fișier.

## Instalare

Dublu-clic pe `steteracad\windows\instaleaza-layout.cmd` (cere drepturi de
administrator). Copiază `scripts\SteteraCAD\Layouts` și suportul DWG actualizat
(`scripts\File\DwgSupport`) în dosarul programului.

Test automat: `instaleaza-layout.ps1 -Test [-TestFiles "D:\cale\desen.dwg"]`;
rezultatul se scrie în `%TEMP%\steteracad-layouts-test.txt`.

## Ce nu face încă

- layout nou / redenumire / ștergere din tab (meniu clic-dreapta)
- intrare în viewport cu dublu-clic (MSPACE) și modificarea scării viewport-ului
- foaia albă cu umbră și marginile de imprimare
- viewport-uri cu contur poligonal (sunt desenate dreptunghiulare)
