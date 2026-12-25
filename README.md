# Warensystem Home

Eine Warenwirtschaft für den eigenen Haushalt: Lebensmittel erfassen, Bestände
je Lagerort führen, Mindesthaltbarkeitsdaten im Blick behalten und sehen, was
tatsächlich verbraucht und was weggeworfen wird.

Die App läuft als kleiner Server bei dir zuhause. Alle Geräte im Heimnetz –
iPhone, iPad, Laptop – greifen auf **denselben Bestand** zu. Keine Cloud, kein
Konto, keine laufenden Kosten. Auf dem iPhone lässt sie sich über
„Zum Home-Bildschirm“ wie eine normale App installieren.

| Übersicht | Anpassen | Bestand | Artikel | Einkauf | Auswertung |
|---|---|---|---|---|---|
| ![Übersicht](docs/screenshots/uebersicht.png) | ![Übersicht anpassen](docs/screenshots/uebersicht-anpassen.png) | ![Bestand](docs/screenshots/bestand.png) | ![Artikel](docs/screenshots/artikel.png) | ![Einkauf](docs/screenshots/einkauf.png) | ![Auswertung](docs/screenshots/auswertung.png) |

## Was die App kann

**Übersicht nach eigenem Zuschnitt.** Die Startseite ist nicht fest verdrahtet:
Abschnitte lassen sich hinzufügen, sortieren, einstellen und wieder entfernen.
Zur Auswahl stehen Kennzahlen (mit frei wählbaren Kacheln), „Bald aufbrauchen“,
Lagerorte, Einkaufsliste, „Unter Mindestbestand“, letzte Buchungen, der Bestand
eines einzelnen Lagerorts und freie Notizen. Die Zusammenstellung liegt beim
Haushalt, nicht beim Gerät – sie sieht also auf iPhone und Laptop gleich aus.

**Gemalte Lebensmittel.** Jeder Artikel bekommt anhand seines Namens ein Bild –
Milch, Käse, Nudeln und zwei Dutzend mehr. Passt es nicht, lässt sich am Artikel
ein anderes wählen. Die Darstellung folgt hell oder dunkel dem Gerät; ab 1000
Pixeln Breite steht die Navigation links und die Übersicht zweispaltig.

![Am Rechner](docs/screenshots/desktop.png)

**Lagerorte.** Kühlschrank, Gefrierfach, Vorratskammer, Küche und Keller sind
vorangelegt. Weitere Orte – Gefriertruhe im Keller, Getränkeregal, Speisekammer –
lassen sich jederzeit ergänzen und mit passendem Symbol versehen.

Lagerorte und Warengruppen lassen sich in die eigene Reihenfolge bringen – in
den Einstellungen über „Sortieren“ am jeweiligen Abschnitt. Die Pfeile
erscheinen nur in diesem Modus, damit die Listen sonst ruhig bleiben. Die
gewählte Folge gilt überall, wo die Listen auftauchen: in den Auswahlfeldern,
den Filtern auf der Bestandsseite und auf der Übersicht.

<img src="docs/screenshots/einstellungen-sortieren.png" alt="Sortiermodus" width="260">

**Bestand nach Posten.** Ein Artikel kann gleichzeitig an mehreren Orten und mit
unterschiedlichen Haltbarkeitsdaten liegen. Zwei Packungen Milch mit
verschiedenem MHD sind zwei Posten – das ist der Unterschied zu einer bloßen
Zählliste.

**Haltbarkeit.** Die Übersicht zeigt, was abgelaufen ist und was in den nächsten
Tagen abläuft. Verbrauch wird automatisch nach FEFO gebucht: zuerst geht weg,
was zuerst schlecht wird, angebrochene Packungen zuerst.

**Scannen.** Ein Einstieg für alles mit Barcode, oben umschaltbar:

- **Rein:** Eine Packung nach der anderen einlagern. Unbekannte Barcodes schlägt der
  Server bei Open Food Facts nach und legt den Artikel gleich mit an.
- **Raus:** Was zuerst abläuft, ist vorgewählt. Dann „Verbraucht“ oder „Entsorgt“.
  Ohne Barcode geht es über „Aus dem Bestand“.
- **Nachsehen:** Wie viel da ist, wo es liegt und wie lange es hält.

