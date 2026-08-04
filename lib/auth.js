'use strict';
/**
 * Permissions. One object so the whole access model can be read at a glance
 * and audited, and one set of middleware so every route is gated the same way.
 *
 * Four roles, two back-office areas:
 *   admin    - everything, including accounts
 *   editor   - the website (/admin): content, media, settings, SEO, menus.
 *              Sees leads read-only so they can tell what actually converts.
 *   sales    - the CRM (/crm): leads, tickets, pipeline. No website editing.
 *   designer - the CRM, tickets only. No pipeline, no deal values.
 */
const CAN = {
  admin: {
    admin: true, content: 'write', media: 'write', settings: 'write', menus: 'write',
    users: true, crm: true, leads: 'write', tickets: 'write', pipeline: true,
    deleteLeads: true, seeValue: true, deleteContent: true,
  },
  editor: {
    admin: true, content: 'write', media: 'write', settings: 'write', menus: 'write',
    users: false, crm: true, leads: 'read', tickets: 'read', pipeline: false,
    deleteLeads: false, seeValue: false, deleteContent: true,
  },
  sales: {
    admin: false, content: false, media: false, settings: false, menus: false,
    users: false, crm: true, leads: 'write', tickets: 'write', pipeline: true,
    deleteLeads: false, seeValue: true, deleteContent: false,
  },
  designer: {
    admin: false, content: false, media: false, settings: false, menus: false,
    users: false, crm: true, leads: 'read', tickets: 'write', pipeline: false,
    deleteLeads: false, seeValue: false, deleteContent: false,
  },
};

function permsFor(role) { return CAN[role] || CAN.designer; }

/** Where a role should land after signing in. */
function homeFor(role) {
  if (role === 'editor') return '/admin';
  const p = permsFor(role);
  if (!p.crm && p.admin) return '/admin';
  return '/crm';
}

function deny(res, req, what) {
  return res.status(403).render('error', {
    title: 'Not allowed', code: 403,
    message: `Your role (${req.session.user.role}) cannot ${what}.`,
  });
}

/** Require a signed-in user; attaches req.can and res.locals.can. */
function requireUser(req, res, next) {
  if (!req.session.user) {
    return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  }
  req.can = permsFor(req.session.user.role);
  res.locals.can = req.can;
  return next();
}

/** Require a capability. `write` satisfies a read requirement, not the reverse. */
function requireCap(flag, level) {
  return (req, res, next) => {
    const v = req.can[flag];
    if (v === true) return next();
    if (level === 'read' && (v === 'read' || v === 'write')) return next();
    if (level === 'write' && v === 'write') return next();
    if (!level && (v === true || v === 'write' || v === 'read')) return next();
    return deny(res, req, `access ${flag}`);
  };
}

module.exports = { CAN, permsFor, homeFor, requireUser, requireCap, deny };
