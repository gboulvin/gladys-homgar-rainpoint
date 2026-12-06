# HomGar / RainPoint

RainPoint- und HomGar-Bewässerungsuhren: Ventile, Boden- und Regensensoren, Batterie.

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **HomGar / RainPoint** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist.

## Konfiguration

Öffne den Tab **Konfiguration** und trage das Konto der App HomGar oder RainPoint Smart+ ein (Anwendung, E-Mail, Passwort, Landesvorwahl ohne Pluszeichen) sowie die Standard-Bewässerungsdauer und das Aktualisierungsintervall. **Verbindung testen** prüft das Konto. Der Hersteller hat keine lokale API: alles läuft über seine Cloud, und die Anmeldung hier meldet die Mobil-App ab (eine Sitzung pro Konto).

## Geräte

Die Ventile (ein Gerät pro Ventilausgang: Schalter, Menge der letzten Bewässerung, Batterie) und die Sensoren (Boden- oder Luftfeuchtigkeit, Temperatur, Regen in mm, Batterie) erscheinen automatisch im Tab Entdeckung. Das Einschalten eines Ventils öffnet es für die konfigurierte Dauer.

## Szenen und Dashboards

**Auslöser**: Bewässerung gestartet, Bewässerung beendet, Batterie schwach (nach Gerät filterbar). **Aktionen**: Bewässerung starten (Dauer in Minuten), Bewässerung stoppen, Geräte aktualisieren. **Widget** _Bewässerung_: Ventilstatus, Anzahl schwacher Batterien und Aktualisierungsknopf.

## Einschränkungen

- Nur Cloud: ohne Internet keine Steuerung.
- Geräte mit dem neueren binären Statusformat (reine Bluetooth-Modelle und einige neue) werden noch nicht dekodiert und nicht aufgelistet.
- Der Dekoder folgt der Home-Assistant-Integration; er wurde nicht an allen Modellen geprüft.
