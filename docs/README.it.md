# NeroMath 0.5.1 – Windows x64, Notepad++
 
Un editor matematico continuo in un foglio A4 incorporato. Scrivi direttamente sulla carta come in un normale editor, premi Invio per un nuovo paragrafo.
- Clicca o trascina una formula dalla barra nel punto desiderato. Compila i campi con mouse e tastiera; Esc esce dalla formula e torna al testo.
- Trascina Titolo, Esercizio, Linea, Paragrafo, Formula in linea o Formula centrata. Puoi trascinare una formula già inserita con la maniglia che appare al passaggio del mouse.
- Grassetto, corsivo, sottolineato, elenchi e annulla/ripristina. 145 simboli e strutture in 8 categorie, oltre alla tastiera MathLive.
- A4 a zoom 100%, colore bianco/scuro/Notepad++; l'export PDF usa carta bianca, margini 18 mm e formule statiche MathML.
- Apri/Salva formato .nmath modificabile (versione 2) e compatibilità di lettura col precedente formato 1. Markdown e Inserisci nel file sono operazioni esplicite; il testo superiore di Notepad++ non viene sostituito automaticamente.
- PDF: confermata produzione A4 nativa WebView2, con formule in linea e centrata, da fixture di prova. Salva il foglio .nmath regolarmente; autosalvataggio non incluso.
- Su Notepad++ 8.8.5 l'espansione automatica usa una compatibilità mirata e verificata; su altre versioni trascinare il divisore. 
## Installazione
Chiudi Notepad++ dopo aver salvato, estrai NeroMath-0.5.1-x64.zip e copia la cartella NeroMath in C:\Program Files\Notepad++\plugins\ (la DLL deve essere in plugins\NeroMath\NeroMath.dll e assets accanto). Apri Plugin > NeroMath > Apri editor matematico. Sostituisci solo un'eventuale cartella NeroMath precedente, senza toccare altri plugin.
## Build
C++17/MSVC x64 (Visual Studio Build Tools 2022), Windows SDK, WebView2 SDK 1.0.4402.50, MathLive 0.112.1, ProseMirror e esbuild (versioni bloccate in editor-deps/package-lock.json).
Esegui restore-v05.ps1 dalla directory del sorgente. Nessun pacchetto globale. I test QA sono qa/word-smoke.cjs per l'editor continuo (npm ci --prefix qa), e qa-native.cmd per WebView2. 
NeroMath native code GPL-3.0-or-later; librerie terze conservano le proprie licenze. 
Test reali frontend/EditorView: digitazione continua e inserimento formula al cursore fra due parti di testo, trascinamento reale di formula/titolo/linea, salvataggio/riapertura v2, export Markdown, carta A4 e tema, zero richieste remote osservate nella sessione. Test nativo: PrintToPdf produce PDF A4 con formule e testo, verificato con estrazione e rendering. Non è stato testato ogni simbolo o ogni combinazione di modifica.

## 0.5.1
Tastiera matematica laterale con scorrimento indipendente: il foglio resta a sinistra. Nelle finestre strette la tastiera si dispone sopra il foglio senza coprirlo.
