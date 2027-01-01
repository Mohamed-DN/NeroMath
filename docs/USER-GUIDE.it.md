# Guida utente NeroMath

[README principale](../README.md) · [English](USER-GUIDE.md)

NeroMath 1.0.0 è un quaderno matematico visuale. Puoi scrivere testo e formule sullo stesso foglio A4, senza memorizzare comandi LaTeX. L'editor è uguale nelle quattro edizioni; cambiano installazione, salvataggio e stampa.

## Installazione

### Versione HTML portatile (Windows, macOS, Linux)

1. [Scarica il file HTML](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-web.html) e salvalo in una cartella del computer.
2. Aprilo con Chrome, Edge o un browser desktop compatibile.
3. Scrivi direttamente sul foglio. Non servono account, server, Node.js o connessione Internet dopo il download. Mantieni il file nella stessa posizione per facilitare il recupero delle bozze.

### Applicazione autonoma (Windows x64)

1. [Scarica lo ZIP standalone](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-standalone-x64.zip) ed estrailo.
2. Lascia la cartella `assets` accanto a `NeroMath.exe`.
3. Apri l'eseguibile. Non occorre Notepad++.

È necessario il runtime Microsoft Edge WebView2.

### Plugin Notepad++ (Windows x64)

1. [Scarica lo ZIP del plugin](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-x64.zip) ed estrailo.
2. Salva i documenti aperti e chiudi Notepad++.
3. Copia la cartella **NeroMath** nella cartella `plugins` di Notepad++. Il percorso tipico è:

       C:\Program Files\Notepad++\plugins\NeroMath\NeroMath.dll
       C:\Program Files\Notepad++\plugins\NeroMath\assets\

4. Riapri Notepad++: **Plugin > NeroMath > Apri editor matematico** oppure Ctrl+Alt+M.
5. Se il pannello è piccolo, premi **Espandi** o ridimensionalo manualmente. L'espansione automatica è prevista per Notepad++ 8.8.5.

Per installare senza amministratore, estrai Notepad++ portatile x64 in una cartella personale e, da PowerShell nella cartella estratta di NeroMath, esegui:

    .\Install-NeroMath.ps1 -NotepadPlusPlusDirectory "$HOME\Apps\Notepad++" -WhatIf

Sostituisci il percorso con quello reale di Notepad++, controlla l'anteprima e ripeti il comando senza `-WhatIf`. L'installer conserva una copia del plugin precedente e non richiede elevazione. Per Program Files possono servire permessi di amministratore.

### Estensione VS Code (Windows, macOS, Linux)

1. [Scarica il file VSIX](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-vscode-1.0.0.vsix).
2. In VS Code desktop (1.90 o successivo, secondo il manifest), apri la Command Palette e seleziona **Extensions: Install from VSIX...**. Scegli il file scaricato. Se hai il comando `code` disponibile puoi anche eseguire:

       code --install-extension NeroMath-vscode-1.0.0.vsix

3. Avvia **NeroMath: Open New Worksheet** dalla Command Palette.
4. Per riaprire un file `.nmath` usa **Apri** nell'editor oppure il tasto destro sul file nell'Explorer, **NeroMath: Open Worksheet**.

L'estensione è distribuita tramite VSIX, non tramite Marketplace. Le modalità remote e VS Code nel browser non sono state verificate.

### Controlla il download

Confronta l'hash SHA-256 del file scaricato con il [manifest ufficiale](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0/NeroMath-1.0.0-SHA256SUMS.txt). Esempio PowerShell nella cartella Download:

    Get-FileHash .\NeroMath-1.0.0-x64.zip -Algorithm SHA256

Con il comando di GitHub puoi anche controllare che il file sia stato costruito da questo repository: `gh attestation verify FILE --repo Mohamed-DN/NeroMath`.

#### Windows avvisa che l'editore è sconosciuto

Il programma per Windows e il plugin non hanno una firma digitale, perché NeroMath è gratuito e una firma di solito è a pagamento. Al primo avvio di `NeroMath.exe` Windows può mostrare **PC protetto da Windows**.

