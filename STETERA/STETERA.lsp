;;; ==========================================================================
;;; STETERA.lsp - incarcatorul pachetului STETERA
;;; Functioneaza in GstarCAD (si AutoCAD / BricsCAD).
;;;
;;; Instalare pe fiecare PC (o singura data):
;;;   1. OPTIONS > Files > Support File Search Path: adaugati folderul comun
;;;      STETERA (ex. \\SERVER\STETERA sau S:\STETERA).
;;;   2. APPLOAD > Startup Suite (Contents...) > Add: STETERA.lsp din acel folder.
;;; Dupa asta, orice actualizare pusa in folderul comun ajunge pe toate PC-urile.
;;; ==========================================================================
(vl-load-com)

(setq *stetera-versiune* "0.1")
(setq *stetera-dir*
  (if (findfile "STETERA.lsp")
    (vl-filename-directory (findfile "STETERA.lsp"))
  )
)

(foreach f '("ST-XREF.lsp")
  (if (findfile f)
    (load (findfile f))
    (princ (strcat "\nSTETERA: nu gasesc " f
                   " (folderul STETERA e in Support File Search Path?)"))
  )
)

(princ (strcat "\nSTETERA " *stetera-versiune*
               " incarcat. Comenzi: ST-XREF, ST-XREF-TEST"))
(princ)