Siehe [Barcode-Scanner auf dem iPhone](#barcode-scanner-auf-dem-iphone).

**Mehrere auf einmal.** Unter „Scannen → Rein“ für den ganzen Einkauf:

- **Fotos:** Kassenbon oder Packungen, ein Knopf für beides. Die App erkennt bei
  jedem Foto selbst, was es ist. Gelesen wird auf dem Gerät.
- **Kassenbon:** Die App liest Artikel, Mengen und Preise. Zur Probe vergleicht sie ihre Summe mit der auf dem Bon.
  Wer eine Abkürzung einmal einem Artikel zuordnet, muss es nicht wieder tun.
- **Nur Lagerware:** Wer nur Gefriergut und Vorräte verwaltet, schaltet das unter
  Erweiterungen ein. Vom Bon werden dann nur eigene Artikel, Gefriergut und rohes
  Fleisch vorgeschlagen, der Rest bleibt draußen. Die Auswahl wird gemerkt.
- **Packungen:** Mehrere je Foto sind in Ordnung, alle Barcodes werden gelesen und
  gezählt.
- **Bestellung:** Den Text der Bestellbestätigung einfügen, etwa vom Fleischversand.
  Die App liest Artikel, Menge, Gewicht und Preis heraus. Ein getippter Zettel geht
  auch.

Danach kommt eine Liste zum Prüfen. Gebucht wird erst auf Knopfdruck, und alles
lässt sich mit einem Tippen zurücknehmen. Was es noch nicht gibt, wird angelegt.
Mit [Gemini](#gemini) werden auch Lebensmittel ohne Barcode erkannt.

**Haltbarkeit schätzen.** Wo beim Einlagern kein Datum bekannt ist,
schätzt die App es aus Artikel, Lagerort und Kaufdatum. Grundlage ist eine
vorsichtige Tabelle, auf Wunsch zusätzlich Gemini; es gilt der kürzere Wert. Solche
Angaben tragen überall den Zusatz „geschätzt“ und ersetzen den Blick auf die
Packung nicht, vor allem nicht bei Fleisch und Fisch.

**Nach Kategorien filtern.** Der Bestand lässt sich auf eine oder mehrere
Kategorien eingrenzen, auch zusammen mit Lagerort und Zustand.

**MHD mit der Kamera.** Der Kamera-Knopf neben jedem Datumsfeld liest das
aufgedruckte Datum. Die Erkennung läuft auf dem Gerät, das Bild bleibt dort.
Klappt es bei blassem Druck nicht, lässt sich das Datum als `120327` eintippen.

**Rückgängig.** Nach jeder Buchung lässt sie sich mit einem Tippen zurücknehmen.

**Geöffnete Packungen.** „Packung öffnen“ trennt eine Packung vom Posten. Mit
hinterlegten Tagen nach dem Öffnen läuft sie entsprechend früher ab.

**Etiketten.** Für Eingefrorenes und Eingemachtes, mit QR-Code, Datum und Menge –
auf A4 oder für Etikettendrucker mit 62 × 29 mm.

**Mindestbestand nach Verbrauch.** Unter „Auswertung“ schlägt die App vor, wie viel
sinnvoll vorrätig ist. Grundlage sind mindestens drei Wochen Buchungen.

**Mealie und Home Assistant.** Siehe [Erweiterungen](#erweiterungen).

| Kochen | Wochenplan | Scannen | Erweiterungen | Mehrere auf einmal |
|---|---|---|---|---|
| ![Kochen](docs/screenshots/kochen.png) | ![Wochenplan](docs/screenshots/wochenplan.png) | ![Scannen](docs/screenshots/scannen.png) | ![Erweiterungen](docs/screenshots/erweiterungen.png) | ![Mehrere auf einmal](docs/screenshots/mehrere.png) |

**Einkaufsliste.** Wer einem Artikel einen Mindestbestand gibt, findet ihn
automatisch auf der Liste, sobald der Vorrat darunter fällt. Nach dem Einkauf
wandert alles Abgehakte mit einem Tippen zurück in den Bestand.

**Auswertung.** Verlauf von Verbrauch und Entsorgung, die am häufigsten
verbrauchten und weggeworfenen Artikel, Abfallanteil und erfasster Warenwert.

**Sicherung.** Der Server legt täglich eine Sicherung ab und behält die letzten
vierzehn. Zusätzlich lässt sich der gesamte Bestand jederzeit als JSON-Datei
herunterladen und wieder einspielen.

## Schnellstart

Vorausgesetzt wird **Node.js ab Version 22.5** ([nodejs.org](https://nodejs.org)).
Ein Raspberry Pi 4, ein NAS oder ein alter Laptop reicht völlig aus.

```bash
git clone https://github.com/Marlon1694/Warensystem-Home.git
cd Warensystem-Home

npm install       # Abhängigkeiten laden
npm run build     # Oberfläche bauen
npm start         # Server starten
```

Beim Start nennt der Server die Adressen, unter denen er erreichbar ist:

```
Warensystem Home läuft.
  Auf diesem Gerät:  http://localhost:4000
  Im Heimnetz:       http://192.168.1.42:4000
  Datenbank:         /home/pi/Warensystem-Home/data/warensystem.db
  Sicherungen:       /home/pi/Warensystem-Home/data/backups
```

Die Adresse unter „Im Heimnetz“ ist die, die du auf dem iPhone öffnest.

> **Tipp:** Damit sich diese Adresse nicht ändert, gib dem Rechner in deinem
> Router eine feste IP-Adresse (in der FRITZ!Box unter *Heimnetz → Netzwerk →
> Gerätedetails → „Immer die gleiche IPv4-Adresse zuweisen“*).

### Auf Proxmox als LXC-Container

Ein Skript legt einen unprivilegierten Container an und installiert alles
darin. Auf der **Shell des Proxmox-Hosts** ausführen, nicht in einem Container:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/proxmox-lxc.sh)"
```

Vorgabe sind 2 Kerne, 1 GB Arbeitsspeicher, 8 GB Platte und eine Adresse per
DHCP. Abweichungen über Umgebungsvariablen:

```bash
# Mehr Arbeitsspeicher, anderer Speicher für die Festplatte
RAM_MB=2048 ROOTFS_STORAGE=local-zfs \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/proxmox-lxc.sh)"
```

#### Feste IP-Adresse

Damit die Adresse im Heimnetz gleich bleibt – sonst ändert sich das Lesezeichen
auf dem iPhone nach jedem Neustart:

```bash
IPV4=192.168.1.50/24 GATEWAY=192.168.1.1 \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/proxmox-lxc.sh)"
```

Drei Dinge sind dabei wichtig:

- **Die Netzmaske hinter dem Schrägstrich gehört dazu** (`/24` bei einem
  üblichen Heimnetz). Ohne sie bricht das Skript mit einem Hinweis ab.
- **Gateway ist die Adresse des Routers** und muss im selben Netz liegen wie
  der Container. Bei einer FRITZ!Box üblicherweise `192.168.178.1`, dann wäre
  die Adresse des Containers z. B. `192.168.178.50/24`.
- **Die Adresse muss frei sein** und außerhalb des DHCP-Bereichs des Routers
  liegen, sonst vergibt der Router sie irgendwann ein zweites Mal. Das Skript
  prüft vorab per Ping, ob dort schon jemand antwortet.

Den DNS-Server liefert sonst der DHCP-Server mit. Bei fester Adresse übernimmt
der Container die Einstellungen des Proxmox-Hosts – das passt meistens. Wenn
nicht, lässt er sich mitgeben:

```bash
IPV4=192.168.178.50/24 GATEWAY=192.168.178.1 NAMESERVER=192.168.178.1 \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/proxmox-lxc.sh)"
```

Alternativ bleibt die Adresse auch bei DHCP gleich, wenn du sie im Router fest
an den Container bindest (FRITZ!Box: *Heimnetz → Netzwerk → Gerätedetails →
„Diesem Netzwerkgerät immer die gleiche IPv4-Adresse zuweisen“*).

| Variable | Vorgabe | Bedeutung |
|---|---|---|
| `CTID` | nächste freie | Container-ID |
| `CT_HOSTNAME` | `warensystem` | Name des Containers |
| `CORES` / `RAM_MB` / `DISK_GB` | `2` / `1024` / `8` | Ausstattung |
| `IPV4` / `GATEWAY` | `dhcp` | Feste Adresse statt DHCP, z. B. `192.168.1.50/24` und `192.168.1.1` |
| `NAMESERVER` | Host-Einstellung | DNS-Server, meist die Adresse des Routers |
| `SEARCHDOMAIN` | Host-Einstellung | Suchdomäne, z. B. `fritz.box` |
| `BRIDGE` | `vmbr0` | Netzwerkbrücke |
| `ROOTFS_STORAGE` | `local-lvm` | Speicher für die Festplatte |
| `TEMPLATE_STORAGE` | `local` | Speicher für die Container-Vorlage |
| `PORT` | `4000` | Port der Anwendung |
| `ENABLE_TLS` | `yes` | Zertifikat gleich mit erzeugen |
| `FEATURES` | `nesting=1` | Zusatzfunktionen des Containers; `FEATURES=` schaltet sie ab |
| `SKIP_CREATE` | `0` | `1` bespielt einen bereits vorhandenen Container |

Danach:

```bash
pct exec <CTID> -- journalctl -u warensystem-home -f   # Protokoll ansehen
pct exec <CTID> -- bash /root/install.sh               # auf neuen Stand bringen
pct enter <CTID>                                       # Konsole im Container
```

#### Wenn der Container nicht startet

Bleibt es beim Anlegen bei `Failed to spawn container`, ist der Container da,
nur der Start scheitert. Die Meldung von LXC nennt die Ursache selten direkt –
das Skript zeigt deshalb automatisch die ausführliche Fassung. Der Reihe nach:

```bash
pct start <CTID> --debug        # die eigentliche Meldung
```

**Falsche Architektur.** Steht in der Meldung `Exec format error` beim Aufruf
von `/sbin/init`, passt die Vorlage nicht zur CPU des Hosts – eine
arm64-Vorlage lässt sich auf einem x86-Host anlegen, aber nicht starten. Das
Skript grenzt die Vorlagenauswahl auf die Architektur des Hosts ein und nennt
sie beim Anlegen. Ein so entstandener Container ist nicht zu retten:

```bash
pct destroy <CTID>       # danach neu anlegen
```

**Zusatzfunktionen.** Debian 13 braucht `nesting` – Proxmox weist beim Anlegen
selbst darauf hin („Systemd 257 detected. You may need to enable nesting“).
Das Skript setzt es deshalb. Auf sehr alten Kerneln kann das Gegenteil nötig
sein:

```bash
pct set <CTID> --features ''
pct start <CTID>
```

**AppArmor.** Fehlt es im Kernel, scheitert der Start ohne klare Meldung. In
`/etc/pve/lxc/<CTID>.conf` ergänzen:

```
lxc.apparmor.profile: unconfined
```

**Danach weitermachen, ohne neu anzulegen.** Läuft der Container, holt dieser
Aufruf die Installation nach:

```bash
CTID=<CTID> SKIP_CREATE=1 \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/proxmox-lxc.sh)"
```

#### Wenn Namen nicht aufgelöst werden

Bricht der Lauf mit „Die Adresse steht, aber Namen werden nicht aufgelöst“ ab,
hat der Container die DNS-Einstellungen des Proxmox-Hosts übernommen. Nutzt der
Host einen Resolver, den der Container nicht erreicht – etwa Tailscale unter
`100.100.100.100` oder einen Resolver in einem anderen Netz – bleibt die
Auflösung aus. Das Skript zeigt in dem Fall die `resolv.conf` des Containers.

Ohne neu anzulegen zu beheben:

```bash
pct set <CTID> --nameserver 192.168.1.1     # meist die Adresse des Routers
pct reboot <CTID>

