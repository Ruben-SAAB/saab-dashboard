/**
 * Saab Live → Google Sheet (Saab_Verbruik) — versie 8 (bij Saab Live v21.1)
 *
 * Plak dit script in de sheet via Extensies → Apps Script (vervang alles).
 * Projectinstellingen → Scripteigenschappen: TOKEN = <je eigen geheime code> (blijft staan bij een update).
 * Eerste keer na deze update: kies bovenaan de functie "machtigen" en klik op Uitvoeren (geeft toegang tot je agenda).
 * Daarna: Implementeren → Implementaties beheren → potlood → Versie: Nieuwe versie → Implementeren (URL blijft gelijk).
 *
 * Wat het doet:
 *  - dtc     → storingscodes naar tabblad "Onderhoud"
 *  - rit     → ritsamenvatting naar tabblad "Saab Live" (+ buitentemperatuur en verbruik)
 *  - sprint  → sprinttijden naar tabblad "Sprints" (wordt vanzelf aangemaakt)
 *  - info    → welke waarden de auto doorgeeft (Saab Live, cel AA1:AB1)
 *  - hist    → historiecheck (km/opwarmcycli sinds codes gewist, zelftests) naar tabblad "Onderhoud"
 *  - rit (v16) → ook grootste koelvloeistofdip (kolom T–V), app-versie (W) en een regel in tabblad "Gezondheid"
 *  - rit (v18) → Saab Live AC–AH: dip-minuut, gem. snelheid 2 min vóór de dip, koelv. bij kruisen, koelv.-verloop per minuut,
 *               berekende tankinhoud, thermostaat-opening (koude start). Gezondheid Q–Z: kat-vensters, samplefrequentie,
 *               switch-ratio, sd-ratio, ECU kat-zelftest, max gewenste gasklep, ergste pingel, correcties stationair/kruisen, tank.
 *               Het script maakt zelf kolommen bij als een tabblad te smal is.
 *  - pingel  → elke pingel-gebeurtenis met context naar tabblad "Pingel" (wordt vanzelf aangemaakt)
 *  - diag    → uitslagen van de Diagnoserit en losse tests naar tabblad "Diagnose" (wordt vanzelf aangemaakt)
 *  - ping    → geeft ook de laatst berekende tankinhoud en de kat/pingel-geschiedenis terug (voor een tweede telefoon)
 *  - v8: laatste tankbeurt wordt in het hele tabblad gezocht (lege formuleregels onderaan tellen niet meer mee),
 *          zodat de literprijs (Kosten rit) en de getankte liters (tankcorrectie) echt doorkomen; dubbele parkeerplek wordt overgeslagen.
 *  - v7: rit → Saab Live AI–AL: g-pieken (remmen, optrekken, bocht L, bocht R); nieuw type dyno → tab "Vermogensbank";
 *          nieuw type park → tab "Parkeerplek" (met adres via de ingebouwde Maps-dienst van Apps Script).
 *  - ping (v6) → geeft bij de laatste tankbeurt ook de literprijs (kolom I) terug: Saab Live v20 toont daarmee de kosten van de rit.
 *  - ping (v5) → geeft ook de laatste tankbeurt uit "Saab Fuel Log" terug (datum + liters, kolom A en D): de app rekent daarmee
 *               de tank na het tanken uit (stand vóór tanken + getankt − verbruikt sinds tanken).
 *  - na elke rit: verbruik-kalibratie uit je tankbeurten (Saab Live, X1:Z1) en de thermostaat-check.
 *    Verbruik-kalibratie gebruikt alleen ritten van Saab Live v16 of nieuwer (v15 rekende kruisen op de snelweg soms als 0 liter).
 *    Thermostaat-check: per rit van 20+ min telt de GEMIDDELDE koelvloeistof na de eerste 15 minuten
 *    (oudere ritten zonder die meting: de maximale). Onder 85 °C = te koud.
 *    Komt de thermostaat-check op rood, dan zet het script voor de volgende ochtend 09:00 een herinnering
 *    in je privé-agenda "Claude Prive" (hooguit één keer per 14 dagen). Nooit in je gedeelde agenda.
 *    v5: die herinnering staat UIT (THERMO_HERINNERING = false): de thermostaat is bevestigd defect (13-12-2026) en staat op
 *    de werkbon. Zet hem na de vervanging weer op true als je de controle terug wilt.
 * Zonder de juiste code wordt niets weggeschreven.
 */
