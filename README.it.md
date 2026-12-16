<div align="center">

<img src="docs/logo.png" width="110" alt="Logo di Gaku">

# Gaku 額

**I tuoi disegni e le tue litografie, in cornice e in ordine.**
L'archivio personale della collezione d'arte, su Windows e Android.

[English](README.md) · **Italiano**

[**⬇ Scarica per Windows e Android**](../../releases/latest) · [Come si installa](#scaricare-e-installare)

![Versione](https://img.shields.io/badge/versione-1.1.0-C9A45C)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![OpenCV.js](https://img.shields.io/badge/OpenCV.js-4.12-5C3EE8?logo=opencv&logoColor=white)
![Piattaforme](https://img.shields.io/badge/piattaforme-Windows%20%7C%20Android-444)
![Framework](https://img.shields.io/badge/framework-nessuno%20(JS%20puro)-444)

<img src="docs/screenshots/gallery.jpg" width="900" alt="Galleria di Gaku">

</div>

---

## Cos'è

Gaku (額, *cornice*) è il catalogo dei disegni e delle stampe che possiedi.
Fotografi un foglio: Gaku ne trova i bordi, raddrizza la prospettiva e scarta
il tavolo intorno. Poi compili la scheda dell'opera (artista, anno, tecnica,
numero di tiratura, firma, dedica, certificato, dove l'hai presa e quanto vale)
e sfogli tutto in una galleria ordinata e in un visualizzatore a schermo pieno.

Tutto resta sul tuo dispositivo. PC e telefono tengono lo stesso archivio
parlandosi direttamente attraverso il Wi-Fi di casa, con un PIN usa e getta.
Niente account, niente cloud, niente internet.

## Cosa sa fare

| | |
|---|---|
| ✂️ **Ritaglio automatico** | OpenCV.js trova i quattro angoli del foglio, corregge la prospettiva e toglie lo sfondo. Gli angoli si sistemano a mano trascinandoli, con una lente d'ingrandimento; **Ruota** gira la foto, **Automatico** rifà il rilevamento, **Tutta la foto** tiene l'immagine intera. |
| 🖼️ **Tre tipi di opera** | *Disegno*, *Litografia firmata* ed *Edizione limitata* (con il numero di tiratura, es. `23/100`). |
| 🗂️ **Una scheda per ogni opera** | Titolo, artista, anno, tecnica, dimensioni in cm, firma, dedica (con il testo), certificato di autenticità con la sua foto, provenienza, data d'acquisto, prezzo pagato, valore stimato e note. Mentre scrivi ti suggerisce gli artisti già inseriti e le tecniche più comuni. |
| 🔎 **Galleria** | Miniature che mantengono le proporzioni di ogni opera, etichetta della tiratura, filtri per tipo e per artista, ricerca su titolo, artista, tecnica, note e provenienza, ordinamento per data d'inserimento, artista, titolo, anno o valore. |
| 🔍 **Visualizzatore** | Immagine intera a schermo pieno. Zoom con la rotellina, il pizzico o il doppio tocco. Scorri (o usa le frecce sul PC) per passare all'opera successiva, trascina in giù per chiudere. Il tasto ⓘ apre il pannello dei dettagli, da cui si vede anche il certificato. |
| 📷 **Aggiungere le opere** | Su Android: fotocamera o galleria del telefono. Su PC: scegli un file o trascina la foto direttamente nella finestra. |
| 🔄 **PC ⇄ telefono via Wi-Fi** | Il PC mostra il suo indirizzo e un PIN di 6 cifre, nuovo ogni volta; il telefono si collega e si scambiano solo le opere nuove o modificate, a piena risoluzione. Vince la modifica più recente, e anche le eliminazioni passano dall'altra parte. |
| 💾 **Resta sul dispositivo** | Schede e immagini stanno nel database locale dell'app (IndexedDB). Le immagini si salvano raddrizzate in JPEG (fino a 3000 px), con una miniatura da 600 px per la galleria. |

## Schermate

<table>
  <tr>
    <td colspan="2"><img src="docs/screenshots/viewer.jpg" alt="Visualizzatore con il pannello dei dettagli"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Visualizzatore</b>: l'immagine intera con il pannello dei dettagli e il tasto del certificato</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/editor.jpg" alt="Ritaglio automatico"></td>
    <td><img src="docs/screenshots/form.jpg" alt="Scheda di un'opera"></td>
  </tr>
  <tr>
    <td align="center"><b>Ritaglio</b>: bordi trovati sulla foto di un foglio appoggiato sul tavolo</td>
    <td align="center"><b>Scheda</b>: una litografia a edizione limitata, 23/100</td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/m_gallery.jpg" width="31%" alt="Galleria sul telefono">
      <img src="docs/screenshots/m_viewer.jpg" width="31%" alt="Visualizzatore sul telefono">
      <img src="docs/screenshots/m_form.jpg" width="31%" alt="Scheda sul telefono">
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Sul telefono</b>: la stessa app, impaginata per lo schermo piccolo</td>
  </tr>
</table>

<sub>Le opere delle schermate sono immagini astratte create per questa pagina; artisti e titoli sono inventati.</sub>

## Scaricare e installare

L'ultima versione è nella pagina **[Releases](../../releases/latest)**.

### Windows 10 / 11 (64 bit)

1. Scarica **`Gaku-Setup-<versione>.exe`**.
2. Aprilo. L'installer non ha la firma digitale, quindi Windows può mostrare
   *«PC protetto da Windows»*: clicca **Ulteriori informazioni → Esegui comunque**.
3. Windows chiede i **permessi di amministratore**: Gaku si installa in
   `Programmi` per tutti gli utenti e aggiunge una regola del firewall (solo
   reti private) perché il telefono possa raggiungere il PC durante la
   sincronizzazione.
4. Segui la procedura e apri **Gaku** dal menu Start o dal collegamento sul
   desktop.

Per aggiornare basta lanciare il nuovo installer sopra il vecchio.
Disinstallando, l'archivio delle opere non viene cancellato: resta in
`%APPDATA%\Gaku`.

### Android 7.0 o successivo

1. Scarica **`Gaku-<versione>.apk`** sul telefono (o copiacelo).
2. Aprilo. La prima volta Android chiede di **consentire l'installazione da
   questa fonte** (il browser o il gestore file): attivala e torna indietro.
3. Tocca **Installa**. Se compare l'avviso di Play Protect, ignoralo: l'app
   non è sul Play Store, quindi Google non la conosce.
4. Quando aggiungi la prima opera, consenti l'accesso alla **fotocamera**
   (oppure scegli una foto dalla galleria).

### Primi passi

- **Aggiungere un'opera:** premi **Aggiungi** (sul PC puoi anche trascinare
  una foto nella finestra), controlla gli angoli, premi **Fatto**, compila la
  scheda e premi **Salva**.
- **Per un ritaglio migliore:** foglio chiaro su un fondo scuro, luce
  uniforme, niente riflessi. Le opere sotto vetro riflettono: fotografale un
  po' di lato oppure fuori dalla cornice.

### Sincronizzare PC e telefono

1. PC e telefono sulla **stessa rete Wi-Fi**.
2. Sul PC premi **Sincronizza**: compaiono l'indirizzo del PC (es.
   `192.168.1.20`) e un **PIN di 6 cifre**. Lascia aperta questa finestra.
3. Sul telefono premi **Sincronizza**, inserisci indirizzo e PIN, poi
   **Sincronizza**. L'indirizzo viene ricordato per la volta dopo.

Il server sul PC (porta 47321) resta acceso solo finché quella finestra è
aperta. Se Windows considera la rete *Pubblica*, blocca il collegamento:
impostala come *Privata*. Dopo cinque PIN sbagliati il server si ferma per
30 secondi.

## Com'è fatto

```
electron/main.js        finestra Electron, istanza unica, ponte verso il server di sync
electron/preload.js     ponte sicuro fra interfaccia e processo principale (solo PC)
electron/sync-server.js server Wi-Fi temporaneo con PIN (http di Node, senza dipendenze)
www/index.html          tutta l'interfaccia (JavaScript puro, nessun framework)
www/css/app.css         tema scuro, impaginazione PC e telefono
www/js/scanner.js       rilevamento dei bordi e raddrizzamento (OpenCV.js)
www/js/editor.js        schermata di ritaglio con angoli trascinabili e lente
www/js/form.js          scheda dell'opera
www/js/gallery.js       griglia, filtri, ricerca, ordinamento
www/js/viewer.js        schermo intero con zoom e scorrimento
www/js/db.js            archivio IndexedDB (schede, immagini, eliminazioni per la sync)
www/js/capture.js       fotocamera/galleria su Android, file su PC
www/js/sync.js          client di sincronizzazione sul telefono, risposte sul PC
www/js/app.js           avvio e flusso «Aggiungi»
android/                progetto Capacitor 8 (traffico in chiaro consentito per la sync in rete locale)
build/gaku.nsi          installer Windows (NSIS 3)
scripts/                copia delle librerie in www/lib, compilazione per Windows
```

La stessa cartella `www/` gira in Electron su Windows e nella WebView di Android.

## Avviare dal sorgente

Serve **Node.js 20+**; per Android anche **Android Studio** e il **JDK 21**.

```powershell
npm install          # dipendenze + copia di opencv.js e capacitor.js in www/lib
npm start            # apre l'app in Electron
npm run dist:win     # dist/win-unpacked + dist/Gaku-Setup-<versione>.exe (serve NSIS 3)
```

Android:

```powershell
npm run android:sync   # dopo ogni modifica a www/
npm run android:open   # Android Studio → Run, oppure Build › Generate Signed Bundle/APK
```

## Note

- Non c'è un cloud: se perdi un dispositivo mai sincronizzato, perdi anche il
  suo archivio. Ogni tanto sincronizza con un secondo dispositivo.
- Il telefono parla con il PC in HTTP semplice sulla rete di casa, protetto
  dal PIN. Usalo solo su una rete di cui ti fidi.

---

<div align="center">
<sub>© 2026 Nobuscimmia. Tutti i diritti riservati.</sub>
</div>
