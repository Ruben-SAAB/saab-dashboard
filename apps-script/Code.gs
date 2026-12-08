/**
 * Saab Live → Google Sheet (Saab_Verbruik)
 *
 * Plak dit script in de sheet via Extensies → Apps Script.
 * Zet bij Projectinstellingen → Scripteigenschappen een eigenschap
 *   TOKEN = <je eigen geheime code>
 * en publiceer als web-app (Uitvoeren als: ik, Toegang: iedereen).
 * Zonder de juiste code wordt niets weggeschreven.
 */
const TAB = 'Onderhoud';

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
    if (!token || body.token !== token) return out({ ok: false, error: 'ongeldige code' });

    if (body.type === 'ping') return out({ ok: true });

    if (body.type === 'dtc') {
      const codes = (body.codes || []).map(String).filter(c => /^[PCBU][0-9A-F]{4}/i.test(c)).slice(0, 20);
      const sheet = SpreadsheetApp.getActive().getSheetByName(TAB);
      if (!sheet) return out({ ok: false, error: 'tabblad ' + TAB + ' niet gevonden' });
      const details = codes.length ? 'OBD-storingscodes: ' + codes.join(', ') : 'OBD-uitlezing: geen storingscodes';
      sheet.appendRow([new Date(), '', 'Overig', details, 'via Saab Live']);
      return out({ ok: true, codes: codes.length });
    }
    if (body.type === 'rit') {
      const r = body.rit || {};
      const sheet = SpreadsheetApp.getActive().getSheetByName('Saab Live');
      if (!sheet) return out({ ok: false, error: 'tabblad Saab Live niet gevonden' });
      const n = v => (v === '' || v == null || isNaN(Number(v))) ? '' : Number(v);
      const d = /^\d{4}-\d{2}-\d{2}$/.test(r.datum) ? new Date(r.datum + 'T12:00:00') : new Date();
      sheet.appendRow([d, String(r.start || '').slice(0, 5), n(r.duur), n(r.afstand), n(r.maxBoost), n(r.maxSnelheid), n(r.maxRpm),
        n(r.maxKoel), n(r.maxInlaat), n(r.minAccu), String(r.codes || '').slice(0, 200), 'via Saab Live']);
      return out({ ok: true });
    }
    return out({ ok: false, error: 'onbekend type' });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