CTID=<CTID> SKIP_CREATE=1 \
  bash -c "$(curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/proxmox-lxc.sh)"
```

Beim Anlegen lässt sich das gleich mitgeben: `NAMESERVER=192.168.1.1`.

#### Adresse eines bestehenden Containers ändern

Läuft der Container schon mit DHCP, muss er dafür nicht neu angelegt werden:

```bash
pct set <CTID> --net0 name=eth0,bridge=vmbr0,ip=192.168.1.50/24,gw=192.168.1.1
pct set <CTID> --nameserver 192.168.1.1      # nur falls nötig
pct reboot <CTID>
```

Die Daten bleiben dabei unberührt – nur das Lesezeichen auf dem iPhone und,
falls du HTTPS nutzt, das Zertifikat müssen nachgezogen werden. Das Zertifikat
gilt für die Adressen, die beim Erzeugen vorlagen; nach einem Adresswechsel:

```bash
pct exec <CTID> -- runuser -u warensystem -- \
  node /opt/warensystem-home/scripts/generate-cert.mjs 192.168.1.50
pct exec <CTID> -- bash -c 'cp /opt/warensystem-home/certs/* /var/lib/warensystem-home/certs/ \
  && rm -rf /opt/warensystem-home/certs && systemctl restart warensystem-home'
