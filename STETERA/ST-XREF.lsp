;;; ==========================================================================
;;; ST-XREF.lsp - STETERA
;;; Transforma un plan primit de la arhitect intr-o baza curata de XREF
;;; pentru proiectele de instalatii.
;;;
;;; Comenzi:
;;;   ST-XREF       curata desenul curent si il salveaza ca <nume>_XREF.dwg
;;;                 (fisierul original de pe disc NU se modifica)
;;;   ST-XREF-TEST  nu modifica nimic; scrie doar raportul: ce s-ar intampla
;;;                 cu fiecare strat (util cand faceti reguli pentru un
;;;                 arhitect nou)
;;;
;;; Regulile sunt in ST-XREF.cfg. Se cauta intai in folderul desenului
;;; (reguli speciale pentru un arhitect / proiect), apoi in folderul STETERA.
;;; ==========================================================================
(vl-load-com)

;;; ---------- utilitare ----------------------------------------------------

(defun st:trim (s) (vl-string-trim " \t\r\n" s))

(defun st:split (s sep / p out)
  (while (setq p (vl-string-search sep s))
    (setq out (cons (substr s 1 p) out)
          s   (substr s (+ p 1 (strlen sep)))
    )
  )
  (reverse (cons s out))
)

(defun st:pad (s n)
  (if (null s) (setq s ""))
  (while (< (strlen s) n) (setq s (strcat s " ")))
  (strcat s " ")
)

