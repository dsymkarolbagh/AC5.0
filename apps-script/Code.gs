/**
 * Augustine Championship · Google Drive helper (Apps Script web app).
 * Deploy: Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 * Project Settings → Script properties → add APPS_SCRIPT_SECRET (the same value as in Vercel / .env.local).
 * The website calls this from its server only; the secret stops anyone else using it.
 */
var SUBFOLDERS = ['00 Logo', '01 Payment', '02 Declaration', '03 Player Proofs'];
var MAX_BYTES = 5 * 1024 * 1024;

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('APPS_SCRIPT_SECRET');
    if (!secret || body.secret !== secret) return reply({ ok: false, error: 'unauthorised' });
    if (body.action === 'createTeamFolder') return reply(createTeamFolder(body));
    if (body.action === 'uploadFile') return reply(uploadFile(body));
    if (body.action === 'renameFolder') return reply(renameFolder(body));
    return reply({ ok: false, error: 'unknown action' });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function createTeamFolder(b) {
  var parent = DriveApp.getFolderById(b.parentId);
  var folder = parent.createFolder(String(b.name).slice(0, 120));
  var subs = {};
  SUBFOLDERS.forEach(function (n) { subs[n] = folder.createFolder(n).getId(); });
  return { ok: true, folderId: folder.getId(), folderUrl: folder.getUrl(), subfolders: subs };
}

function uploadFile(b) {
  var folder = DriveApp.getFolderById(b.folderId);
  if (SUBFOLDERS.indexOf(b.subfolder) < 0) return { ok: false, error: 'bad subfolder' };
  var it = folder.getFoldersByName(b.subfolder);
  var sub = it.hasNext() ? it.next() : folder.createFolder(b.subfolder);
  var bytes = Utilities.base64Decode(b.base64);
  if (bytes.length > MAX_BYTES) return { ok: false, error: 'file too large' };
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(b.mimeType)) return { ok: false, error: 'bad file type' };
  var file = sub.createFile(Utilities.newBlob(bytes, b.mimeType, String(b.filename).slice(0, 150)));
  return { ok: true, fileId: file.getId(), url: file.getUrl() };
}

function renameFolder(b) {
  DriveApp.getFolderById(b.folderId).setName(String(b.name).slice(0, 120));
  return { ok: true };
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