```

Der Container braucht keine besonderen Rechte: er läuft unprivilegiert, ohne
Gerätedurchreichung und ohne Zugriff auf den Host. Datenbank und Sicherungen
liegen darin unter `/var/lib/warensystem-home` – dieser Pfad gehört in die
Sicherung des Containers.

### Auf einem beliebigen Debian- oder Ubuntu-System

Dasselbe Installationsskript läuft auch direkt auf einem Raspberry Pi, in
einer VM oder auf einem alten Laptop:

```bash
curl -fsSL https://raw.githubusercontent.com/Marlon1694/Warensystem-Home/HEAD/deploy/install.sh | sudo bash
```

Es installiert Node.js, legt einen eigenen Systembenutzer an, baut die
Oberfläche, erzeugt ein Zertifikat und richtet den systemd-Dienst ein. Ein
erneuter Aufruf bringt eine bestehende Installation auf den neuesten Stand,
ohne die Daten anzufassen.

### Mit Docker

```bash
docker compose up -d
```

Datenbank und Sicherungen landen im Ordner `data/`, Zertifikate in `certs/`.

## Auf dem iPhone installieren

1. In **Safari** die Heimnetz-Adresse öffnen, z. B. `http://192.168.1.42:4000`.
2. Auf das Teilen-Symbol tippen.
3. **„Zum Home-Bildschirm“** wählen.