1. Scarica solo dalla [pagina ufficiale](https://github.com/Mohamed-DN/NeroMath/releases) e confronta l'hash come qui sopra. L'hash dice che il file è intero, non chi l'ha fatto.
2. Se corrisponde, premi **Ulteriori informazioni** e poi **Esegui comunque**.

Non spegnere antivirus o SmartScreen. Se il computer è gestito da una scuola o un'azienda e il pulsante manca, usa l'edizione HTML: si apre nel browser e non mostra l'avviso.

## Interfaccia

| Area | A cosa serve |
| --- | --- |
| Documento | Nuovo, Apri, Salva, Salva con nome, Bozze |
| Esporta | Anteprima, PDF, Markdown |
| Cronologia e Testo | Annulla, ripristina, grassetto, corsivo, sottolineato, elenchi |
| Struttura | Titolo, Esercizio, Linea, Paragrafo |
| Formule | Formula in linea e formula centrata |
| Inserisci | Tabella, Immagine, Grafico |
| Tavolozza | Nove categorie di simboli e ricerca per nome |
| Tastiera | Tastiera matematica laterale, sopra il foglio nelle finestre strette |
| Vista | Pagine A4 o Continua; colore carta, zoom e lingua |

I comandi di integrazione specifici compaiono solo nelle edizioni che li supportano.

## Primo esercizio: una derivata

1. Clicca sul foglio, seleziona **Titolo** e scrivi «Derivate».
2. Premi Invio, inserisci un'intestazione **Esercizio** e scrivi «Consideriamo la funzione».
3. Inserisci uno spazio e premi Ctrl+M (Formula in linea). Scrivi `f(x)=x^2+3x` nel campo matematico.
4. Premi Esc per tornare al testo, oppure sposta il cursore dopo la formula con le frecce o con il mouse. Completa la frase.
5. Su un nuovo paragrafo inserisci una **Formula centrata**. Seleziona il modello Derivata dalla categoria Analisi e compila i campi; scrivi il risultato `f'(x)=2x+3`.
6. Aggiungi la spiegazione sotto, come sul quaderno.

Puoi cliccare sui simboli per inserirli al cursore o trascinarli nel punto in cui stai scrivendo. Clicca su una formula già presente per modificarla; puoi riempire numeratore, denominatore, esponente e altri campi direttamente con mouse e tastiera. Anche Titolo, Esercizio, Linea e Paragrafo si possono trascinare.

## Riordino e correzione

**Riordina** normalizza spazi ripetuti e spazi prima della punteggiatura, rende più leggibili le etichette come `Risposta:` e `Soluzione:`. È una sola modifica annullabile con Ctrl+Z; non riscrive né calcola formule, non modifica blocchi di codice e non cambia le parole.

**Ortografia** attiva il controllo del browser per il testo. I dizionari e il menu contestuale dipendono dal sistema e dall'edizione. **Autocorrezione** è facoltativa e locale: con lingua IT corregge un piccolo elenco di accenti non ambigui quando digiti uno spazio, ad esempio `perche` → `perché`. Non corregge automaticamente `e` in `è`, non modifica i campi matematici e non usa servizi AI. Le formule in linea occupano meno spazio; quelle vuote conservano un'area cliccabile.

## Simboli e annotazioni

I pulsanti rapidi ∞, −∞, +∞ e ℝ sono sempre visibili, indipendentemente dalla categoria. Per scrivere il dominio di un polinomio, inserisci una formula in linea, scrivi D(f)= e clicca ℝ. Per un intervallo, cerca «intervallo» oppure usa Geometria e vettori: trovi intervalli aperti, chiusi, semiaperti e illimitati.

Le categorie sono **Base**, **Annotazioni**, **Analisi**, **Funzioni**, **Insiemi e logica**, **Matrici e sistemi**, **Greco**, **Probabilità**, **Geometria e vettori**. Cerca ad esempio «integrale definito», «radice», «matrice» o «derivata».

### Semplificare una frazione come sul quaderno

Esempio: 18/12 = 3/2.

1. Inserisci una frazione dalla categoria Base e scrivi 18 e 12.
2. Apri **Annotazioni** e seleziona il numero 18 dentro la formula.
3. Clicca **Barra e scrivi il valore residuo sopra** e inserisci 3 nel campo della nota.
4. Ripeti per il 12, inserendo 2.
5. Scrivi il risultato 3/2 nel passaggio successivo.

Puoi usare anche **Barra fattore selezionato**, **Barra inversa**, **Doppia barra**, graffe con nota e **Evidenzia risultato**. Sono annotazioni manuali: NeroMath non esegue né verifica automaticamente la semplificazione.

## Pagine e aspetto

- **Pagine A4:** modalità predefinita. Il foglio mostra separazioni automatiche quando il documento cresce.
- **Continua:** un unico foglio scorrevole, senza spazi tra le pagine.
- **Carta:** bianca o scura; nel plugin puoi usare il tema Notepad++.
- **Zoom e Lingua:** modificabili dalla barra superiore.

Cambiare visualizzazione non modifica il contenuto del documento. Le interruzioni visive avvengono tra blocchi; un paragrafo o una tabella molto lunga può estendersi oltre un A4. Per la consegna controlla sempre l'anteprima del PDF finale.

## Tabelle, immagini e grafici

- **Tabella:** inserisci una tabella e compila le celle. Usa Tab per spostarti; la barra contestuale permette di aggiungere/eliminare righe e colonne.
- **Immagine:** seleziona un PNG, JPEG o WebP locale. Puoi aggiungere un testo alternativo; il programma ridimensiona le immagini grandi e applica limiti di dimensione.
- **Grafico:** seleziona Grafico, inserisci ad esempio `x^2-4` oppure `sin(x)`, imposta gli estremi x/y, seleziona Anteprima grafico e poi Inserisci. Seleziona un grafico esistente e premi Modifica grafico per aggiornarlo. Scrivi `2*x` per moltiplicare; gli angoli sono in radianti. Il grafico è numerico e non sostituisce uno studio matematico del dominio o della continuità. [Sintassi supportata](FUNCTION-PLOT.md).

## Salvataggio e recupero

- **Salva / Salva con nome:** salva un file `.nmath` modificabile, apribile nelle quattro edizioni.
- **Apri:** riapre un quaderno salvato.
- **Bozze:** recupera le copie locali salvate automaticamente. Non sostituiscono il salvataggio esplicito.
- **Markdown:** esporta testo e notazione delle formule; conserva anche il file `.nmath` originale.
- **Inserisci nel file:** disponibile in Notepad++ e VS Code per trasferire il contenuto al documento dell'editor host.

Nel browser il pulsante Salva può aprire una finestra di scelta file o scaricare una nuova copia: verifica nella cartella di destinazione. Spostare l'HTML, cambiare profilo o cancellare i dati del browser può rendere inaccessibili le bozze. In Windows le bozze native si trovano normalmente in `%LOCALAPPDATA%\NeroMath\drafts`; VS Code usa il proprio spazio di archiviazione. Le bozze non sono condivise tra tutte le edizioni.

## Esportazione PDF

| Edizione | Procedura |
| --- | --- |
| Standalone / Notepad++ | Anteprima → Esporta PDF → scegli la destinazione |
| HTML portatile | Esporta PDF / Anteprima → Salva come PDF nella stampa del browser |
| VS Code | PDF via browser → salva HTML stampabile → apri nel browser → stampa in PDF |

Nella stampa del browser scegli A4, scala 100%, disattiva intestazioni e piè di pagina del browser. Apri il PDF finale e controlla che formule, immagini e interruzioni siano corrette. Conserva anche il `.nmath` se devi modificarlo.

## Scorciatoie

| Tasti | Azione |
| --- | --- |
| Ctrl+N | Nuovo |
| Ctrl+O | Apri |
| Ctrl+S | Salva |
| Ctrl+Shift+S | Salva con nome |
| Ctrl+P | Esporta PDF / stampa |
| Ctrl+M | Formula in linea |
| Ctrl+Shift+M | Formula centrata |
| Ctrl+Shift+K | Tastiera matematica |
| Ctrl+Shift+E | Esercizio |
| Ctrl+Alt+1 | Titolo |
| Ctrl+B / I / U | Grassetto / corsivo / sottolineato |
| Ctrl+Z / Y | Annulla / ripristina |
| Esc | Torna dalla formula al testo |

Il browser o l'editor host possono intercettare alcune combinazioni: in quel caso usa i pulsanti nella barra.

## Se qualcosa non funziona

- **Non vedo il plugin:** verifica Notepad++ x64, la struttura della cartella plugin, WebView2 e la presenza di DLL e assets.
- **Il pannello è troppo stretto:** prova Espandi o ridimensionalo.
- **Non trovo il file:** verifica la destinazione di salvataggio o la cartella Download; cerca le bozze nell'editor.
- **Il PDF è diverso dal foglio:** controlla l'anteprima A4, le impostazioni di stampa e i blocchi troppo alti.
- **Non riesco a uscire dalla formula:** premi Esc, poi clicca o sposta il cursore con le frecce nel testo.

Per segnalare un problema, apri una [issue](https://github.com/Mohamed-DN/NeroMath/issues) indicando versione, edizione, sistema operativo e come riprodurlo. Non allegare documenti privati né credenziali.

[README principale](../README.md)