const TZ = 'Europe/Amsterdam';
const TAB_OND = 'Onderhoud', TAB_LIVE = 'Saab Live', TAB_SPRINT = 'Sprints', TAB_TANK = 'Saab Fuel Log', TAB_HEALTH = 'Gezondheid', TAB_PINGEL = 'Pingel', TAB_DIAG = 'Diagnose', TAB_DYNO = 'Vermogensbank', TAB_PARK = 'Parkeerplek';
const AGENDA = 'Claude Prive';
const THERMO_HERINNERING = false;   // v5: uit tot de thermostaat vervangen is
const LIVE_HEAD = ['Datum', 'Start', 'Duur (min)', 'Afstand (km)', 'Max turbodruk (bar)', 'Max snelheid (km/u)', 'Max toerental',
  'Max koelvloeistof (°C)', 'Max inlaatlucht (°C)', 'Min accu rijdend (V)', 'Storingscodes', 'Opmerking',
  'Buitentemp (°C)', 'Bron buitentemp', 'Liters (app, ruw)', 'Verbruik (L/100km, app ruw)',
  'Koelv. na 15 min (°C)', 'Gem. koelv. na 15 min (°C)', 'Min. koelv. na 15 min (°C)',
  'Grootste koelv.-dip (°C)', 'Dip van → naar (°C)', 'Snelheid bij dip (km/u)', 'App-versie'];   // T–W (X1 en verder zijn voor kalibratie/PIDs)
const SPRINT_HEAD = ['Datum', 'Tijd', 'Onderdeel (km/u)', 'Tijd (s)', 'Max turbodruk (bar)', 'Inlaatlucht (°C)', 'Koelvloeistof (°C)',
  'Buitentemp (°C)', 'Schakelmomenten', 'Snelheidsfactor', 'Opmerking',
  'Start', 'Splits (s)', 'Max vermogen (pk, schatting)', 'Begrenzer (% vol gas)', 'Hoogteverschil (m)', 'Telt als record'];
const HEALTH_HEAD = ['Datum', 'Start', 'Duur (min)', 'Brandstofcorr. kort gem. (%)', 'Brandstofcorr. lang gem. (%)', 'Pingel-terugvallen',
  'Vol-gasmetingen', 'Waarvan begrensd', 'Kat-index (sonde na/voor)', 'Kat max (°C)', 'Max vermogen (pk, schatting)', 'Gem. luchtmassa (g/s)',
  'Brandstofonderbreking (% tijd)', 'Tank na rit (%)', 'Luchtdruk (kPa)', 'Koelv.-dip (°C)',
  'Kat-vensters', 'Kat samplefrequentie (Hz)', 'Kat switch-ratio', 'Kat sd-ratio', 'ECU kat-zelftest', 'Max gewenste gasklep (%)',
  'Pingel ergste', 'Brandstofcorr. stationair (%)', 'Brandstofcorr. kruisen (%)', 'Tank berekend (L)'];
// Saab Live v18-kolommen beginnen bij AC (X1:AB1 zijn in gebruik voor kalibratie en PIDs)
const LIVE_HEAD_V18 = ['Dip in minuut', 'Gem. snelheid 2 min vóór dip (km/u)', 'Koelv. bij kruisen >80 km/u (°C)', 'Koelv.-verloop (°C per minuut)', 'Tank berekend (L)', 'Thermostaat opent (°C, koude start)',
  'Max g remmen', 'Max g optrekken', 'Max g bocht L', 'Max g bocht R'];   // AI–AL (v7)
const DYNO_HEAD = ['Datum', 'Tijd', 'Max pk (motor)', 'Bij tpm', 'Max Nm (motor)', 'Bij tpm', 'Max pk (wielen)', 'DIN pk', 'Luchtmassa-schatting (pk)',
  'km/u per 1000 tpm', 'Van tpm', 'Tot tpm', 'Buitentemp (°C)', 'Luchtdruk (kPa)', 'Inlaatlucht (°C)', 'Max turbodruk (bar)', 'Helling (%)', 'Helling bron',
  'Massa (kg)', 'Kwaliteit', 'Opmerking', 'Curve (tpm:pk:Nm)'];