Die App startet danach ohne Browserleiste, merkt sich den zuletzt geladenen
Bestand und ist auch dann noch lesbar, wenn der Server einmal nicht erreichbar
ist. Auf Android funktioniert derselbe Weg über Chrome („App installieren“).

## Barcode-Scanner auf dem iPhone

Safari gibt die Kamera nur in einer **gesicherten Verbindung** frei. Über
`http://` bleibt der Scanner gesperrt – alles andere funktioniert. Für den
Scanner bringt der Server ein eigenes Zertifikat mit:

```bash
npm run cert      # Zertifikat für alle Adressen dieses Rechners erzeugen
npm start         # Server startet nun automatisch mit HTTPS
```

Danach auf dem iPhone:

1. `https://192.168.1.42:4000` öffnen und die Sicherheitswarnung mit
   **„Erweitert“ → „Website besuchen“** bestätigen.
2. Das Zertifikat installieren, wenn iOS danach fragt (Profil laden, dann unter
   *Einstellungen → Allgemein → VPN und Geräteverwaltung* installieren).
3. Unter *Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen*
   dem Zertifikat **vollständiges Vertrauen** geben.

Erst nach Schritt 3 gibt Safari die Kamera frei. Der Schritt ist einmalig je
Gerät. Wer darauf verzichten möchte, tippt die Barcode-Nummer im Scanner-Bereich
einfach von Hand ein.

Hat der Rechner mehrere oder wechselnde Adressen, lassen sie sich mitgeben:

```bash
node scripts/generate-cert.mjs 192.168.1.42 vorrat.fritz.box
```

## Erweiterungen

Alles hier ist freiwillig und lässt sich unter **Einstellungen → Erweiterungen**
einzeln an- und abschalten. Mealie, Home Assistant und Gemini sind von Haus aus aus.

### Mealie

Geprüft mit Mealie 3.29.

1. In Mealie unter **Profil → API-Tokens verwalten** ein Token anlegen.
2. In der App unter **Einstellungen → Mealie** Adresse und Token eintragen.

Danach gibt es unter **Kochen**:

- **Was kann ich kochen?** Alle Rezepte, sortiert danach, was da ist. Rezepte, die
  bald Ablaufendes verbrauchen, stehen weiter oben.
