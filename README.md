# Liegestütz-Jahr

Handy-App für 2027: am 1. Januar ein Liegestütz, danach jeden Tag einer mehr.
Die Kamera zählt mit, verpasste Tage lassen sich nachholen, von Hand Eingetragenes ist markiert, alles läuft offline.

**App:** https://peppigminze.github.io/push-up/

## Einmalig einschalten

Im Repo unter *Settings > Pages*: Source «Deploy from a branch», Branch `main`,
Ordner `/ (root)`, dann *Save*.

## Installieren

- **iPhone:** Link in Safari öffnen, «Teilen», «Zum Home-Bildschirm».
- **Android:** Link in Chrome öffnen, Menü, «Zum Startbildschirm hinzufügen».

Danach die App einmal mit Internet öffnen, bis unter *Einstellungen* «Bereit» steht
(rund 20 MB, einmalig).

## Entwickeln

- `npm start` startet einen lokalen Server, `npm test` die Tests. Kein Build-Schritt.
- Nach jeder Änderung `VERSION` in `sw.js` erhöhen, sonst erhalten installierte Handys kein Update.
- `js/counter.js` enthält die Zähllogik, `js/plan.js` die Regeln der Challenge.
- `PROMPT.md` ist der Prompt, nach dem die App gebaut wurde.

Die Bewegungserkennung ist [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0),
die Schrift Archivo (SIL OFL). Beide liegen mit Lizenz im Repo.
