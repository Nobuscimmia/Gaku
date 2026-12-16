<div align="center">

<img src="docs/logo.png" width="110" alt="Gaku logo">

# Gaku 額

**Your drawings and lithographs, framed and catalogued.**
A personal archive for an art collection, for Windows and Android.

**English** · [Italiano](README.it.md)

[**⬇ Download for Windows & Android**](../../releases/latest) · [How to install](#download--install)

![Version](https://img.shields.io/badge/version-1.1.0-C9A45C)
![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)
![OpenCV.js](https://img.shields.io/badge/OpenCV.js-4.12-5C3EE8?logo=opencv&logoColor=white)
![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20Android-444)
![Framework](https://img.shields.io/badge/framework-none%20(vanilla%20JS)-444)

<img src="docs/screenshots/gallery.jpg" width="900" alt="Gaku gallery">

</div>

---

## What it is

Gaku (額, *frame*) is a catalogue for the drawings and prints you own. Take a
photo of a sheet: Gaku finds its edges, straightens the perspective and throws
away the table around it. Then fill in a record for the work (artist, year,
technique, edition number, signature, dedication, certificate, where you bought
it and what it is worth) and browse everything in a clean gallery and a
full-screen viewer.

Everything stays on your device. PC and phone keep the same archive by talking
to each other directly over your home Wi-Fi, protected by a one-time PIN. No
account, no cloud, no internet needed.

> The interface is in Italian.

## Highlights

| | |
|---|---|
| ✂️ **Automatic crop** | OpenCV.js finds the four corners of the sheet, corrects the perspective and removes the background. Drag the corners (with a magnifying loupe) to fix them by hand; **Ruota** rotates, **Automatico** runs detection again, **Tutta la foto** keeps the whole picture. |
| 🖼️ **Three kinds of work** | *Disegno* (drawing), *Litografia firmata* (signed lithograph) and *Edizione limitata* (limited edition, with its number, e.g. `23/100`). |
| 🗂️ **A record for every work** | Title, artist, year, technique, size in cm, signed, dedication (with its text), certificate of authenticity with its own photo, provenance, purchase date, price paid, estimated value and notes. Artists and common techniques are suggested as you type. |
| 🔎 **Gallery** | Thumbnails that keep each work's proportions, edition badges, filters by kind and by artist, search across title, artist, technique, notes and provenance, and sorting by date added, artist, title, year or value. |
| 🔍 **Viewer** | Full-screen image. Zoom with the mouse wheel, pinch or double tap. Swipe (or use the arrow keys on PC) to go to the next work, drag down to close. The ⓘ button opens a details panel, where you can also look at the certificate. |
| 📷 **Adding works** | On Android: camera or photo gallery. On PC: choose a file or simply drag a photo onto the window. |
| 🔄 **PC ⇄ phone sync over Wi-Fi** | The PC shows its address and a 6-digit PIN, new every time; the phone connects and both sides exchange only new or changed works, at full resolution. The most recent edit wins, and deletions are synced too. |
| 💾 **Stays on the device** | Records and images live in the app's local database (IndexedDB). Images are saved straightened as JPEG (up to 3000 px), with a 600 px thumbnail for the gallery. |

## Screenshots

<table>
  <tr>
    <td colspan="2"><img src="docs/screenshots/viewer.jpg" alt="Viewer with the details panel"></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>Viewer</b>: the full image with the details panel and the certificate button</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/editor.jpg" alt="Automatic crop"></td>
    <td><img src="docs/screenshots/form.jpg" alt="Record of a work"></td>
  </tr>
  <tr>
    <td align="center"><b>Crop</b>: edges found on a photo of a sheet on a table</td>
    <td align="center"><b>Record</b>: a limited-edition lithograph, 23/100</td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/m_gallery.jpg" width="31%" alt="Phone gallery">
      <img src="docs/screenshots/m_viewer.jpg" width="31%" alt="Phone viewer">
      <img src="docs/screenshots/m_form.jpg" width="31%" alt="Phone record">
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center"><b>On the phone</b>: the same app with the mobile layout</td>
  </tr>
</table>

<sub>The works in the screenshots are abstract images generated for this page; artists and titles are made up.</sub>

## Download & install

Get the latest version from the **[Releases](../../releases/latest)** page.

### Windows 10 / 11 (64-bit)

1. Download **`Gaku-Setup-<version>.exe`**.
2. Run it. The installer is not code-signed, so Windows may show
   *"Windows protected your PC"*: click **More info → Run anyway**.
3. Windows asks for **administrator rights**: Gaku installs in
   `Program Files` for all users and adds a firewall rule (private networks
   only) so the phone can reach the PC during sync.
4. Follow the wizard (in Italian) and open **Gaku** from the Start menu or
   the desktop shortcut.

To update, run the new installer over the old one. Uninstalling never deletes
your archive, which stays in `%APPDATA%\Gaku`.

### Android 7.0+

1. Download **`Gaku-<version>.apk`** on the phone (or copy it there).
2. Open it. The first time, Android asks to **allow installs from this
   source** (your browser or file manager): turn it on and go back.
3. Tap **Install**. Ignore the Play Protect warning, if any: the app is not
   on the Play Store, so Google doesn't know it.
4. When you add the first work, allow access to the **camera** (or pick a
   photo from the gallery).

### First steps

- **Add a work:** press **Aggiungi** (on PC you can also drop a photo onto the
  window), check the corners, press **Fatto**, fill in the record and press
  **Salva**.
- **Best results when cropping:** a light sheet on a dark surface, even light,
  no reflections. Works under glass reflect light: shoot them slightly from
  the side, or out of the frame.

### Syncing PC and phone

1. Put PC and phone on the **same Wi-Fi network**.
2. On the PC press **Sincronizza**: the PC address (e.g. `192.168.1.20`) and a
   **6-digit PIN** appear. Keep this window open.
3. On the phone press **Sincronizza**, type the address and the PIN, then
   **Sincronizza**. The address is remembered for next time.

The sync server runs on the PC (port 47321) only while that window is open.
If Windows treats your network as *Public*, it blocks the connection: set the
network to *Private*. After five wrong PINs the server pauses for 30 seconds.

## How it's built

```
electron/main.js        Electron window, single instance, bridge to the sync server
electron/preload.js     safe bridge between the UI and the main process (PC only)
electron/sync-server.js temporary Wi-Fi server with PIN (Node http, no dependencies)
www/index.html          the whole UI (vanilla JS, no framework)
www/css/app.css         dark theme, desktop and phone layouts
www/js/scanner.js       edge detection and perspective correction (OpenCV.js)
www/js/editor.js        crop screen with draggable corners and loupe
www/js/form.js          record of a work
www/js/gallery.js       grid, filters, search, sorting
www/js/viewer.js        full screen with zoom and swipe
www/js/db.js            IndexedDB archive (records, images, deletions for sync)
www/js/capture.js       camera/gallery on Android, file on PC
www/js/sync.js          sync client on the phone, answers on the PC
www/js/app.js           start-up and the "add" flow
android/                Capacitor 8 project (cleartext traffic allowed for LAN sync)
build/gaku.nsi          Windows installer (NSIS 3)
scripts/                copy of the libraries into www/lib, Windows build
```

The same `www/` folder runs in Electron on Windows and in the Android WebView.

## Run from source

Requirements: **Node.js 20+**; for Android also **Android Studio** and **JDK 21**.

```powershell
npm install          # dependencies + copies opencv.js and capacitor.js into www/lib
npm start            # opens the app in Electron
npm run dist:win     # dist/win-unpacked + dist/Gaku-Setup-<version>.exe (needs NSIS 3)
```

Android:

```powershell
npm run android:sync   # after every change to www/
npm run android:open   # Android Studio → Run, or Build › Generate Signed Bundle/APK
```

## Notes

- There is no cloud: if you lose a device that was never synced, its archive
  is lost too. Sync with a second device from time to time.
- The phone talks to the PC over plain HTTP on your local network, protected
  by the PIN. Use it only on a home network you trust.

---

<div align="center">
<sub>© 2026 Nobuscimmia. All rights reserved.</sub>
</div>
