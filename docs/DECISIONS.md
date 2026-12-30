# Decisioni e verifiche
- GStack (https://github.com/garrytan/gstack): verifica attraverso il prodotto, evidenza riproducibile, ispezione visiva reale di screenshot e PDF prima di dichiarare completato il lavoro.
- PStack (https://github.com/backnotprop/pstack): confini netti tra logica pura (`protocol.blood`), FFI Win32 (`win32.blood`), dispatch COM (`com.blood`) e host Notepad++ (`host.blood`), guardia per il layout interno di Notepad++, bridge locale a messaggi consentiti.
- MStack (https://github.com/mattpocock/skills): separazione native host/worksheet, fixture riproducibili, test unitari puri in Blood + harness nativo `NativeQaBlood.exe` + test Playwright end-to-end.
- AStack / LLM Wiki (https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f): mantenere decisioni, prove, problemi noti e prossimi passi.
- Design references: unslop (https://github.com/heydamir/unslop), taste-skill (https://github.com/Leonxlnx/taste-skill), impeccable (https://github.com/pbakaus/impeccable). Applicato: chrome silenzioso senza box ovunque, gerarchia chiara con una sola azione primaria, icone SVG 14px coerenti, barra di stato ancorata in basso, tema scuro unificato su tutta l'interfaccia, ombre fisiche discrete sul foglio A4, zero gradienti o badge promozionali.
- Copy: humanizer (https://github.com/blader/humanizer) e stop-slop (https://github.com/hardikpandya/stop-slop), etichette operative brevi e oneste in IT/EN.

## 0.6.0 (Porting nativo in Blood + Redesign + Miglioramenti)
- **Host nativo in Blood (`blood/src/`)**: `NeroMath.dll` viene compilata con `blood build neromath --emit cdylib --target x86_64-pc-windows-msvc` collegando `WebView2LoaderStatic.lib` e le librerie Win32 di sistema, con zero codice C/C++.
- **Stato globale senza mutable global**: `HostState` allocato su heap di processo e ancorato tramite variabile d'ambiente privata di processo (`pid:addr`), validata su `GetCurrentProcessId()`.
- **Pinning DLL (`GET_MODULE_HANDLE_EX_FLAG_PIN`)**: il test live `NativeQaBlood.exe dll` ha scoperto un crash `0xc0000005` allo scaricamento tramite `FreeLibrary` (dovuto ai distruttori FLS del runtime Blood e a callback COM WebView2 asincrone). Il pinning del modulo fino alla chiusura del processo ha azzerato il difetto (`exit 0`).
- **Scrittura atomica**: salvataggi `.nmath`, `.md` e autosalvataggi usano `.tmp` + `MoveFileExW(MOVEFILE_REPLACE_EXISTING)` invece di `ofstream` con troncamento diretto.
- **Redesign visivo verificato (GStack)**: l'ispezione di `dark-theme.png` ha rilevato uno sfasamento di transizione CSS tra barra e pulsanti durante il cambio tema; rimossa la transizione sui colori del tema e soppresso il doppio bordo nero di MathLive in focus (`keyboard.png`), rendendo il cambio tema istantaneo e coerente.
- **Qualità editor**: plugin ProseMirror `uniqueMathIdPlugin` contro collisioni `data-mathid` in copia/incolla o import, filtro su formule vuote in export Markdown, impaginazione A4 multipagina a schermo, autosalvataggio con banner di ripristino, switch IT/EN e scorciatoie da tastiera complete.

## 0.5.0
Decisione: sostituire i blocchi di input con ProseMirror, un documento strutturato continuo. MathLive NodeView mantiene le formule come atomi inline o block; lo stato PM serializza il documento, undo/redo e cursor/drop usano transazioni. Si conserva l'host nativo e l'export statico MathML.
