# NeroMath 0.6.0 – Windows x64, Notepad++ (Blood)

Un editor matematico visuale continuo su foglio A4 incorporato in Notepad++, con host nativo scritto in [Blood](https://github.com/anomalyco/blood) (`NeroMath.dll`, zero shim C).

## Funzionalità principali

- **Host nativo in Blood (`blood/src/`)**: esportazioni ABI Notepad++, pannello agganciato, finestre di dialogo Win32, salvataggio atomico su disco e integrazione COM WebView2 senza C/C++.
- **Foglio A4 continuo multipagina**: guide visive di cambio pagina ogni 297 mm e contatore live di pagine e formule.
- **Autosalvataggio e ripristino**: salva automaticamente le bozze in `%LOCALAPPDATA%\NeroMath\drafts (slot per sessione; la vecchia autosave.nmath rimane recuperabile)` e propone il ripristino o lo scarto alla riapertura.
- **Interfaccia bilingue (IT / EN)** e **tema scuro completo** (barra, tavolozza, tastiera e foglio coordinati), oltre a carta bianca e tema Notepad++.
- **145 simboli e modelli** in 8 categorie + tastiera matematica agganciata a lato (o sopra il foglio nelle finestre strette).
- **Scorciatoie e accessibilità**: `Ctrl+M` (formula in linea), `Ctrl+Shift+M` (formula centrata), `Ctrl+Shift+K` (tastiera), `Ctrl+S` / `Ctrl+O` / `Ctrl+P`, `Ctrl+Shift+E` (esercizio), `Esc` per tornare al testo, navigazione a frecce tra le schede (`role="tablist"`).
- **Formato `.nmath` v2** (con importazione v1), export Markdown pulito e stampa PDF A4 nativa (margini 18 mm, MathML statico). Nessuna richiesta di rete esterna.

## Installazione

1. Chiudi Notepad++ dopo aver salvato i file aperti.
2. Copia la cartella `dist-v06\NeroMath` in `C:\Program Files\Notepad++\plugins\` (mantieni `NeroMath.dll` e la cartella `assets` insieme).
3. Apri **Plugin > NeroMath > Apri editor matematico** (`Ctrl+Alt+M`).

## Build e verifiche

Prerequisiti: Windows x64, Blood `0.0.28`, LLVM/Clang 16+ (`clang.exe`, `lld-link.exe`), Visual Studio Build Tools 2022 + Windows SDK, Node.js, Edge / WebView2 Runtime.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1
npm ci --prefix qa --ignore-scripts
node qa/word-smoke.cjs
cmd /c qa-native.cmd
```

- `build.ps1` esegue `blood check`, `blood lint`, `blood test`, compila `NeroMath.dll` in Blood e impacchetta `dist-v06\NeroMath`.
- `qa/word-smoke.cjs` verifica scrittura, drag/drop al cursore esatto, autosalvataggio/ripristino, impaginazione multipagina A4, cambio lingua IT/EN, scorciatoie, accessibilità, temi, tastiera e zero richieste remote.
- `qa-native.cmd` compila ed esegue `NativeQaBlood.exe` (in Blood): carica `NeroMath.dll`, verifica i 6 export Notepad++, registrazione dock, inserimento Scintilla, autosalvataggio e chiusura pulita, poi verifica la stampa PDF A4 nativa via WebView2.

Licenza sorgenti NeroMath: GPL-3.0-or-later.


## Verso 1.0
- Il cursore attraversa le formule senza cancellarle: test reali con testo prima, fra e dopo le formule.
- Bozze separate per sessione, selettore Bozze e limiti UTF-8 controllati.
- Installazione portatile senza amministratore con Install-NeroMath.ps1; DLL non firmata.
- Il pin del DLL resta necessario con Blood 0.0.28: vedi BLOOD-LIFECYCLE.md.