- **Wochenplan.** Die Zutaten der nächsten sieben Tage gegen den Bestand. Nur was
  fehlt, geht auf die Einkaufsliste.
- **Gekocht.** Schlägt die verbrauchten Mengen vor und bucht nach Bestätigung aus.

Welcher Artikel zu welcher Zutat gehört, errät die App am Namen. Ist sie unsicher,
fragt sie einmal und merkt sich die Antwort. Bei Dosen und Packungen fragt sie
nach dem Inhalt, um Gramm umrechnen zu können.

**Einkaufslisten abgleichen** hält die eigene Liste und eine Liste in Mealie gleich
(Vorgabe: „Wocheneinkauf“). Haken gelten in beide Richtungen, alle zwei Minuten
und sofort nach Änderungen. Was andere in Mealie eingetragen haben, erscheint hier
unter „Aus Mealie“ und wird nie gelöscht.

Das Token bleibt auf dem Server. Es steht weder in Sicherungsdateien noch in
Antworten der App; nach dem Einspielen einer Sicherung auf einem anderen Gerät ist
es neu einzutragen.

### Home Assistant

Geprüft mit Home Assistant 2026.12. Unter **Einstellungen → Home Assistant** wählen,
was gewünscht ist, und die Paketdatei erzeugen. Sie gehört nach
`/config/packages/warensystem.yaml`; in der `configuration.yaml` muss stehen:

```yaml
homeassistant:
  packages: !include_dir_named packages
```

Danach Home Assistant neu starten. Enthalten sind Sensoren für Abgelaufenes, bald
Fälliges, Nachzukaufendes und die Einkaufsliste, auf Wunsch außerdem:

- morgens eine Meldung, was bald abläuft, mit passendem Rezept;
- eine Warnung mit Inhaltsliste, wenn das Gefrierfach zu warm wird (braucht einen
  Temperatursensor);
- Sprache: „Milch ist leer“ bucht eine Packung aus, „Milch ist alle“ den ganzen
  Rest, „Haben wir noch Milch?“ nennt Menge, Ort und Haltbarkeit.

Home Assistant fragt die App ab, nicht umgekehrt – die App braucht keinen Zugang
zum Smart Home. Nach geänderten Optionen die Datei neu erzeugen und ersetzen.

### Gemini

Erkennt auf Fotos Lebensmittel ohne Barcode, schreibt Abkürzungen auf Kassenbons
aus, schätzt Haltbarkeiten und liest Bestellungen, mit denen die
App allein nicht zurechtkommt. Nötig ist ein API-Schlüssel aus Google AI Studio,
einzutragen unter **Einstellungen → Gemini**. Je nach Tarif kostet die Nutzung etwas.

Fotos oder Text gehen dabei an Google, aber nur, solange unter „Mehrere auf
einmal“ der Schalter „Mit Gemini lesen“ an ist. Zeilen, die nach Anschrift oder Zahlung aussehen, lässt die App weg;
verlassen sollte man sich darauf nicht. Der Schlüssel bleibt auf dem Server und
steht nicht in Sicherungsdateien.

## Dauerbetrieb

**Mit dem Installationsskript** richtet sich der systemd-Dienst von selbst
ein – im LXC-Container wie auf jedem anderen Debian- oder Ubuntu-System.

**Von Hand:** `deploy/warensystem-home.service` ist eine Vorlage mit vier
Platzhaltern:

```bash
sudo sed -e 's|__APP_USER__|warensystem|g' \
         -e 's|__APP_DIR__|/opt/warensystem-home|g' \
         -e 's|__DATA_DIR__|/var/lib/warensystem-home|g' \
         -e "s|__NODE_BIN__|$(command -v node)|g" \
         deploy/warensystem-home.service > /etc/systemd/system/warensystem-home.service
sudo systemctl daemon-reload
sudo systemctl enable --now warensystem-home
```

**Mit Docker:** `restart: unless-stopped` ist in `docker-compose.yml` bereits
gesetzt – der Container startet nach einem Neustart von selbst wieder.

## Datensicherung

Die gesamte Datenbank ist eine einzige Datei: `data/warensystem.db`. Sie lässt
sich bei gestopptem Server einfach kopieren.

Zusätzlich gibt es:

