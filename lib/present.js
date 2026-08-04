'use strict';
/**
 * Presentation adapter.
 *
 * The database stores a page as a flat row plus a JSON `body`. Templates want
 * the flattened shape (`s.problem`, `w.client`, `p.readingTime`). Doing that
 * mapping here rather than in eleven templates means the storage format and the
 * view format can change independently, and there is one place to look when a
 * field goes missing.
 */

/** DB page row -> template shape. */
function page(row) {
  if (!row) return row;
  const b = row.body || {};
  return {
    // raw columns stay available
    ...row,
    // JSON body fields promoted to the top level
    ...b,
    // aliases the templates use
    nav: row.nav_label,
    metaTitle: row.meta_title,
    metaDesc: row.meta_desc,
    excerpt: row.lede,
    heroImage: row.hero_image || null,
    // posts iterate `body` as [heading, paragraph] pairs
    body: Array.isArray(b.sections) ? b.sections : [],
  };
}

function pages(rows) { return (rows || []).map(page); }

module.exports = { page, pages };
