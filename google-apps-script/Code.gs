/**
 * Stella's Family Trivia Show — Google Sheets Write-Back Webhook
 *
 * One-time setup (2 minutes, zero GCP/OAuth required):
 * 1. Open "Stella's Family Trivia Show" in Google Sheets.
 * 2. Click Extensions -> Apps Script.
 * 3. Paste this entire file into Code.gs and click Save.
 * 4. Change SHARED_SECRET below to match SHEET_WEBHOOK_SECRET in your .env (or Render env vars).
 * 5. Click Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Copy the Web app URL and set SHEET_WEBHOOK_URL in .env (or Render.com).
 */

const SHARED_SECRET = 'change-me-to-match-env';

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    if (SHARED_SECRET && payload.secret !== SHARED_SECRET) {
      return jsonOut({ ok: false, error: 'Unauthorized: invalid webhook secret.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const updated = [];

    // 1. Update Themes tab (1 row per theme)
    if (Array.isArray(payload.themes) && payload.themes.length > 0) {
      const headers = [
        'theme_id',
        'theme_name',
        'show_title',
        'subtitle',
        'logo_emoji',
        'logo_image_url',
        'contest_background_url',
        'bg_primary',
        'bg_surface',
        'accent',
        'accent_secondary',
        'font_display',
        'background_style',
        'team_colors',
      ];
      let sheet = ss.getSheetByName('Themes');
      if (!sheet) sheet = ss.insertSheet('Themes');
      sheet.clearContents();

      const rows = [headers].concat(
        payload.themes.map((t) => [
          t.id || '',
          t.name || '',
          t.showTitle || '',
          t.subtitle || '',
          t.logoEmoji || '✨',
          t.logoImageUrl || '',
          t.backgroundImageUrl || '',
          t.bgPrimary || '',
          t.bgSurface || '',
          t.accent || '',
          t.accentSecondary || '',
          t.fontDisplay || '',
          t.backgroundStyle || 'warm-studio',
          Array.isArray(t.teamColors) ? t.teamColors.join(',') : '',
        ])
      );
      sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
      updated.push(`Themes (${payload.themes.length})`);
    }

    // 2. Update question_background cells on the active Question Deck tab
    if (payload.deckName && Array.isArray(payload.questions) && payload.questions.length > 0) {
      const qSheet = ss.getSheetByName(payload.deckName);
      if (qSheet) {
        const values = qSheet.getDataRange().getValues();
        if (values.length > 1) {
          const headerRow = values[0].map((h) => String(h).trim().toLowerCase().replace(/\s+/g, '_'));
          const bgCol = headerRow.indexOf('question_background');
          if (bgCol >= 0) {
            payload.questions.forEach((q, idx) => {
              const rowNum = idx + 2; // 1-indexed, skipping header
              if (rowNum <= values.length) {
                qSheet.getRange(rowNum, bgCol + 1).setValue(q.questionBackground || '');
              }
            });
            updated.push(`${payload.deckName} backgrounds`);
          }
        }
      }
    }

    return jsonOut({ ok: true, updated });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
