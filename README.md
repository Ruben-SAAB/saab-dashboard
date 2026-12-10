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
- **Gezondheid** (v16): tank en actieradius, koelvloeistof-dip (thermostaat), pingel-indicator (ontsteking onder druk), koppelbegrenzer (gaspedaal vs gewenste gasklep), brandstofcorrecties, katalysator-index, geschat vermogen, luchtdruk/accu. Rustig uitgelezen (elke waarde ca. eens per 5–10 s), pauzeert tijdens sprints.
- **Historiecheck** (v16): km en opwarmcycli sinds codes gewist, storingslampje, zelftests; optioneel naar het onderhoudslog
- **Sprints**: vrij (automatisch) of klaargezet: startsnelheid 3 s stabiel → aftellen met piepjes → GO, valse start, tussentijden per 20 km/u met live verschil t.o.v. record, bergaf-markering via GPS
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
4. **Implementeren → Nieuwe implementatie** → type *Web-app*, *Uitvoeren als: ik*, *Toegang: iedereen* → Implementeren en toestemming geven. Kopieer het adres dat eindigt op `/exec`.
5. In het dashboard: **Instellingen** → adres en geheime code invullen → **Opslaan** → **Test koppeling**.

Adres en code worden alleen op de telefoon bewaard, niet in deze repository.
