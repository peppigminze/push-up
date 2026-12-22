# Prompt: Liegestütz-Jahr

Mit diesem Prompt wurde die App gebaut. Du kannst ihn einer KI geben, um sie
weiterzuentwickeln oder neu zu bauen.

---

Du bist erfahrene Entwicklerin für mobile Web-Apps und Bewegungserkennung.
Baue eine installierbare PWA auf Deutsch (Schweizer Schreibweise, kein ß), die
mich durch ein Jahr Liegestütze begleitet und die Wiederholungen mit der
Handykamera zählt.

## Regeln der Challenge

- Start am 1. Januar 2027. Das Tagesziel ist die Nummer des Tages im Jahr:
  1. Januar = 1, 2. Januar = 2, 31. Dezember = 365.
- Das Tagesziel darf auf mehrere Runden verteilt werden. Jede Wiederholung wird
  sofort gespeichert, auch wenn die App mittendrin geschlossen wird.
- Ein verpasster Tag ist eine Lücke. Es gibt keine Strafe und keinen Neustart.
  Lücken lassen sich jederzeit nachholen, mit dem Ziel des verpassten Tages.
- Von Hand eintragen ist erlaubt, wird aber getrennt gespeichert und überall
  angezeigt. Wer den Tag später mit der Kamera belegt, wird die Markierung los.
- Künftige Tage lassen sich nicht im Voraus erledigen.
- Vor dem Start zeigt die App einen Countdown. Eine Übungsrunde ohne Wertung ist
  immer möglich.

## Ansichten

1. **Heute**: laufende Woche, Tagesziel, Fortschritt, Startknopf, älteste Lücke mit Knopf zum
   Nachholen, ganzes Jahr als kleine Punktübersicht.
2. **Jahr**: alle Tage als Punkte, nach Monaten. Zustände müssen auch ohne Farbe
   unterscheidbar sein: erreicht, nachgeholt, von Hand, angefangen, Lücke, heute, künftig.
   Tippen öffnet den Tag mit Start- oder Nachholknopf und Korrektur von Hand.
3. **Optionen**: Ton, Empfindlichkeit, Erinnerungen mit eigenen Uhrzeiten, Sicherung
   exportieren und importieren, Offline-Status.
4. **Kamera**: Livebild, grosse Zahl, Tiefenanzeige, klare Hinweise zur Position.

## Zählung

- MediaPipe Pose Landmarker (lite), lokal auf dem Gerät, GPU mit Rückfall auf CPU.
- Muss von vorne und von der Seite funktionieren.
- Tiefe aus zwei Signalen: Ellbogenwinkel in 3D und Höhe der Schultern über den
  Händen, relativ zur gestreckten Position.
- Eine Wiederholung ist oben, unten, wieder oben. Getrennte Schwellen für oben
  und unten verhindern Doppelzählungen.
- Nicht zählen: Stehen, Armbewegungen mit bewegten Händen, halbe Wiederholungen,
  Wackeln, kurzzeitig verlorene Person.
- Die Zähllogik ist ein reines Modul ohne Kamera und DOM und hat Tests.
- Beim Üben schaut man auf den Boden: jede Wiederholung wird angesagt.

## Technik und Datenschutz

- Statische Dateien ohne Build-Schritt, lauffähig auf GitHub Pages in einem
  Unterordner. Alle Pfade relativ.
- iPhone (Safari) und Android (Chrome), Hoch- und Querformat, sichere Ränder.
- Nach dem ersten vollständigen Laden komplett offline, inklusive Kamera-Modell.
  Der Ladefortschritt ist sichtbar.
- Erinnerungen per Web Push, Standard 09:00, 17:00, 21:00 und 23:00, frei
  einstellbar. Ist das Tagesziel erreicht, kommt keine mehr. Dafür gibt es einen
  kleinen Cloudflare Worker (`worker/`), der nur Abo, Uhrzeiten, Zeitzone und den
  heutigen Stand kennt. Alles andere läuft ohne Server. Für Android-Handys,
  bei denen Chrome Google-Push nicht erreicht, bietet der Worker einen privaten
  Kanal für die ntfy-App an.
- Keine Konten oder Analyse. Keine externen Dateien. Eine Content
  Security Policy mit `connect-src` nur auf die eigene Seite und den Dienst blockiert auch die Nutzungsstatistik,
  die MediaPipe sonst an Google schickt.
- Kamerabilder werden nie gespeichert oder übertragen.
- Verständliche Meldungen bei verweigerter oder fehlender Kamera.

## Gestaltung

Moderne Fitness-App: dunkler Graphit, eine kräftige Farbe (Orange), flache runde
Formen, sehr grosse Zahlen. Signatur ist die Tageskarte, die sich beim Trainieren
von unten mit Orange füllt; die Zahl wechselt an der Füllkante die Farbe. Punkte:
Orange = mit Kamera erreicht, blauer Ring = nachgeholt, Weiss = von Hand, roter
Ring = Lücke. Schwebende Navigation. Schrift: Onest. Tippflächen mindestens 44 px, sichtbarer Tastaturfokus,
reduzierte Bewegung respektieren.

## Fertig, wenn

- Tests für Datum, Lücken und Zähllogik grün sind,
- die App im Browser ohne Netz startet und die Kamera-Erkennung offline läuft,
- alle Ansichten bei 360 und 390 px Breite ohne Überlauf dargestellt werden.