const PARK_HEAD = ['Datum', 'Tijd', 'Breedte', 'Lengte', 'Nauwkeurigheid (m)', 'Adres', 'Kaart'];
const LIVE_V18_COL = 29; // AC
const PINGEL_HEAD = ['Datum', 'Tijd', 'Toerental', 'Turbodruk (bar)', 'Inlaatlucht (°C)', 'Koelvloeistof (°C)', 'Ontsteking vóór (°)', 'Ontsteking na (°)', 'Gaspedaal (%)', 'Bron'];
const DIAG_HEAD = ['Datum', 'Tijd', 'Soort', 'Thermostaat opent (°C)', 'Zekerheid', 'Warm gem. (°C)', 'Warm spreiding (°C)', 'Corr. stationair (%)', 'Corr. kruisen (%)',
  'Valse lucht', 'Laadspanning min (V)', 'Laadspanning gem. (V)', 'Kat-vensters', 'Kat switch-ratio', 'Kat sd-ratio', 'ECU kat-zelftest',
  'Max turbodruk (bar)', 'Max vermogen (pk)', 'Pingel', 'Begrenzer (%)', 'Storingscodes', 'Km sinds wissen', 'Opmerking'];
// Thermostaat: ritten van minstens 20 min; "laag" = koelvloeistof kwam niet boven 85 °C. Rood bij 3 van de laatste 5.
const THERMO = { minDuur: 20, laag: 85, n: 5, rood: 3, herhaalDagen: 14 };

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token || body.token !== token) return out({ ok: false, error: 'ongeldige code' });

    if (body.type === 'ping') { const k = kalibratie(false); return out(Object.assign({ ok: true, versie: 8, fuelF: k.factor, fuelN: k.n }, pingExtra())); }

    if (body.type === 'pingel') {
      const p = body.pingel || {};
      addRow(tab(TAB_PINGEL, PINGEL_HEAD), [dag(p.datum), String(p.tijd || '').slice(0, 8), n(p.tpm), n(p.boost), n(p.inlaat), n(p.koel), n(p.voor), n(p.na), n(p.gas), String(p.bron || '').slice(0, 12)]);
      return out({ ok: true });
    }

    if (body.type === 'diag') {
      const d = body.diag || {}, t = v => String(v == null ? '' : v).slice(0, 300);
      addRow(tab(TAB_DIAG, DIAG_HEAD), [dag(d.datum), t(d.tijd).slice(0, 5), t(d.soort), d.thermOpen === '≥88' ? '≥88' : n(d.thermOpen), t(d.thermZeker), n(d.warmGem), n(d.warmSpreiding),
        n(d.corrStat), n(d.corrKruis), t(d.valseLucht), n(d.laadMin), n(d.laadGem), n(d.katVensters), n(d.katSwitch), n(d.katSd), t(d.ecuKat),
        n(d.maxBoost), n(d.maxPk), n(d.pingel), n(d.begrenzer), t(d.codes), n(d.kmSindsWissen), t(d.opmerking)]);
      return out({ ok: true });
    }

    if (body.type === 'hist') {
      const sheet = SpreadsheetApp.getActive().getSheetByName(TAB_OND);
      if (!sheet) return out({ ok: false, error: 'tabblad ' + TAB_OND + ' niet gevonden' });
      addRow(sheet, [new Date(), '', 'Overig', ('OBD-historie: ' + String(body.hist || '')).slice(0, 400), 'via Saab Live']);
      return out({ ok: true });
    }

    if (body.type === 'dtc') {
      const codes = (body.codes || []).map(String).filter(c => /^[PCBU][0-9A-F]{4}/i.test(c)).slice(0, 20);
      const sheet = SpreadsheetApp.getActive().getSheetByName(TAB_OND);
      if (!sheet) return out({ ok: false, error: 'tabblad ' + TAB_OND + ' niet gevonden' });
      const details = codes.length ? 'OBD-storingscodes: ' + codes.join(', ') : 'OBD-uitlezing: geen storingscodes';
      addRow(sheet, [new Date(), '', 'Overig', details, 'via Saab Live']);
      return out({ ok: true, codes: codes.length });
    }

    if (body.type === 'rit') {
      const r = body.rit || {};
      const sheet = tab(TAB_LIVE, LIVE_HEAD);
      addRow(sheet, [dag(r.datum), String(r.start || '').slice(0, 5), n(r.duur), n(r.afstand), n(r.maxBoost), n(r.maxSnelheid), n(r.maxRpm),
        n(r.maxKoel), n(r.maxInlaat), n(r.minAccu), String(r.codes || '').slice(0, 200), 'via Saab Live',
        n(r.buiten), String(r.buitenBron || '').slice(0, 20), n(r.liters), n(r.verbruik), n(r.koel15), n(r.koelGem), n(r.koelMin),
        n(r.dip), String(r.dipVanNaar || '').slice(0, 20), n(r.dipSnelheid), n(r.versie),
        '', '', '', '', '',  // X–AB: in rij 1 kalibratie en PIDs, hier leeg
        n(r.dipMinuut), n(r.dipSnelheid2), n(r.koelKruisen), String(r.koelVerloop || '').slice(0, 2000), n(r.tankL), r.thermOpen === '≥88' ? '≥88' : n(r.thermOpen),
        n(r.gRem), n(r.gOpt), n(r.gLinks), n(r.gRechts)]);
      liveV18Head(sheet);
      if (r.health && typeof r.health === 'object') {
        const h = r.health, hs = tab(TAB_HEALTH, HEALTH_HEAD);
        addRow(hs, [dag(r.datum), String(r.start || '').slice(0, 5), n(h.duur), n(h.stGem), n(h.ltGem), n(h.knock), n(h.wot), n(h.lim), n(h.kat), n(h.katMax),
          n(h.pk), n(h.mafGem), n(h.cut), n(h.tank), n(h.baro), n(h.dip),
          n(h.katVensters), n(h.katHz), n(h.katSwitch), n(h.katSd), String(h.ecuKat || '').slice(0, 40), n(h.cthrMax), String(h.pingelErgste || '').slice(0, 200),
          n(h.corrStat), n(h.corrKruis), n(h.tankL)]);
      }
      const k = kalibratie(true);
      let th = { status: '?' };
      try { th = thermostaat(); } catch (err) { th = { status: 'fout', error: String(err) }; }
      return out({ ok: true, fuelF: k.factor, fuelN: k.n, thermo: th.status, herinnering: th.herinnering || '' });
    }

    if (body.type === 'sprint') {
      const s = body.sprint || {};
      const sheet = tab(TAB_SPRINT, SPRINT_HEAD);
      addRow(sheet, [dag(s.datum), String(s.tijd || '').slice(0, 8), String(s.onderdeel || '').slice(0, 12), n(s.sec), n(s.maxBoost), n(s.inlaat),
        n(s.koel), n(s.buiten), n(s.schakelen), n(s.factor), 'via Saab Live',
        String(s.start || 'vrij').slice(0, 12), String(s.splits || '').slice(0, 200), n(s.pk), n(s.begrenzer), n(s.hoogte), String(s.geldig || 'ja').slice(0, 20)]);
      return out({ ok: true });
    }

    if (body.type === 'dyno') {
      const d = body.dyno || {}, t = v => String(v == null ? '' : v);
      addRow(tab(TAB_DYNO, DYNO_HEAD), [dag(d.datum), t(d.tijd).slice(0, 5), n(d.maxPk), n(d.pkRpm), n(d.maxNm), n(d.nmRpm), n(d.maxPkWiel), n(d.dinPk), n(d.mafPk),
        n(d.kmh1000), n(d.van), n(d.tot), n(d.buiten), n(d.baro), n(d.inlaat), n(d.maxBoost), n(d.helling), t(d.hellingBron).slice(0, 12),
        n(d.massa), t(d.kwaliteit).slice(0, 12), t(d.opmerking).slice(0, 300), t(d.curve).slice(0, 2000)]);
      return out({ ok: true });
    }

    if (body.type === 'park') {
      const p = body.park || {}, lat = Number(p.lat), lon = Number(p.lon);
      if (!isFinite(lat) || !isFinite(lon)) return out({ ok: false, error: 'geen positie' });
      let adres = '';
      try { const g = Maps.newGeocoder().setLanguage('nl').reverseGeocode(lat, lon); if (g && g.results && g.results.length) adres = g.results[0].formatted_address; } catch (err) { adres = ''; }
      const url = 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lon;
      // v8: dezelfde parkeerplek twee keer (app verstuurde opnieuw omdat het antwoord te lang duurde) → overslaan
      const ps = SpreadsheetApp.getActive().getSheetByName(TAB_PARK);
      if (ps && ps.getLastRow() >= 2) {
        const v = ps.getRange(ps.getLastRow(), 1, 1, 6).getValues()[0];
        if (v[0] instanceof Date && dagStr(v[0]) === String(p.datum) && (v[1] instanceof Date ? Utilities.formatDate(v[1], SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'HH:mm') : String(v[1]).slice(0, 5)) === String(p.tijd || '').slice(0, 5)
          && Math.abs(Number(v[2]) - lat) < 1e-6 && Math.abs(Number(v[3]) - lon) < 1e-6) return out({ ok: true, dubbel: true, adres: v[5] });
      }
      addRow(tab(TAB_PARK, PARK_HEAD), [dag(p.datum), String(p.tijd || '').slice(0, 5), lat, lon, n(p.nauwkeurigheid), adres, url]);
      return out({ ok: true, adres: adres });
    }

    if (body.type === 'info') {
      const sheet = tab(TAB_LIVE, LIVE_HEAD);
      sheet.getRange('AA1:AB1').setValues([['Ondersteunde PIDs', String((body.info || {}).pids || '').slice(0, 1500)]]);
      return out({ ok: true });
    }
    return out({ ok: false, error: 'onbekend type' });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