(defun st:norm-action (a)
  (setq a (strcase (st:trim (if a a ""))))
  (cond
    ((member a '("PASTREAZA" "KEEP" "P" "PLOT")) "PASTREAZA")
    ((member a '("NOPLOT" "N" "NEPLOTAT")) "NOPLOT")
    ((member a '("STERGE" "DELETE" "S" "DEL")) "STERGE")
    (T nil)
  )
)

(defun st:setting (key default / v)
  (if (setq v (cdr (assoc (strcase key) *st-settings*)))
    v
    default
  )
)

(defun st:yes (key default)
  (member (strcase (st:setting key default)) '("DA" "YES" "Y" "1"))
)

;;; ---------- configurare --------------------------------------------------

(defun st:cfg-path (/ p)
  (setq p (strcat (getvar "DWGPREFIX") "ST-XREF.cfg"))
  (cond
    ((findfile p))
    ((findfile "ST-XREF.cfg"))
  )
)

;;; Citeste ST-XREF.cfg in:
;;;   *st-settings*    ((CHEIE . valoare) ...)
;;;   *st-layer-rules* ((MODEL ACTIUNE STRAT_NOU CULOARE) ...)
;;;   *st-type-rules*  ((TIP   ACTIUNE STRAT_NOU CULOARE) ...)
(defun st:read-cfg (path / f line parts pat act tgt col nr)
  (setq *st-settings* nil *st-layer-rules* nil *st-type-rules* nil nr 0)
  (setq f (open path "r"))
  (while (setq line (read-line f))
    (setq nr (1+ nr) line (st:trim line))
    (cond
      ((or (= line "") (= (substr line 1 1) "#")) nil)
      ((= (substr line 1 1) "@")
       (setq parts (mapcar 'st:trim (st:split (substr line 2) ";")))
       (setq *st-settings*
         (cons (cons (strcase (car parts)) (if (cadr parts) (cadr parts) ""))
               *st-settings*))
      )
      (T
       (setq parts (mapcar 'st:trim (st:split line ";"))
             pat   (strcase (car parts))
             act   (st:norm-action (cadr parts))
             tgt   (if (caddr parts) (caddr parts) "")
             col   (if (and (cadddr parts) (/= (cadddr parts) ""))
                     (atoi (cadddr parts)))
       )
       (if (null act)
         (princ (strcat "\nST-XREF: linia " (itoa nr)
                        " din cfg are actiune necunoscuta, o ignor: " line))
         (if (= (substr pat 1 4) "TIP:")
           (setq *st-type-rules*
             (cons (list (substr pat 5) act tgt col) *st-type-rules*))
           (setq *st-layer-rules*
             (cons (list pat act tgt col) *st-layer-rules*))
         )
       )
      )
    )
  )
  (close f)
  (setq *st-layer-rules* (reverse *st-layer-rules*)
        *st-type-rules*  (reverse *st-type-rules*))
  T
)

(defun st:match (name rules / found)
  (setq name (strcase name))
  (foreach r rules
    (if (and (not found) (wcmatch name (car r))) (setq found r))
  )
  found
)

;;; ---------- harta straturilor --------------------------------------------
;;; Fiecare element: (STRAT ACTIUNE STRAT_TINTA CULOARE MOTIV)

(defun st:build-map (doc / out name r hidden prefix unk unkh tgt)
  (setq prefix (st:setting "PREFIX" "")
        unk    (cond ((st:norm-action (st:setting "NECUNOSCUT" ""))) ("NOPLOT"))
        unkh   (cond ((st:norm-action (st:setting "NECUNOSCUT_ASCUNS" ""))) ("STERGE"))
  )
  (vlax-for l (vla-get-layers doc)
    (setq name (vla-get-name l))
    (if (not (vl-string-search "|" name))      ; straturile din XREF-uri raman
      (progn
        (setq hidden (or (= :vlax-false (vla-get-layeron l))
                         (= :vlax-true (vla-get-freeze l))))
        (cond
          ((member (strcase name) '("0" "DEFPOINTS"))
           (setq r (list name "PASTREAZA" name nil "strat de sistem")))
          ((setq r (st:match name *st-layer-rules*))
           (setq tgt (caddr r))
           (if (= tgt "") (setq tgt (strcat prefix name)))
           (setq r (list name (cadr r) tgt (cadddr r) (strcat "regula " (car r)))))
          (hidden
           (setq r (list name unkh (strcat prefix name) nil
                         "NECUNOSCUT, era oprit/inghetat")))
          (T
           (setq r (list name unk (strcat prefix name) nil "NECUNOSCUT")))
        )
        (setq out (cons r out))
      )
    )
  )
  (setq out (vl-sort out '(lambda (a b) (< (strcase (car a)) (strcase (car b))))))
  ;; cautare rapida dupa nume (cheie cu majuscule)
  (setq *st-lmap* (mapcar '(lambda (e) (cons (strcase (car e)) (cdr e))) out))
  out
)

;;; strat tinta pentru regulile pe tip de obiect fara STRAT_NOU
(defun st:type-target (r)
  (if (= (caddr r) "")
    (strcat (st:setting "PREFIX" "") "TIP-" (car r))
    (caddr r)
  )
)

;;; ---------- straturi ------------------------------------------------------

(defun st:get-or-add-layer (lays name / l)
  (setq l (vl-catch-all-apply 'vla-item (list lays name)))
  (if (vl-catch-all-error-p l) (vla-add lays name) l)
)

(defun st:setup-target (lays name act col / l)
  (if (not (member (strcase name) *st-done*))
    (progn
      (setq *st-done* (cons (strcase name) *st-done*))
      (setq l (st:get-or-add-layer lays name))
      (vl-catch-all-apply 'vla-put-plottable
        (list l (if (= act "NOPLOT") :vlax-false :vlax-true)))
      (if col (vl-catch-all-apply 'vla-put-color (list l col)))
    )
  )
)

(defun st:prepare-layers (doc map / lays)
  (setq lays (vla-get-layers doc))
  (vl-catch-all-apply 'vla-put-activelayer (list doc (vla-item lays "0")))
  (vlax-for l lays
    (if (not (vl-string-search "|" (vla-get-name l)))
      (progn
        (vl-catch-all-apply 'vla-put-lock    (list l :vlax-false))
        (vl-catch-all-apply 'vla-put-layeron (list l :vlax-true))
        (vl-catch-all-apply 'vla-put-freeze  (list l :vlax-false))
      )
    )
  )
  (setq *st-done* nil)
  (foreach e map
    (if (and (/= (cadr e) "STERGE")
             (not (member (strcase (car e)) '("0" "DEFPOINTS"))))
      (st:setup-target lays (caddr e) (cadr e) (cadddr e))
    )
  )
  (foreach r *st-type-rules*
    (if (/= (cadr r) "STERGE")
      (st:setup-target lays (st:type-target r) (cadr r) (cadddr r))
    )
  )
)

;;; ---------- procesarea obiectelor ----------------------------------------

(defun st:obj-type (o / en)
  (setq en (vl-catch-all-apply 'vlax-vla-object->ename (list o)))
  (if (and en (not (vl-catch-all-error-p en)))
    (cdr (assoc 0 (entget en)))
    (strcase (vla-get-objectname o))
  )
)

;;; intoarce (ACTIUNE . STRAT_TINTA) sau nil (nu se atinge)
(defun st:decide (o typ / tr e)
  (cond
    ((and typ (setq tr (st:match typ *st-type-rules*)))
     (cons (cadr tr) (st:type-target tr)))
    ((setq e (cdr (assoc (strcase (vla-get-layer o)) *st-lmap*)))
     (cons (car e) (cadr e)))
  )
)

(defun st:apply (o d attrib /)
  (cond
    ((null d) nil)
    ((= (car d) "STERGE")
     (if attrib
       (vl-catch-all-apply 'vla-put-invisible (list o :vlax-true))
       (if (not (vl-catch-all-error-p (vl-catch-all-apply 'vla-delete (list o))))
         (setq *st-n-del* (1+ *st-n-del*)))
     )
    )
    (T
     (if (/= (strcase (vla-get-layer o)) (strcase (cdr d)))
       (if (not (vl-catch-all-error-p
                  (vl-catch-all-apply 'vla-put-layer (list o (cdr d)))))
         (setq *st-n-mut* (1+ *st-n-mut*)))
     )
     (if *st-bylayer*
       (vl-catch-all-apply 'vla-put-color (list o 256)))   ; 256 = ByLayer
    )
  )
)

(defun st:process-obj (o / typ d)
  (setq typ (st:obj-type o)
        d   (st:decide o typ))
  ;; atributele blocurilor
  (if (and (= typ "INSERT")
           (not (and d (= (car d) "STERGE")))
           (= :vlax-true (vla-get-hasattributes o)))
    (foreach a (vlax-invoke o 'GetAttributes)
      (st:apply a (st:decide a nil) T)
    )
  )
  (st:apply o d nil)
)

(defun st:process-blocks (doc del-layouts / objs)
  (vlax-for b (vla-get-blocks doc)
    (setq objs nil)
    (vlax-for o b (setq objs (cons o objs)))
    (cond
      ((= :vlax-true (vla-get-isxref b)) nil)
      ((and (= :vlax-true (vla-get-islayout b))
            (/= (strcase (vla-get-name b)) "*MODEL_SPACE"))
       ;; spatiul hartie: daca se sterg layout-urile, ramane doar viewport-ul
       (if del-layouts
         (foreach o objs
           (if (/= (st:obj-type o) "VIEWPORT")
             (if (not (vl-catch-all-error-p (vl-catch-all-apply 'vla-delete (list o))))
               (setq *st-n-del* (1+ *st-n-del*))))
         )
         (foreach o objs (st:process-obj o))
       )
      )
      (T (foreach o objs (st:process-obj o)))
    )
  )
)

(defun st:delete-layouts (doc / los)
  (setvar "TILEMODE" 1)
  (vlax-for lo (vla-get-layouts doc)
    (if (/= (strcase (vla-get-name lo)) "MODEL") (setq los (cons lo los)))
  )
  (foreach lo los (vl-catch-all-apply 'vla-delete (list lo)))
)

(defun st:handle-xrefs (doc mode / xr)
  (vlax-for b (vla-get-blocks doc)
    (if (= :vlax-true (vla-get-isxref b)) (setq xr (cons b xr)))
  )
  (foreach b xr
    (cond
      ((= mode "DETASEAZA")
       (vl-catch-all-apply 'vla-detach (list b)))
      ((= mode "BIND")
       (vl-catch-all-apply 'vla-bind (list b :vlax-true)))
    )
  )
)

(defun st:purge (doc)
  (if (vl-catch-all-error-p
        (vl-catch-all-apply
          '(lambda () (repeat 4 (vla-purgeall doc)))))
    (repeat 3 (command "_.-PURGE" "_A" "*" "_N"))
  )
)

;;; ---------- raport --------------------------------------------------------

(defun st:count-on-layer (name / ss)
  (if (setq ss (ssget "_X" (list (cons 8 name)))) (sslength ss) 0)
)

(defun st:write-report (path map cfg dry / f)
  (setq f (open path "w"))
  (write-line "STETERA - curatare plan arhitect pentru XREF" f)
  (write-line (strcat "Desen:  " (getvar "DWGPREFIX") (getvar "DWGNAME")) f)
  (write-line (strcat "Reguli: " cfg) f)
  (write-line (if dry "Mod:    TEST (nu s-a modificat nimic)" "Mod:    curatare") f)
  (write-line "" f)
  (write-line (strcat (st:pad "STRAT ARHITECT" 40) (st:pad "OBIECTE" 7)
                      (st:pad "ACTIUNE" 9) (st:pad "STRAT NOU" 32) "MOTIV") f)
  (write-line (strcat (st:pad "" 40) (st:pad "" 7) (st:pad "" 9) (st:pad "" 32)) f)
  (foreach e map
    (write-line
      (strcat (st:pad (car e) 40)
              (st:pad (itoa (st:count-on-layer (car e))) 7)
              (st:pad (cadr e) 9)
              (st:pad (if (= (cadr e) "STERGE") "-" (caddr e)) 32)
              (nth 4 e))
      f)
  )
  (write-line "" f)
  (write-line "Straturile cu MOTIV = NECUNOSCUT nu au regula in ST-XREF.cfg." f)
  (write-line "Adaugati-le acolo (sau intr-un ST-XREF.cfg in folderul proiectului)." f)
  (close f)
)

;;; ---------- comanda principala --------------------------------------------

(defun st:xref-main (dry / doc cfg map base out rep ans nunk olderr oldecho)
  (setq doc (vla-get-activedocument (vlax-get-acad-object)))
  (cond
    ((= 0 (getvar "DWGTITLED"))
     (alert "ST-XREF: salvati intai desenul (are nevoie de un nume si un folder)."))
    ((not (setq cfg (st:cfg-path)))
     (alert "ST-XREF: nu gasesc ST-XREF.cfg.\nVerificati ca folderul STETERA e in Support File Search Path."))
    (T
     (st:read-cfg cfg)
     (setq base (strcat (getvar "DWGPREFIX") (vl-filename-base (getvar "DWGNAME")))
           out  (strcat base (st:setting "SUFIX" "_XREF") ".dwg")
           rep  (strcat base (st:setting "SUFIX" "_XREF") "-raport.txt")
           map  (st:build-map doc)
           nunk 0)
     (foreach e map (if (wcmatch (nth 4 e) "NECUNOSCUT*") (setq nunk (1+ nunk))))
     (if dry
       (progn
         (st:write-report rep map cfg T)
         (princ (strcat "\nST-XREF-TEST: " (itoa (length map)) " straturi, "
                        (itoa nunk) " fara regula. Raport: " rep))
         (startapp "notepad" (strcat "\"" rep "\""))
       )
       (progn
         (initget "Da Nu")
         (setq ans (getkword
           (strcat "\nDesenul va fi curatat si salvat ca " out
                   "\n(originalul de pe disc ramane neschimbat). Continuati? [Da/Nu] <Da>: ")))
         (if (/= ans "Nu")
           (progn
             (setq olderr *error* oldecho (getvar "CMDECHO"))
             (defun *error* (msg)
               (vla-endundomark doc)
               (setvar "CMDECHO" oldecho)
               (setq *error* olderr)
               (princ (strcat "\nST-XREF intrerupt: " msg))
               (princ)
             )
             (setvar "CMDECHO" 0)
             (vla-startundomark doc)
             (st:write-report rep map cfg nil)   ; numaratoarea e inainte de curatare
             (setq *st-n-del* 0 *st-n-mut* 0
                   *st-bylayer* (st:yes "CULOARE_BYLAYER" "DA"))
             (princ "\nST-XREF: pregatesc straturile...")
             (st:handle-xrefs doc (strcase (st:setting "XREF" "DETASEAZA")))
             (st:prepare-layers doc map)
             (if (st:yes "STERGE_LAYOUTURI" "DA") (st:delete-layouts doc))
             (princ "\nST-XREF: procesez obiectele...")
             (st:process-blocks doc (st:yes "STERGE_LAYOUTURI" "DA"))
             (princ "\nST-XREF: purge...")
             (st:purge doc)
             (vla-endundomark doc)
             (vla-zoomextents (vlax-get-acad-object))
             (if (vl-catch-all-error-p
                   (vl-catch-all-apply 'vla-saveas (list doc out)))
               (command "_.SAVEAS" "" out))
             (setvar "CMDECHO" oldecho)
             (setq *error* olderr)
             (princ (strcat "\nST-XREF gata: " (itoa *st-n-del*) " obiecte sterse, "
                            (itoa *st-n-mut*) " mutate pe straturi noi."
                            "\nSalvat: " out "\nRaport: " rep))
             (if (> nunk 0)
               (princ (strcat "\nAtentie: " (itoa nunk)
                              " straturi fara regula (vezi raportul).")))
           )
         )
       )
     )
    )
  )
  (princ)
)

(defun c:ST-XREF () (st:xref-main nil))
(defun c:ST-XREF-TEST () (st:xref-main T))

(princ)
