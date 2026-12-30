# Decisioni e verifiche
- GStack (https://github.com/garrytan/gstack): verifica attraverso il prodotto, evidenza riproducibile, non dichiarare completato un'esportazione solo perché l'API ha restituito successo.
- PStack (https://github.com/backnotprop/pstack): cambi piccoli, confini verificabili, guardia per il layout interno di Notepad++, bridge locale a messaggi consentiti.
- MStack (https://github.com/mattpocock/skills): separazione native host/worksheet, fixture riproducibili, test end-to-end.
- AStack / LLM Wiki (https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): mantenere decisioni, prove, problemi noti e prossimi passi.
- Design references: unslop di Damir Sokolovsky (@heydamir), https://github.com/heydamir/unslop (CC BY 4.0), https://github.com/Leonxlnx/taste-skill, https://github.com/pbakaus/impeccable. Riferimento visuale utente: editor matematico classico, toolbar piatta, carta, niente gradienti o badge promozionali; una tinta operativa, focus esplicito, rapporto A4.
- Copy: https://github.com/blader/humanizer e https://github.com/hardikpandya/stop-slop, etichette operative brevi e nessuna promessa infondata.
Le fonti sono state consultate come guida, non installate come plugin globali né eseguiti i loro script.

## QA
- Frontend: node qa/word-smoke.cjs (Playwright Core con Edge locale). Verifica drag/drop misto e temi, export secondo contratto, roundtrip e zero remote requests nella sessione test.
- Native: qa-native.cmd usa WebView2 PrintToPdf in finestra di test nascosta. In v0.3 il PDF letter mostrava testo ma mancavano formule: il test visivo ha rilevato il difetto. Corretto con MathML statico in stampa e impostazioni native A4; la nuova pagina contiene frazione e limite, margini 18 mm.
- Stato: prototipo locale. Priorità futura autosalvataggio con recovery, copertura template completa, interazioni reali con tastiera, accessibilità e test multi-DPI. Vedi README per lo stato della release.
 
## 0.5.0
Decisione: sostituire i blocchi di input con ProseMirror, un documento strutturato continuo. MathLive NodeView mantiene le formule come atomi inline o block; lo stato PM serializza il documento, undo/redo e cursor/drop usano transazioni. Si conserva l'host nativo e l'export statico MathML. Test trascinamento tra due parole verifica il punto esatto, non solo presenza di una formula. Il PDF nativo è stato rigenerato e ispezionato.