/** Eén keer handmatig uitvoeren na het plakken: geeft het script toegang tot sheet en agenda. */
function machtigen() {
  const cals = CalendarApp.getCalendarsByName(AGENDA);
  Logger.log('Sheet: ' + SpreadsheetApp.getActive().getName());
  Logger.log(cals.length ? 'Agenda "' + AGENDA + '" gevonden. Klaar.' : 'Let op: agenda "' + AGENDA + '" niet gevonden in dit Google-account.');
  Logger.log('Thermostaat nu: ' + JSON.stringify(thermostaatStatus()));
  Logger.log('Verbruik-kalibratie nu: ' + JSON.stringify(kalibratie(false)));
  try { const r = Maps.newGeocoder().setLanguage('nl').reverseGeocode(50.81, 5.73); Logger.log('Adres opzoeken (parkeerplek) werkt: ' + ((r.results && r.results[0] && r.results[0].formatted_address) || '?')); } catch (err) { Logger.log('Adres opzoeken lukt niet: ' + err); }
}

// ---------- hulpfuncties ----------
function out(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function n(v) { return (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v); }
function dag(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s) ? Utilities.parseDate(s + ' 12:00', TZ, 'yyyy-MM-dd HH:mm') : new Date(); }
function dagStr(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd'); }
function addRow(sheet, row) { breed(sheet, row.length); sheet.appendRow(row); const r = sheet.getLastRow(); sheet.getRange(r, 1).setNumberFormat('dd-mm-yyyy'); return r; }
/** Maakt kolommen bij als het tabblad te smal is (Saab Live had eerst maar 12 kolommen). */
function breed(sheet, cols) { const m = sheet.getMaxColumns(); if (m < cols) sheet.insertColumnsAfter(m, cols - m); }
function liveV18Head(sheet) {
  breed(sheet, LIVE_V18_COL + LIVE_HEAD_V18.length - 1);
  const cur = sheet.getRange(1, LIVE_V18_COL, 1, LIVE_HEAD_V18.length).getValues()[0];
  LIVE_HEAD_V18.forEach((h, i) => { if (cur[i] === '' || cur[i] == null) sheet.getRange(1, LIVE_V18_COL + i).setValue(h).setFontWeight('bold'); });
}
/** Voor ping: laatst berekende tankinhoud + kat/pingel-geschiedenis van de laatste 10 ritten. */
function pingExtra() {
  const o = {}, ss = SpreadsheetApp.getActive();
  try {
    const lv = ss.getSheetByName(TAB_LIVE);
    if (lv && lv.getLastRow() >= 2 && lv.getMaxColumns() >= 33) {
      const last = Math.max(2, lv.getLastRow() - 9), rows = lv.getRange(last, 1, lv.getLastRow() - last + 1, 33).getValues();
      for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i]; if (typeof r[32] === 'number' && r[0] instanceof Date) {
        const hm = String(r[1] || '00:00').split(':'), d = new Date(r[0]); d.setHours(+hm[0] || 0, (+hm[1] || 0) + (+r[2] || 0), 0, 0);
        o.tankL = r[32]; o.tankT = d.getTime(); break; } }
    }
    const hs = ss.getSheetByName(TAB_HEALTH);
    if (hs && hs.getLastRow() >= 2 && hs.getMaxColumns() >= 20) {
      const last = Math.max(2, hs.getLastRow() - 9), rows = hs.getRange(last, 1, hs.getLastRow() - last + 1, 20).getValues().reverse();
      o.hist = { kat: rows.filter(r => typeof r[16] === 'number' && r[16] >= 2).map(r => typeof r[18] === 'number' ? r[18] : r[19]).filter(v => typeof v === 'number'),
                 pingel: rows.filter(r => typeof r[16] === 'number').map(r => typeof r[5] === 'number' ? r[5] : 0) };
    }
    const tk = ss.getSheetByName(TAB_TANK);
    if (tk && tk.getLastRow() >= 2) {
      // v8: getLastRow telt ook de vooraf ingevulde formules onderaan mee; daarom het hele blok lezen en van onderaf zoeken
      const rows = tk.getRange(2, 1, tk.getLastRow() - 1, 9).getValues();
      for (let i = rows.length - 1; i >= 0; i--) { const r = rows[i];
        if (r[0] instanceof Date && typeof r[3] === 'number' && r[3] > 0) { o.fill = { d: dagStr(r[0]), L: Math.round(r[3] * 100) / 100, km: typeof r[1] === 'number' ? r[1] : '', p: typeof r[8] === 'number' && r[8] > 0 ? Math.round(r[8] * 1000) / 1000 : null }; break; } }
    }
  } catch (e) { o.pingFout = String(e); }
  return o;
}
function tab(name, head) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
    sh.setFrozenRows(1);
    return sh;
  }
  breed(sh, head.length);
  const cur = sh.getRange(1, 1, 1, head.length).getValues()[0];
  head.forEach((h, i) => { if (cur[i] === '' || cur[i] == null) sh.getRange(1, i + 1).setValue(h).setFontWeight('bold'); });
  return sh;
}

