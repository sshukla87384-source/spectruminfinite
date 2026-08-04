'use strict';
/**
 * Upload storage.
 *
 * The trap this exists to avoid: on Hostinger, a Node app's files live in
 * /home/<user>/domains/<domain>/nodejs, and that directory is rebuilt on every
 * deployment. Anything uploaded into it disappears the next time you push a
 * commit. So UPLOAD_DIR should point somewhere outside it - public_html is
 * ideal, because LiteSpeed then serves the images directly without touching
 * Node at all.
 *
 *   UPLOAD_DIR=/home/<user>/domains/<domain>/public_html/uploads
 *
 * If UPLOAD_DIR is unset we fall back to ./public/uploads, which is correct for
 * local development and wrong for production - so we detect that and warn, both
 * in the server log and on the admin Media page.
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const APP_ROOT = path.join(__dirname, '..');
const FALLBACK = path.join(APP_ROOT, 'public', 'uploads');

function uploadDir() {
  const dir = process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : FALLBACK;
  try { fs.mkdirSync(dir, { recursive: true }); } catch (_) { /* reported below */ }
  return dir;
}

/** True when uploads land inside the application tree, i.e. at risk of a wipe. */
function uploadDirIsVolatile() {
  const dir = uploadDir();
  return dir === FALLBACK || dir.startsWith(APP_ROOT + path.sep);
}

function isWritable() {
  try { fs.accessSync(uploadDir(), fs.constants.W_OK); return true; }
  catch (_) { return false; }
}

/**
 * SVG is deliberately NOT allowed. An SVG is an executable document: it can
 * carry <script> and event handlers, and served from our own origin it would run
 * with full access to the session - letting a lower-privileged editor escalate to
 * admin. A media library does not need it. If you ever must accept SVG, sanitise
 * it server-side and serve it from a separate domain.
 */
const ALLOWED = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
  'image/webp': '.webp', 'image/avif': '.avif',
};

/** Magic bytes, so a renamed file with a lying Content-Type is still rejected. */
function sniff(buf) {
  if (!buf || buf.length < 12) return null;
  const b = buf;
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image/jpeg';
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'image/png';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'image/gif';
  const tag = b.toString('ascii', 0, 12);
  if (tag.startsWith('RIFF') && tag.slice(8, 12) === 'WEBP') return 'image/webp';
  // Require an actual AVIF brand, not merely any ISO base media file - otherwise
  // an MP4 (or a crafted blob containing "ftyp") would be stored as an image.
  if (b.toString('ascii', 4, 8) === 'ftyp') {
    const brand = b.toString('ascii', 8, 12);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }
  return null;
}

/** Collision-proof, traversal-proof filename derived from the original. */
function safeName(originalName, mime) {
  // Hard fallback: never take an extension from the client-supplied filename.
  const ext = ALLOWED[mime] || '.bin';
  const stem = path.basename(originalName || 'image', path.extname(originalName || ''))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'image';
  return `${stem}-${crypto.randomBytes(4).toString('hex')}${ext}`;
}

function remove(filename) {
  // Refuse anything that is not a bare filename, so a crafted database row
  // can never delete outside the upload directory.
  if (!filename || filename !== path.basename(filename)) return false;
  try { fs.unlinkSync(path.join(uploadDir(), filename)); return true; }
  catch (_) { return false; }
}

module.exports = { uploadDir, uploadDirIsVolatile, isWritable, safeName, remove, sniff, ALLOWED, FALLBACK };
