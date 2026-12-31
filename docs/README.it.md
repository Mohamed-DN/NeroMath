# NeroMath

**Il tuo quaderno di matematica digitale.**

Scrivi testo normale e formule nello stesso foglio A4. Clicca o trascina i simboli, imposta frazioni, integrali, derivate e matrici, annota i passaggi e salva il risultato in PDF. Non serve imparare LaTeX.

[Guida completa in italiano](USER-GUIDE.it.md) · [English README](../README.md)

![Anteprima dell'editor](images/editor.png)

## Scarica 1.0.0 RC2

| Edizione | Sistema | Download |
| --- | --- | --- |
| HTML portatile, senza installazione | Windows, macOS, Linux | [HTML](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.2/NeroMath-1.0.0-rc.2-web.html) |
| Applicazione autonoma | Windows x64 | [ZIP](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.2/NeroMath-1.0.0-rc.2-standalone-x64.zip) |
| Plugin Notepad++ | Windows x64 | [ZIP](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.2/NeroMath-1.0.0-rc.2-x64.zip) |
| Estensione VS Code desktop | Windows, macOS, Linux | [VSIX](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.2/NeroMath-vscode-1.0.0-rc.2.vsix) |

[Checksum SHA-256](https://github.com/Mohamed-DN/NeroMath/releases/download/v1.0.0-rc.2/NeroMath-1.0.0-rc.2-SHA256SUMS.txt) · [Release](https://github.com/Mohamed-DN/NeroMath/releases/tag/v1.0.0-rc.2)

## Come iniziare

1. Scarica l'edizione HTML e aprila sul computer (oppure scegli uno degli altri pacchetti).
2. Scrivi sul foglio A4; usa Ctrl+M per inserire una formula in linea o Ctrl+Shift+M per inserirla centrata.
3. Usa le categorie della tavolozza (222 voci nel ramo di sviluppo, che aggiunge anche i pulsanti rapidi ∞, −∞, +∞ e ℝ) per inserire simboli e annotazioni, poi premi Esc per tornare al testo.
4. Salva il file modificabile `.nmath` ed esporta una copia PDF. In VS Code l'export PDF avviene tramite HTML stampabile.

[Installazione e guida passo passo](USER-GUIDE.it.md)

## Stato del progetto

RC2 è una versione candidata alla 1.0, non la versione stabile definitiva. La CI su Windows, Ubuntu e macOS ha superato i test della release; le applicazioni native Blood sono solo Windows x64 e non sono ancora firmate. Le modalità HTML e VS Code sono multipiattaforma, senza garanzia per ogni distribuzione o browser. L'anteprima di stampa è il riferimento per le pagine A4.

[Build e test](BUILD.md) · [Roadmap](PRODUCT-ROADMAP.md) · [Release gates](RELEASE-GATES.md)

Licenza [GPL-3.0-or-later](../LICENSE).