- **Automatisch:** täglich eine JSON-Sicherung unter `data/backups`, die letzten
  vierzehn bleiben erhalten.
- **Von Hand:** *Einstellungen → Sicherung → „Alles als Datei sichern“* lädt den
  vollständigen Bestand als JSON-Datei herunter. Über „Sicherung einspielen“
  geht es denselben Weg zurück.

## Konfiguration

Alle Werte sind optional. Für Abweichungen `.env.example` nach `.env` kopieren:

| Variable | Vorgabe | Bedeutung |
|---|---|---|
| `PORT` | `4000` | Port des Servers |
| `HOST` | `0.0.0.0` | `0.0.0.0` = im ganzen Heimnetz erreichbar |
| `DATABASE_FILE` | `data/warensystem.db` | Ablage der Datenbank |
| `BACKUP_DIR` | `data/backups` | Ablage der täglichen Sicherungen |
| `TLS_MODE` | `auto` | `auto` = HTTPS sobald ein Zertifikat vorliegt, `on` = erzwingen, `off` = immer HTTP |
| `TLS_KEY_FILE` | `certs/server.key` | Privater Schlüssel |
| `TLS_CERT_FILE` | `certs/server.crt` | Zertifikat |
| `EXPIRY_WARN_DAYS` | `5` | Vorwarnzeit für Haltbarkeitsdaten (auch in der App änderbar) |
| `OFF_ENABLED` | `true` | Barcode-Nachschlag bei Open Food Facts |

## Datenschutz

Bestandsdaten verlassen das Heimnetz nicht. Sie liegen in einer SQLite-Datei auf
deinem Rechner, es gibt keine Konten und keine Telemetrie.

