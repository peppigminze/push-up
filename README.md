# Liegestütz-Jahr

Handy-App für 2027: am 1. Januar ein Liegestütz, danach jeden Tag einer mehr.
Die Kamera zählt mit, verpasste Tage lassen sich nachholen, von Hand Eingetragenes ist markiert, alles läuft offline.
Mit dem peppigminze-Konto ist der Stand auf allen Geräten gleich, dazu gibt es Rangliste und Freunde. Ohne Konto geht alles andere wie bisher.

**App:** https://pushup.peppigminze.com/

## Installieren

- **iPhone:** Link in Safari öffnen, «Teilen», «Zum Home-Bildschirm».
- **Android:** Link in Chrome öffnen, Menü, «Zum Startbildschirm hinzufügen».

Danach die App einmal mit Internet öffnen, bis unter *Optionen* «Bereit» steht
(rund 20 MB, einmalig).

## Erinnerungen

Die Push-Nachrichten verschickt ein kleiner Cloudflare Worker im Ordner `worker/` (Gratis-Konto genügt).

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/peppigminze/push-up/tree/main/worker)

Die Adresse des Diensts steht in `js/config.js`. Seine Variable `APP_URL` muss auf die Adresse der App zeigen,
sonst blockiert der Browser die Anfragen. Auf dem iPhone gehen Erinnerungen nur in der installierten App (ab iOS 16.4).

**Android ohne Google-Push:** Meldet Chrome «push service error», nimm in den Optionen «Über ntfy empfangen».
Die App [ntfy](https://ntfy.sh) holt die Erinnerungen dann direkt beim eigenen Worker ab (`worker/src/ntfy.js`),
der öffentliche ntfy-Server ist nicht beteiligt.

## Konto, Rangliste, Freunde

- Konto und Datenbank: `pm-cloud.js` (Firebase-Projekt `silvanos-1e7a0`, App-ID `push-up`), Freunde: `pm-friends.js`. Beide wie `pm-kit.js` byte-gleich aus `peppigminze.com/shared/`, nie hier ändern.
- Regeln: `nexus/firebase/firestore.rules`, Abschnitte 2e und 2f, mit Emulator-Test in `nexus/firebase/test`.
- `js/cloud.js` gleicht ab, `js/merge.js` führt zwei Stände zusammen, `js/konto.js` ist die Oberfläche.
- Google wird erst angefragt, wenn jemand ein Konto benutzt oder die Rangliste öffnet.
- Lokal testen: Firebase-Emulatoren (Auth 9099, Firestore 8089) starten und `http://localhost:8000/?emu` öffnen. Die CSP erlaubt die Emulatoren nicht, der Testbrowser muss sie umgehen (Playwright: `bypassCSP`).

## Entwickeln

- `npm start` startet einen lokalen Server, `npm test` die Tests. Kein Build-Schritt.
- Nach jeder Änderung `VERSION` in `sw.js` erhöhen, sonst erhalten installierte Handys kein Update.
- `js/counter.js` enthält die Zähllogik, `js/plan.js` die Regeln der Challenge.
- `PROMPT.md` ist der Prompt, nach dem die App gebaut wurde.

Die Bewegungserkennung ist [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0),
die Schriften Sora, Big Shoulders und JetBrains Mono (SIL OFL). Alles liegt mit Lizenz im Repo.