// ---------- verbruik-kalibratie ----------
// Per tankperiode (tankbeurt → volgende tankbeurt): echt verbruik (getankte liters / gereden km) gedeeld door
// het verbruik dat Saab Live mat over de ritten in die periode. Alleen periodes waarin minstens de helft van de km
// met Saab Live is gereden tellen mee. Factor = gewogen gemiddelde van de laatste 3 bruikbare periodes.
function kalibratie(write) {
  const ss = SpreadsheetApp.getActive(), tk = ss.getSheetByName(TAB_TANK), lv = ss.getSheetByName(TAB_LIVE);
  if (!tk || !lv) return { factor: 1, n: 0 };
  const T = tk.getLastRow() < 2 ? [] : tk.getRange(2, 1, tk.getLastRow() - 1, 4).getValues()
    .filter(r => r[0] instanceof Date && typeof r[1] === 'number' && typeof r[3] === 'number' && r[3] > 0)
    .map(r => ({ d: dagStr(r[0]), km: r[1], l: r[3] })).sort((a, b) => a.km - b.km);
  const L = lv.getLastRow() < 2 ? [] : lv.getRange(2, 1, lv.getLastRow() - 1, 23).getValues()
    .filter(r => r[0] instanceof Date && typeof r[3] === 'number' && r[3] > 0 && typeof r[14] === 'number' && r[14] > 0 && typeof r[22] === 'number' && r[22] >= 16)
    .map(r => ({ d: dagStr(r[0]), km: r[3], l: r[14] }));
  const P = [];
  for (let i = 1; i < T.length; i++) {
    const a = T[i - 1], b = T[i], km = b.km - a.km;
    if (km <= 50) continue;
    const R = L.filter(x => x.d >= a.d && x.d < b.d);
    const sk = R.reduce((s, x) => s + x.km, 0), sl = R.reduce((s, x) => s + x.l, 0);
    if (sk / km >= 0.5 && sl > 0) P.push({ f: (b.l / km) / (sl / sk), w: sk });
  }
  const Q = P.slice(-3);
  let f = 1;
  if (Q.length) { f = Q.reduce((s, x) => s + x.f * x.w, 0) / Q.reduce((s, x) => s + x.w, 0); f = Math.max(0.6, Math.min(1.5, f)); }
  f = Math.round(f * 1000) / 1000;
  if (write) lv.getRange('X1:Z1').setValues([['Kalibratie verbruik', f, Q.length + ' tankperiode(s)']]);
  return { factor: f, n: Q.length };
}