Die einzige Verbindung nach außen entsteht beim Scannen eines **unbekannten**
Barcodes: der Server fragt dann bei [Open Food Facts](https://openfoodfacts.org)
nach Name und Marke. Übertragen wird dabei nur die Nummer des Strichcodes. Mit
`OFF_ENABLED=false` lässt sich auch das abschalten – Artikel werden dann von Hand
angelegt.

Mealie und Home Assistant sprechen nur im eigenen Netz mit der App und erst, wenn
sie eingerichtet sind. Die Erkennung des MHD läuft auf dem Gerät; ihre Dateien
liefert der eigene Server. Gemini ist die Ausnahme: Was man dort auswählt, geht an
Google.

## Entwicklung

```bash
npm run dev         # API auf Port 4000, Oberfläche mit Hot Reload auf 5173
npm test            # API-Integrationstests und Bildzuordnung
npm run typecheck   # TypeScript-Prüfung der Oberfläche
npm run build       # Produktionsbuild der Oberfläche
npm run build:demo  # Demo-Fassung als einzelne HTML-Datei zum Herzeigen
```

`npm run build:demo` erzeugt eine Fassung, die ohne Server auskommt: ein
Speicher im Browser beantwortet die Aufrufe an `/api` (siehe
`web/src/demo/`). Praktisch, um die App jemandem zu zeigen, ohne dass etwas
installiert werden muss. Die Daten darin sind Beispieldaten und verschwinden
beim Neuladen.

### Aufbau

```
server/          Node-Server: REST-API und Auslieferung der Oberfläche
  src/db/        SQLite-Schema, Migrationen, Startdaten
  src/lib/       Fachlogik (Buchungen, FEFO, Einkaufsliste), Validierung
  src/routes/    Endpunkte je Bereich
  src/integrations/  Mealie, Home Assistant und Gemini
  test/          Integrationstests gegen die laufende API
web/             Oberfläche: React, TypeScript, Vite, PWA
  src/api/       Zugriff auf die REST-API
  src/pages/     Die fünf Bereiche plus Artikel- und Einstellungsseiten
  src/styles/    Designtokens für hell und dunkel
  src/assets/    Illustrationen und Schrift (Source Serif 4, OFL)
  src/demo/      Browser-Demo ohne Server (nur zum Herzeigen)
scripts/         Zertifikat und Symbole erzeugen, Entwicklungsstart, Demo-Build
deploy/          Installationsskripte für Proxmox und Debian, systemd-Vorlage
```

### Technische Entscheidungen

**SQLite über `node:sqlite`.** Die Datenbank steckt in Node selbst – es gibt
keine nativen Erweiterungen, die für Raspberry Pi oder NAS erst übersetzt werden
müssten. Ein `npm install` genügt auf jeder Plattform.

**Bestandsposten statt Zählerstand.** Eine Menge je Artikel würde nicht ausreichen,
sobald zwei Packungen mit unterschiedlichem MHD im Kühlschrank stehen. Jeder
Posten kennt Ort, Menge, Haltbarkeit und ob er angebrochen ist.

**Lückenloses Bewegungsjournal.** Jeder Ein- und Ausgang wird protokolliert. Die
Auswertung liest ausschließlich dieses Journal – dadurch bleibt sie auch dann
richtig, wenn Artikel später archiviert werden.

**Die Übersicht ist Konfiguration, kein Code.** Welche Abschnitte in welcher
Reihenfolge erscheinen, steht als JSON in den Einstellungen des Haushalts. Der
Server prüft die Zusammenstellung beim Speichern und wirft Unbekanntes weg –
der Wert kommt aus einem Browser und wird anschließend von jedem Gerät im
Haushalt gelesen. Kann die Oberfläche eine gespeicherte Zusammenstellung nicht
deuten, fällt sie auf die Vorgabe zurück, statt leer zu bleiben.

**Vorbereitet für späteren Abgleich.** Jede Änderung an Stammdaten, Beständen und
Bewegungen landet über Datenbank-Trigger in der Tabelle `change_log` mit
fortlaufender Revisionsnummer. Ein späterer Sync für unterwegs kann damit gezielt
nur das Neue abfragen, statt alles zu vergleichen. Die aktuelle Revision liefert
`GET /api/settings/meta`.

### API

Alle Endpunkte liegen unter `/api` und sprechen JSON.

| Bereich | Endpunkte |
|---|---|
| Lagerorte | `GET/POST /locations`, `PATCH/DELETE /locations/:id`, `PUT /locations/order` |
| Warengruppen | `GET/POST /categories`, `PATCH/DELETE /categories/:id`, `PUT /categories/order` |
| Artikel | `GET/POST /products`, `GET/PATCH/DELETE /products/:id`, `GET /products/by-barcode/:code` |
| Bestand | `POST /stock/purchase`, `POST /stock/consume`, `POST /stock/move`, `PATCH/DELETE /stock/batches/:id`, `POST /stock/batches/:id/open`, `GET /stock/batches`, `GET /stock/expiring` |
| Einkaufsliste | `GET/POST /shopping`, `PATCH/DELETE /shopping/:id`, `POST /shopping/:id/purchase`, `POST /shopping/clear-done` |
| Auswertung | `GET /stats/overview`, `/stats/activity`, `/stats/top`, `/stats/waste`, `/stats/recent`, `/stats/min-stock` |
| Rückgängig | `POST /undo/:token` – das Token steht in der Antwort jeder Buchung |
| Mealie | `GET/PUT/DELETE /mealie/config`, `GET /mealie/recipes`, `GET /mealie/recipes/:slug`, `POST /mealie/recipes/:slug/cooked`, `GET /mealie/plan`, `POST /mealie/plan/shopping`, `PUT /mealie/links`, `GET /mealie/shopping` |
| Mehrere auf einmal | `POST /intake/receipt`, `POST /intake/text`, `POST /intake/codes`, `POST /intake/store`, `GET/PUT/DELETE /intake/ai`, `POST /intake/ai/days`, `POST /intake/ai/photos`, `POST /intake/ai/text` |
| Home Assistant | `GET /ha/state`, `GET /ha/package`, `POST /ha/leer`, `POST /ha/frage` |
| Barcode | `GET /barcode/:code` |
| Einstellungen | `GET/PUT /settings`, `GET /settings/meta` (inkl. `dashboard_layout`) |
| Sicherung | `GET /backup/export`, `POST /backup/import`, `POST /backup/reset-stock` |

Der Server ist bewusst ohne Anmeldung gebaut – er gehört ins eigene Heimnetz und
sollte nicht ungeschützt ins Internet gestellt werden. Für den Zugriff von
unterwegs eignet sich ein VPN in den eigenen Router (in der FRITZ!Box bereits
eingebaut) oder ein Dienst wie Tailscale.
