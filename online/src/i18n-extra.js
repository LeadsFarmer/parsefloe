// Router diagnostics and OCR progress messages.
export const EXTRA_MESSAGES=[
  [
    "AnyDoc output contains substantial suspect characters; checking Docling.rs once.",
    "AnyDoc a produit des caractères suspects ; vérification avec Docling.rs.",
    "AnyDoc produjo caracteres sospechosos; comprobando Docling.rs.",
    "AnyDoc enthält auffällige Zeichen; Docling.rs wird geprüft.",
    "AnyDoc contiene caratteri sospetti; verifica con Docling.rs.",
    "AnyDoc contém caracteres suspeitos; verificando Docling.rs.",
    "AnyDoc şüpheli karakterler üretti; Docling.rs deneniyor.",
    "أنتج AnyDoc محارف مشبوهة؛ جارٍ التحقق باستخدام Docling.rs."
  ],
  [
    "Docling.rs returned fewer text corruption indicators. Review both results in Compare engines.",
    "Docling.rs présente moins d’indices de corruption. Comparez les deux résultats.",
    "Docling.rs devolvió menos indicios de corrupción. Compara los resultados.",
    "Docling.rs weist weniger Textfehler auf. Vergleiche beide Ergebnisse.",
    "Docling.rs ha meno segnali di corruzione. Confronta i risultati.",
    "Docling.rs apresentou menos sinais de corrupção. Compare os resultados.",
    "Docling.rs daha az bozulma belirtisi verdi. Sonuçları karşılaştırın.",
    "أعاد Docling.rs مؤشرات تلف أقل. قارن النتيجتين."
  ],
  [
    "The extra check did not establish a less risky result; keeping AnyDoc. Review the output.",
    "La vérification n’a pas établi de résultat moins risqué ; AnyDoc est conservé. Vérifiez le texte.",
    "La comprobación no mostró menos riesgo; se conserva AnyDoc. Revisa el resultado.",
    "Die Prüfung ergab kein risikoärmeres Ergebnis; AnyDoc bleibt. Ausgabe prüfen.",
    "La verifica non ha mostrato meno rischi; si mantiene AnyDoc. Verifica il risultato.",
    "A verificação não encontrou menor risco; mantendo AnyDoc. Revise o resultado.",
    "Ek kontrol daha az riskli sonuç bulmadı; AnyDoc korunuyor. Sonucu inceleyin.",
    "لم يثبت الفحص انخفاض المخاطر؛ تم الإبقاء على AnyDoc. راجع النتيجة."
  ],
  [
    "AnyDoc could not convert this document; attempting Docling.rs.",
    "AnyDoc n’a pas converti le document ; essai avec Docling.rs.",
    "AnyDoc no pudo convertir el documento; probando Docling.rs.",
    "AnyDoc konnte das Dokument nicht konvertieren; Docling.rs wird versucht.",
    "AnyDoc non ha convertito il documento; tentativo con Docling.rs.",
    "AnyDoc não converteu o documento; tentando Docling.rs.",
    "AnyDoc belgeyi dönüştüremedi; Docling.rs deneniyor.",
    "تعذر التحويل بواسطة AnyDoc؛ ستتم محاولة Docling.rs."
  ],
  [
    "PDF inspection unavailable; using parser fallback.",
    "Inspection PDF indisponible ; utilisation d’un moteur de secours.",
    "Inspección PDF no disponible; usando motor alternativo.",
    "PDF-Prüfung nicht verfügbar; Ersatz-Engine wird genutzt.",
    "Ispezione PDF non disponibile; uso di un motore alternativo.",
    "Inspeção PDF indisponível; usando motor alternativo.",
    "PDF incelemesi kullanılamıyor; yedek motor kullanılıyor.",
    "فحص PDF غير متاح؛ يُستخدم محرك بديل."
  ],
  [
    "Native extraction returned no readable words.",
    "L’extraction native n’a produit aucun mot lisible.",
    "La extracción nativa no devolvió palabras legibles.",
    "Native Extraktion lieferte keine lesbaren Wörter.",
    "L’estrazione nativa non ha restituito parole leggibili.",
    "A extração nativa não retornou palavras legíveis.",
    "Yerel metin çıkarımı okunabilir sözcük döndürmedi.",
    "لم ينتج الاستخراج الأصلي كلمات قابلة للقراءة."
  ],
  [
    "Native Markdown was unavailable; OCR or native-text fallback will be attempted.",
    "Markdown natif indisponible ; essai OCR ou extraction native de secours.",
    "Markdown nativo no disponible; se intentará OCR o extracción alternativa.",
    "Natives Markdown nicht verfügbar; OCR oder Text-Fallback wird versucht.",
    "Markdown nativo non disponibile; tentativo OCR o testo alternativo.",
    "Markdown nativo indisponível; tentando OCR ou extração alternativa.",
    "Yerel Markdown kullanılamıyor; OCR veya yedek metin çıkarımı denenecek.",
    "Markdown الأصلي غير متاح؛ ستتم محاولة OCR أو استخراج نص بديل."
  ],
  [
    "OCR passed the native-text preservation guard. Recognition and layout still require review.",
    "L’OCR a passé le contrôle de conservation du texte natif. Vérifiez encore la reconnaissance et la mise en page.",
    "El OCR pasó el control de conservación del texto nativo. Revisa reconocimiento y diseño.",
    "OCR bestand die Prüfung auf Texterhalt. Erkennung und Layout weiterhin prüfen.",
    "OCR ha superato il controllo di conservazione del testo. Verifica riconoscimento e layout.",
    "OCR passou pelo controle de preservação do texto. Revise reconhecimento e layout.",
    "OCR yerel metni koruma kontrolünü geçti. Tanıma ve düzeni inceleyin.",
    "اجتاز OCR فحص الحفاظ على النص الأصلي. لا تزال مراجعة التعرف والتخطيط ضرورية."
  ],
  [
    "OCR was not selected ({reason}). Native Markdown is retained; OCR-recommended pages may contain missing text. Review both in Compare engines.",
    "OCR non retenu ({reason}). Markdown natif conservé ; du texte peut manquer sur les pages nécessitant l’OCR. Comparez les deux résultats.",
    "No se eligió OCR ({reason}). Se conserva Markdown nativo; puede faltar texto en páginas que necesitan OCR. Compara los resultados.",
    "OCR nicht gewählt ({reason}). Natives Markdown bleibt; auf OCR-Seiten kann Text fehlen. Vergleiche beide Ergebnisse.",
    "OCR non selezionato ({reason}). Si mantiene Markdown nativo; può mancare testo nelle pagine da riconoscere. Confronta i risultati.",
    "OCR não selecionado ({reason}). Markdown nativo mantido; pode faltar texto nas páginas que precisam de OCR. Compare os resultados.",
    "OCR seçilmedi ({reason}). Yerel Markdown korunuyor; OCR önerilen sayfalarda eksik metin olabilir. Sonuçları karşılaştırın.",
    "لم يُختر OCR ({reason}). تم الإبقاء على Markdown الأصلي؛ قد ينقص نص في الصفحات التي تتطلب OCR. قارن النتيجتين."
  ],
  [
    "Automatic OCR failed; retaining or attempting native extraction. Partial text may be returned.",
    "Échec de l’OCR automatique ; conservation ou tentative d’extraction native. Le texte peut être partiel.",
    "Falló OCR automático; se conserva o intenta extracción nativa. El texto puede ser parcial.",
    "Automatisches OCR fehlgeschlagen; native Extraktion bleibt oder wird versucht. Text kann unvollständig sein.",
    "OCR automatico fallito; mantenimento o tentativo di estrazione nativa. Testo parziale possibile.",
    "OCR automático falhou; mantendo ou tentando extração nativa. O texto pode ser parcial.",
    "Otomatik OCR başarısız; yerel çıkarım korunuyor veya deneniyor. Kısmi metin dönebilir.",
    "فشل OCR التلقائي؛ يُحتفظ بالاستخراج الأصلي أو تتم محاولته. قد يكون النص جزئيًا."
  ],
  [
    "OCR is recommended but the PDF exceeds the {n}-page OCR limit. Only native text will be attempted; split the PDF to OCR all pages.",
    "OCR recommandé mais le PDF dépasse la limite de {n} pages. Seul le texte natif sera tenté ; divisez le PDF pour traiter toutes les pages.",
    "Se recomienda OCR pero el PDF supera {n} páginas. Solo se intentará texto nativo; divide el PDF para reconocer todas las páginas.",
    "OCR empfohlen, PDF überschreitet {n} Seiten. Nur nativer Text; teile das PDF für OCR aller Seiten.",
    "OCR consigliato ma il PDF supera {n} pagine. Solo testo nativo; dividi il PDF per OCR completo.",
    "OCR recomendado mas o PDF excede {n} páginas. Apenas texto nativo; divida o PDF para reconhecer todas as páginas.",
    "OCR öneriliyor ancak PDF {n} sayfa sınırını aşıyor. Yalnızca yerel metin denenir; tüm sayfalar için PDF’yi bölün.",
    "يوصى بـ OCR لكن الملف يتجاوز {n} صفحة. ستتم محاولة النص الأصلي فقط؛ قسّم الملف للتعرف على كل الصفحات."
  ],
  [
    "This PDF needs OCR, but automatic OCR could not finish within the page or device limits. Try splitting the PDF or selecting OCR manually.",
    "Ce PDF nécessite l’OCR, qui n’a pas abouti dans les limites de pages ou de ressources. Divisez le PDF ou choisissez l’OCR manuellement.",
    "Este PDF necesita OCR, pero no terminó dentro de los límites. Divide el PDF o selecciona OCR manualmente.",
    "Dieses PDF benötigt OCR, das die Seiten- oder Gerätelimits nicht einhalten konnte. Teile das PDF oder wähle OCR manuell.",
    "Questo PDF richiede OCR, non completato entro i limiti. Dividi il PDF o scegli OCR manualmente.",
    "O PDF precisa de OCR, que não terminou dentro dos limites. Divida o PDF ou selecione OCR manualmente.",
    "PDF OCR gerektiriyor ancak sınırlar içinde tamamlanamadı. PDF’yi bölün veya OCR’yi elle seçin.",
    "يتطلب الملف OCR لكنه لم يكتمل ضمن الحدود. قسّم الملف أو اختر OCR يدويًا."
  ],
  [
    "OCR fallback failed; attempting native PDF text.",
    "Échec de l’OCR de secours ; tentative de texte PDF natif.",
    "Falló OCR alternativo; intentando texto PDF nativo.",
    "OCR-Fallback fehlgeschlagen; nativer PDF-Text wird versucht.",
    "OCR alternativo fallito; tentativo testo PDF nativo.",
    "OCR alternativo falhou; tentando texto PDF nativo.",
    "Yedek OCR başarısız; yerel PDF metni deneniyor.",
    "فشل OCR البديل؛ ستتم محاولة النص الأصلي."
  ],
  [
    "OCR page limit exceeded; attempting native PDF text only.",
    "Limite de pages OCR dépassée ; tentative de texte natif uniquement.",
    "Límite de páginas OCR superado; intentando solo texto nativo.",
    "OCR-Seitenlimit überschritten; nur nativer Text wird versucht.",
    "Limite pagine OCR superato; solo testo nativo.",
    "Limite de páginas OCR excedido; tentando apenas texto nativo.",
    "OCR sayfa sınırı aşıldı; yalnızca yerel metin deneniyor.",
    "تم تجاوز حد صفحات OCR؛ ستتم محاولة النص الأصلي فقط."
  ],
  [
    "AnyDoc could not convert this PDF; Docling.rs extracted its native text layer.",
    "AnyDoc n’a pas converti ce PDF ; Docling.rs a extrait le texte natif.",
    "AnyDoc no pudo convertir este PDF; Docling.rs extrajo texto nativo.",
    "AnyDoc konnte das PDF nicht konvertieren; Docling.rs extrahierte den nativen Text.",
    "AnyDoc non ha convertito il PDF; Docling.rs ha estratto il testo nativo.",
    "AnyDoc não converteu o PDF; Docling.rs extraiu o texto nativo.",
    "AnyDoc PDF’yi dönüştüremedi; Docling.rs yerel metni çıkardı.",
    "تعذر تحويل PDF بواسطة AnyDoc؛ استخرج Docling.rs النص الأصلي."
  ],
  [
    "Docling.rs fallback also failed.",
    "Échec également de Docling.rs.",
    "También falló Docling.rs.",
    "Auch Docling.rs-Fallback fehlgeschlagen.",
    "Anche Docling.rs è fallito.",
    "Docling.rs também falhou.",
    "Docling.rs yedek motoru da başarısız.",
    "فشل Docling.rs البديل أيضًا."
  ],
  [
    "AnyDoc could not convert this PDF; LiteParse was used as a fallback.",
    "AnyDoc n’a pas converti ce PDF ; LiteParse a servi de secours.",
    "AnyDoc no pudo convertir este PDF; se usó LiteParse.",
    "AnyDoc konnte das PDF nicht konvertieren; LiteParse wurde genutzt.",
    "AnyDoc non ha convertito il PDF; usato LiteParse.",
    "AnyDoc não converteu o PDF; LiteParse foi usado.",
    "AnyDoc PDF’yi dönüştüremedi; LiteParse kullanıldı.",
    "تعذر تحويل PDF بواسطة AnyDoc؛ استُخدم LiteParse."
  ],
  [
    "loading tesseract core",
    "chargement du moteur Tesseract",
    "cargando motor Tesseract",
    "Tesseract-Kern wird geladen",
    "caricamento motore Tesseract",
    "carregando motor Tesseract",
    "Tesseract motoru yükleniyor",
    "تحميل محرك Tesseract"
  ],
  [
    "initializing tesseract",
    "initialisation de Tesseract",
    "inicializando Tesseract",
    "Tesseract wird initialisiert",
    "inizializzazione Tesseract",
    "inicializando Tesseract",
    "Tesseract başlatılıyor",
    "تهيئة Tesseract"
  ],
  [
    "loading language traineddata",
    "chargement du modèle linguistique",
    "cargando modelo de idioma",
    "Sprachmodell wird geladen",
    "caricamento modello linguistico",
    "carregando modelo de idioma",
    "Dil modeli yükleniyor",
    "تحميل نموذج اللغة"
  ],
  [
    "initializing api",
    "initialisation de l’API locale",
    "inicializando API local",
    "Lokale API wird initialisiert",
    "inizializzazione API locale",
    "inicializando API local",
    "Yerel API başlatılıyor",
    "تهيئة الواجهة المحلية"
  ],
  [
    "recognizing text",
    "reconnaissance du texte",
    "reconociendo texto",
    "Texterkennung",
    "riconoscimento del testo",
    "reconhecendo texto",
    "Metin tanınıyor",
    "التعرف على النص"
  ],
  [
    "loading language traineddata completed",
    "modèle linguistique chargé",
    "modelo de idioma cargado",
    "Sprachmodell geladen",
    "modello linguistico caricato",
    "modelo de idioma carregado",
    "Dil modeli yüklendi",
    "تم تحميل نموذج اللغة"
  ]
];