// ---------- thermostaat ----------
function thermostaatStatus() {
  const lv = SpreadsheetApp.getActive().getSheetByName(TAB_LIVE);
  if (!lv || lv.getLastRow() < 2) return { status: 'grijs', laag: 0, n: 0, ritten: [] };
  const warm = r => typeof r[17] === 'number' ? r[17] : r[7];   // gemiddelde na 15 min, anders maximum
  const rows = lv.getRange(2, 1, lv.getLastRow() - 1, 22).getValues()
    .filter(r => r[0] instanceof Date && typeof r[2] === 'number' && r[2] >= THERMO.minDuur && typeof warm(r) === 'number');
  const last = rows.slice(-THERMO.n), laag = last.filter(r => warm(r) < THERMO.laag).length;
  const status = !last.length ? 'grijs' : laag >= THERMO.rood ? 'rood' : laag >= 1 ? 'oranje' : 'groen';
  return { status, laag, n: last.length, ritten: last.map(r => Utilities.formatDate(r[0], TZ, 'dd-MM') + ': ' + r[2] + ' min, ' +
    (typeof r[17] === 'number' ? 'gem. ' + r[17] + ' °C na 15 min (laagste ' + r[18] + ', hoogste ' + r[7] + ')' : 'max ' + r[7] + ' °C') +
    (typeof r[19] === 'number' && r[19] > 0 ? '; grootste dip −' + r[19] + ' °C (' + r[20] + (r[21] !== '' ? ' bij ' + r[21] + ' km/u' : '') + ')' : '')) };
}
function thermostaat() {
  const st = thermostaatStatus();
  if (st.status !== 'rood') return st;
  if (!THERMO_HERINNERING) { st.herinnering = 'uit'; return st; }
  const p = PropertiesService.getScriptProperties(), vorige = p.getProperty('thermoHerinnering');
  if (vorige && (Date.now() - new Date(vorige).getTime()) / 864e5 < THERMO.herhaalDagen) return st;
  const cals = CalendarApp.getCalendarsByName(AGENDA);
  if (!cals.length) {
    addRow(SpreadsheetApp.getActive().getSheetByName(TAB_OND), [new Date(), '', 'Overig', 'Thermostaat laten nakijken (agenda ' + AGENDA + ' niet gevonden)', 'via Saab Live']);
    p.setProperty('thermoHerinnering', new Date().toISOString());
    st.herinnering = 'onderhoudslog';
    return st;
  }
  const morgen = Utilities.formatDate(new Date(Date.now() + 864e5), TZ, 'yyyy-MM-dd');
  const start = Utilities.parseDate(morgen + ' 09:00', TZ, 'yyyy-MM-dd HH:mm'), eind = new Date(start.getTime() + 30 * 60000);
  const ev = cals[0].createEvent('Saab: thermostaat laten nakijken', start, eind, {
    description: 'Automatisch gezet door Saab Live.\n\n' + st.laag + ' van de laatste ' + st.n + ' ritten van ' + THERMO.minDuur +
      '+ minuten bleef de koelvloeistof (gemiddeld na de eerste 15 minuten) onder ' + THERMO.laag + ' °C (normaal ca. 88–95 °C):\n' + st.ritten.join('\n') +
      '\n\nWaarschijnlijk opent de thermostaat te vroeg (versleten of een type met lagere openingstemperatuur, ca. 82 °C) of blijft hij open hangen. Laat hem nakijken/vervangen en vraag om een thermostaat met de originele openingstemperatuur voor de B207.' +
      '\nTot dan: geen volle toeren zolang de koelvloeistof onder 85–90 °C zit. Zie Master App → Auto.'
  });
  try { ev.removeAllReminders(); ev.addPopupReminder(0); } catch (err) { }
  p.setProperty('thermoHerinnering', new Date().toISOString());
  st.herinnering = morgen;
  return st;
}
