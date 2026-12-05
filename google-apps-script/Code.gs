/**
 * Stella's Family Trivia Show — Google Sheets Write-Back & Drive Image Hosting Webhook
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
 *    (On first deploy, approve Drive + Sheets permissions so uploaded images can be saved to Drive.)
 */

const SHARED_SECRET = 'change-me-to-match-env';
const DRIVE_IMAGES_FOLDER_NAME = 'Family Trivia Images';

function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    if (SHARED_SECRET && payload.secret !== SHARED_SECRET) {
      return jsonOut({ ok: false, error: 'Unauthorized: invalid webhook secret.' });
    }

    // Action A: Upload a local image (data URL or base64) into Google Drive and return a clean URL
    if (payload.action === 'upload_image') {
      const result = saveImageToDrive(payload.dataUrl, payload.filename);
      return jsonOut({ ok: true, url: result.url, fileId: result.fileId });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const updated = [];

    // 1. Update Themes tab (1 row per theme, all 14 columns)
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
          // Use double quotes so Google Sheets never strips a leading single quote (')
          String(t.fontDisplay || '').replace(/'/g, '"'),
          t.backgroundStyle || 'warm-studio',
          Array.isArray(t.teamColors) ? t.teamColors.join(',') : '',
        ])
      );
      sheet.getRange(1, 1, rows.length, headers.length).setValues(rows);
      updated.push(`Themes (${payload.themes.length})`);
    }

    // 2. Update full Question Deck tab (all 16 columns — supports Edit, Add, Delete, Reorder)
    if (payload.deckName && Array.isArray(payload.questions) && payload.questions.length > 0) {
      const qHeaders = [
        'round',
        'type',
        'question',
        'media',
        'option_a',
        'option_b',
        'option_c',
        'option_d',
        'correct_answer',
        'answer_explanation',
        'timer_sec',
        'double_points',
        'final_wager',
        'question_background',
        'host_note',
        'family_insider',
      ];
      let qSheet = ss.getSheetByName(payload.deckName);
      if (!qSheet) qSheet = ss.insertSheet(payload.deckName);
      qSheet.clearContents();

      const qRows = [qHeaders].concat(
        payload.questions.map((q, idx) => {
          const opts = Array.isArray(q.options) ? q.options : [];
          return [
            q.round || idx + 1,
            q.type || 'multiple_choice',
            q.question || '',
            q.media || '',
            q.type === 'multiple_choice' || q.type === 'picture_emoji' ? opts[0] || '' : '',
            q.type === 'multiple_choice' || q.type === 'picture_emoji' ? opts[1] || '' : '',
            q.type === 'multiple_choice' || q.type === 'picture_emoji' ? opts[2] || '' : '',
            q.type === 'multiple_choice' || q.type === 'picture_emoji' ? opts[3] || '' : '',
            q.correctAnswer || '',
            q.answerExplanation || '',
            q.timerSec || 25,
            q.doublePoints ? 'TRUE' : 'FALSE',
            q.finalWager ? 'TRUE' : 'FALSE',
            q.questionBackground || '',
            q.hostNote || '',
            q.familyInsider ? 'TRUE' : 'FALSE',
          ];
        })
      );
      qSheet.getRange(1, 1, qRows.length, qHeaders.length).setValues(qRows);
      updated.push(`${payload.deckName} (${payload.questions.length} Qs)`);
    }

    return jsonOut({ ok: true, updated });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function saveImageToDrive(dataUrl, filename) {
  const raw = String(dataUrl || '');
  const match = raw.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid image data URL.');
  }
  const mimeType = match[1];
  const base64Data = match[2];
  const ext = (mimeType.split('/')[1] || 'png').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'png';
  const safeName =
    String(filename || `trivia-img-${Date.now()}.${ext}`)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 80);

  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType, safeName);

  const folder = getOrCreateImagesFolder();
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const fileId = file.getId();
  return {
    fileId: fileId,
    url: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1600`,
  };
}

function getOrCreateImagesFolder() {
  const ssFile = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId());
  const parents = ssFile.getParents();
  const parentFolder = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();

  const existing = parentFolder.getFoldersByName(DRIVE_IMAGES_FOLDER_NAME);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parentFolder.createFolder(DRIVE_IMAGES_FOLDER_NAME);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
