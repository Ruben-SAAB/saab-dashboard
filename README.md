# Saab Live

Live OBD-II-dashboard voor een Saab 9-3 (2008, B207) via een Bluetooth Low Energy OBD-adapter (bijvoorbeeld OBDLink CX), voor Chrome op Android.

**Openen:** https://ruben-saab.github.io/saab-dashboard/ (in Chrome → menu ⋮ → *Toevoegen aan startscherm*).

## Wat het doet
- Turbodruk (MAP − luchtdruk) als grote meter, met piekwaarde (tik op de meter om te wissen) en toerental
- Koelvloeistof, inlaatlucht, accuspanning, snelheid, gaspedaal, motorbelasting
- Olietemperatuur als **schatting** (de B207 heeft geen oliesensor): koud / opwarmend / op temperatuur, op basis van koelvloeistof, belasting en toerental
- Waarschuwingen bij hoge temperaturen of een lage laadspanning (grenzen instelbaar)
- Storingscodes uitlezen (opgeslagen + in afwachting); optioneel naar het tabblad *Onderhoud* van de Google Sheet
- Ritlog: na elke rit (≥ 2 min) een samenvatting naar het tabblad *Saab Live* van de sheet (duur, afstand, max turbodruk/snelheid/toerental/temperaturen, laagste accuspanning, storingscodes). Zonder internet wacht de rit in een wachtrij.
- **Gezondheid** (v16): tank en actieradius, koelvloeistof-dip (thermostaat), pingel-indicator (alleen ontstekingsterugval bij stabiele druk en gaspedaal), koppelbegrenzer (relatief t.o.v. de geleerde maximale gasklep), brandstofcorrecties en valse lucht, katalysator (alleen in stabiele meetvensters), geschat vermogen, luchtdruk/accu. Rustig uitgelezen (elke waarde ca. eens per 5–10 s), pauzeert tijdens sprints.
- **Historiecheck** (v16): km en opwarmcycli sinds codes gewist, storingslampje, zelftests; optioneel naar het onderhoudslog
- **Sprints**: 0–100, 20–100, 80–120, 100–140 en 100–200; een vrije sprint telt alleen bij echt vol gas (v19: turbodruk ≥ 0,7 bar bij 0–100/20–100, anders ≥ 0,9 bar, en gaspedaal vrijwel steeds vol); pk-blok met nu / piek / record; vrij (automatisch) of klaargezet: startsnelheid 3 s stabiel → aftellen met piepjes → GO, valse start, tussentijden per 20 km/u met live verschil t.o.v. record, bergaf-markering via GPS
- **Tank** (v19): berekend uit verbruikte liters; de vlotter corrigeert alleen langzaam, bij rustig rijden en onder 85 %. Na tanken vraagt de app *Volgetankt?* (ja = 55 L); zodra de tankbeurt in de sheet staat, rekent hij met de getankte liters (script v5). Nooit meer dan 58 L.
- **Verbruik** (v18): groot het ritgemiddelde, klein het actuele verbruik (afgevlakt)
- **Diagnose** (v18): een Diagnoserit in zes stappen (zelftest, thermostaat-opening bij koude start, laadspanning, constant rijden voor katalysator en valse lucht, vermogenstest) met grote rij-aanwijzingen en spraak. Tijdens gewoon rijden stelt de app soms een test voor met een grote groene/rode duim; Saab Live heeft voorrang tot je op de groene duim tikt, een sprint gaat altijd voor.
- **Spraak** (v18): via de telefoonspeaker of Bluetooth-audio (Android Auto is niet nodig); instelbaar spraak / piepjes / uit, met knop *Test spraak*
- **v20:** tabbalk met drie grote knoppen (Live, Sprints, Diagnose) en twee iconen (♥ Health met de storingscodes, ⚙); Live-tegel **Kosten rit** (liters × kalibratiefactor × literprijs van de laatste tankbeurt, script v6); **schakellamp** altijd actief (oranje rand vanaf 5800 tpm, rood knipperend vanaf 6100 tpm, met piep/spraak); **nachtmodus** na zonsondergang; **wachtrij-icoon** ⇡ bovenin zolang er ritten op versturen wachten; **één-blik-modus** (vanzelf boven 180 km/u, terug onder 160, of met ◎): alleen snelheid, turbodruk, waarschuwingen en Autobahn-status; **Autobahn-modus**: in Duitsland via GPS groen *geen limiet* / oranje *soms limiet* (nat wegdek, matrixborden) / rood *nu limiet* (tijdvenster), met A-nummer, tot welke afrit, km nog en een melding vlak vóór het einde. Geometrie in `autobahn.json` (OpenStreetMap © OSM-bijdragers, ODbL; stukken ≥ 2 km, vereenvoudigd tot ±50 m), offline via de service worker.
- **v21.1:** parkeerplek alleen uit echte GPS: de laatste fix van de rit met ±40 m of beter, daarna 30 s een verse meting (geen opgeslagen grove netwerkpositie meer); onnauwkeurig wordt gemeld. Turbometer past zich meteen opnieuw aan als de parkeerbalk, Autobahn-balk of een melding verschijnt of verdwijnt (ook als de pagina korter wordt). Apps Script versie 8: laatste tankbeurt wordt goed gevonden (literprijs voor Kosten rit en getankte liters voor de tankcorrectie), dubbele parkeerplek wordt overgeslagen. Verbinden: tot 3 pogingen als Android de eerste verbinding laat mislukken ("GATT Server is disconnected"); de app onthoudt de adapter en toont bij Verbind alleen die in het lijstje (⚙ → Adapter → Andere adapter kiezen om weer alles te zien).
- **v21:** tabknoppen met lichtgroene omlijning (actieve tab fel en gevuld); nieuwe tab **G**: turbometer met snelheid en toerental + **G-bal** (bewegingssensor van de telefoon; kalibreert zichzelf per rit: omlaag bij stilstand, vooruit bij optrekken/remmen tegen de OBD-snelheid; filter ±2 Hz; pieken tellen pas na 0,3 s; schaal tot 1 g). G-pieken per rit naar de sheet. **Vermogensbank** in Diagnose: vol gas in de 3e van ±2000 tot 6000 tpm → pk- en Nm-curve (snelheid uit het toerental, helling via de telefoon of GPS, gewicht en luchtweerstand instelbaar). **Parkeerplek**: bij verbreken bewaart de app de GPS-positie (Live toont "Geparkeerd … · kaart openen"; de sheet krijgt het adres). Apps Script versie 7.
- **v20.1:** Belasting terug op zijn oude plek; Kosten rit rechtsonder naast een smallere Olie-tegel; nachtmodus alleen via de knop in ⚙ (standaard uit).
- Demo-modus om het scherm zonder auto te bekijken
- Scherm blijft aan zolang er verbinding is

Het dashboard **leest alleen uit**: het wist geen codes en schrijft niets naar de motorcomputer.

## Gebruik
1. Adapter in de OBD-poort, contact aan (of motor draaien).
2. Open de pagina in Chrome, tik op **Verbind** en kies de adapter.

## Koppeling met de Google Sheet (optioneel)
1. Open de sheet *Saab_Verbruik* → **Extensies → Apps Script**.
2. Vervang de inhoud door `apps-script/Code.gs` en sla op.
3. **Projectinstellingen** (tandwiel) → **Scripteigenschappen** → eigenschap `TOKEN` met een zelfbedachte geheime code.
4. **Implementeren → Nieuwe implementatie** (bij een update: *Implementaties beheren* → potlood → *Nieuwe versie*) → type *Web-app*, *Uitvoeren als: ik*, *Toegang: iedereen* → Implementeren en toestemming geven. Kopieer het adres dat eindigt op `/exec`.
5. In het dashboard: **Instellingen** → adres en geheime code invullen → **Opslaan** → **Test koppeling** (toont de scriptversie; v20 verwacht versie 6).

Adres en code worden alleen op de telefoon bewaard, niet in deze repository.
