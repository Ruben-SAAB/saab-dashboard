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
    return out({ ok: false, error: 'onbekend type' });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
