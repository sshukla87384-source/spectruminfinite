'use strict';
/** CRM: leads, job tickets, pipeline. */
const express = require('express');
const M = require('../models');
const { requireUser, requireCap, deny } = require('../lib/auth');

const { LEAD_STATUSES, TICKET_STATUSES, PRIORITIES, JOB_TYPES } = M;

module.exports = function ({ requireCsrf }) {
  const r = express.Router();
  const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

  r.use(requireUser);
  r.use(requireCap('crm'));
  r.use(wrap(async (req, res, next) => {
    res.locals.staff = await M.users.staff();
    res.locals.area = 'crm';
    next();
  }));

  const flash = (req, kind, text) => { req.session.flash = { kind, text }; };
  const pick = (list, v, fallback) => (list.includes(v) ? v : fallback);
  /* ?status=a&status=b arrives as an array, which would be bound as a single SQL
     parameter and throw. Collapse to the first value and validate it. */
  const one = (v) => (Array.isArray(v) ? v[0] : v);
  const q = (req, name, allowed) => {
    const v = one(req.query[name]);
    if (v == null || v === '') return undefined;
    const s = String(v);
    return allowed ? (allowed.includes(s) ? s : undefined) : s;
  };

  /* ------------------------------------------------------------ dashboard */
  r.get('/', wrap(async (req, res) => {
    const [m, recentLeads, myTickets, allTickets, activity] = await Promise.all([
      M.metrics(), M.leads.list({ limit: 6 }),
      M.tickets.list({ owner: req.session.user.id, limit: 6 }),
      M.tickets.list({ limit: 200 }), M.activity.recent(10),
    ]);
    res.render('crm/dashboard', {
      metaTitle: `Dashboard | ${res.locals.brand.name} CRM`, m,
      recentLeads, myTickets,
      dueTickets: allTickets.filter((t) => t.status !== 'delivered' && t.due_at).slice(0, 6),
      activity, LEAD_STATUSES, TICKET_STATUSES,
    });
  }));

  /* ---------------------------------------------------------------- leads */
  r.get('/leads', requireCap('leads', 'read'), wrap(async (req, res) => {
    const status = q(req, 'status', LEAD_STATUSES);
    const owner = q(req, 'owner');
    const search = q(req, 'search');
    res.render('crm/leads', {
      metaTitle: `Leads | ${res.locals.brand.name} CRM`,
      leads: await M.leads.list({ status, owner, search }),
      filters: { status: status || '', owner: owner || '', search: search || '' },
      LEAD_STATUSES,
    });
  }));

  r.get('/leads/:id', requireCap('leads', 'read'), wrap(async (req, res, next) => {
    const lead = await M.leads.byId(req.params.id);
    if (!lead) return next();
    const [notes, allTickets] = await Promise.all([
      M.notes.forEntity('lead', lead.id), M.tickets.list({ limit: 200 }),
    ]);
    res.render('crm/lead', {
      metaTitle: `${lead.name} | Leads | ${res.locals.brand.name} CRM`,
      lead, notes, tickets: allTickets.filter((t) => t.lead_id === lead.id),
      LEAD_STATUSES, JOB_TYPES, PRIORITIES,
    });
  }));

  r.post('/leads/:id', requireCsrf, requireCap('leads', 'write'), wrap(async (req, res, next) => {
    const lead = await M.leads.byId(req.params.id);
    if (!lead) return next();
    const status = pick(LEAD_STATUSES, req.body.status, lead.status);
    const owner = req.body.owner_id ? Number(req.body.owner_id) : null;
    const value = req.can.seeValue ? Math.max(0, Number(req.body.value) || 0) : lead.value;

    await M.leads.update(lead.id, { status, owner_id: Number.isFinite(owner) ? owner : null, value });
    await M.activity.log('lead', lead.id, req.session.user.id,
      status !== lead.status ? 'status_changed' : 'updated',
      status !== lead.status ? `${lead.status} -> ${status}` : null);
    flash(req, 'ok', 'Lead updated.');
    res.redirect(`/crm/leads/${lead.id}`);
  }));

  r.post('/leads/:id/notes', requireCsrf, requireCap('leads', 'write'), wrap(async (req, res, next) => {
    const lead = await M.leads.byId(req.params.id);
    if (!lead) return next();
    const body = String(req.body.body || '').trim().slice(0, 4000);
    if (body) {
      await M.notes.add('lead', lead.id, req.session.user.id, body);
      await M.activity.log('lead', lead.id, req.session.user.id, 'note_added', null);
      flash(req, 'ok', 'Note added.');
    }
    res.redirect(`/crm/leads/${lead.id}`);
  }));

  r.post('/leads/:id/delete', requireCsrf, wrap(async (req, res, next) => {
    if (!req.can.deleteLeads) return deny(res, req, 'delete a lead');
    const lead = await M.leads.byId(req.params.id);
    if (!lead) return next();
    await M.leads.remove(lead.id);
    await M.activity.log('lead', lead.id, req.session.user.id, 'deleted', lead.name);
    flash(req, 'ok', `Deleted ${lead.name}.`);
    res.redirect('/crm/leads');
  }));

  r.post('/leads/:id/tickets', requireCsrf, requireCap('tickets', 'write'), wrap(async (req, res, next) => {
    const lead = await M.leads.byId(req.params.id);
    if (!lead) return next();
    const title = String(req.body.title || '').trim().slice(0, 200);
    if (!title) { flash(req, 'err', 'A ticket needs a title.'); return res.redirect(`/crm/leads/${lead.id}`); }
    const id = await M.tickets.create({
      lead_id: lead.id, title,
      job_type: pick(JOB_TYPES, req.body.job_type, 'Other'),
      description: String(req.body.description || '').slice(0, 4000) || lead.message,
      priority: pick(PRIORITIES, req.body.priority, 'normal'),
      owner_id: req.body.owner_id ? Number(req.body.owner_id) : null,
      due_at: String(req.body.due_at || '').slice(0, 20) || null,
    }, req.session.user.id);
    flash(req, 'ok', 'Ticket created.');
    res.redirect(`/crm/tickets/${id}`);
  }));

  /* -------------------------------------------------------------- tickets */
  r.get('/tickets', requireCap('tickets', 'read'), wrap(async (req, res) => {
    const status = q(req, 'status', TICKET_STATUSES);
    const owner = q(req, 'owner');
    const search = q(req, 'search');
    const mine = !!one(req.query.mine);
    const o = mine ? req.session.user.id : owner;
    res.render('crm/tickets', {
      metaTitle: `Job tickets | ${res.locals.brand.name} CRM`,
      tickets: await M.tickets.list({ status, owner: o, search }),
      filters: { status: status || '', owner: o || '', search: search || '', mine: !!mine },
      TICKET_STATUSES, JOB_TYPES, PRIORITIES,
    });
  }));

  r.post('/tickets', requireCsrf, requireCap('tickets', 'write'), wrap(async (req, res) => {
    const title = String(req.body.title || '').trim().slice(0, 200);
    if (!title) { flash(req, 'err', 'A ticket needs a title.'); return res.redirect('/crm/tickets'); }
    const id = await M.tickets.create({
      title,
      job_type: pick(JOB_TYPES, req.body.job_type, 'Other'),
      description: String(req.body.description || '').slice(0, 4000),
      priority: pick(PRIORITIES, req.body.priority, 'normal'),
      owner_id: req.body.owner_id ? Number(req.body.owner_id) : null,
      due_at: String(req.body.due_at || '').slice(0, 20) || null,
      attachment: String(req.body.attachment || '').slice(0, 500) || null,
    }, req.session.user.id);
    flash(req, 'ok', 'Ticket created.');
    res.redirect(`/crm/tickets/${id}`);
  }));

  r.get('/tickets/:id', requireCap('tickets', 'read'), wrap(async (req, res, next) => {
    const t = await M.tickets.byId(req.params.id);
    if (!t) return next();
    const [lead, notes] = await Promise.all([
      t.lead_id ? M.leads.byId(t.lead_id) : Promise.resolve(null),
      M.notes.forEntity('ticket', t.id),
    ]);
    res.render('crm/ticket', {
      metaTitle: `${t.ref} ${t.title} | ${res.locals.brand.name} CRM`,
      t, lead, notes, TICKET_STATUSES, PRIORITIES, JOB_TYPES,
    });
  }));

  r.post('/tickets/:id', requireCsrf, requireCap('tickets', 'write'), wrap(async (req, res, next) => {
    const t = await M.tickets.byId(req.params.id);
    if (!t) return next();
    const status = pick(TICKET_STATUSES, req.body.status, t.status);
    const priority = pick(PRIORITIES, req.body.priority, t.priority);
    await M.tickets.update(t.id, {
      status, priority,
      owner_id: req.body.owner_id ? Number(req.body.owner_id) : null,
      due_at: String(req.body.due_at || '').slice(0, 20) || null,
    });
    await M.activity.log('ticket', t.id, req.session.user.id,
      status !== t.status ? 'status_changed' : 'updated',
      status !== t.status ? `${t.status} -> ${status}` : null);
    flash(req, 'ok', 'Ticket updated.');
    res.redirect(`/crm/tickets/${t.id}`);
  }));

  r.post('/tickets/:id/notes', requireCsrf, requireCap('tickets', 'write'), wrap(async (req, res, next) => {
    const t = await M.tickets.byId(req.params.id);
    if (!t) return next();
    const body = String(req.body.body || '').trim().slice(0, 4000);
    if (body) {
      await M.notes.add('ticket', t.id, req.session.user.id, body);
      await M.activity.log('ticket', t.id, req.session.user.id, 'note_added', null);
      flash(req, 'ok', 'Note added.');
    }
    res.redirect(`/crm/tickets/${t.id}`);
  }));

  /* ------------------------------------------------------------- pipeline */
  r.get('/pipeline', requireCap('pipeline'), wrap(async (req, res) => {
    const all = await M.leads.list({ limit: 500 });
    const columns = LEAD_STATUSES.map((s) => {
      const list = all.filter((l) => l.status === s);
      return { key: s, leads: list, total: list.reduce((n, l) => n + (Number(l.value) || 0), 0) };
    });
    res.render('crm/pipeline', {
      metaTitle: `Pipeline | ${res.locals.brand.name} CRM`,
      columns, LEAD_STATUSES, m: await M.metrics(),
    });
  }));

  r.post('/api/leads/:id/status', requireCsrf, requireCap('leads', 'write'), wrap(async (req, res) => {
    const lead = await M.leads.byId(req.params.id);
    if (!lead) return res.status(404).json({ ok: false, error: 'No such lead' });
    const status = req.body.status;
    if (!LEAD_STATUSES.includes(status)) {
      return res.status(422).json({ ok: false, error: 'Unknown status' });
    }
    await M.leads.update(lead.id, { status, owner_id: lead.owner_id, value: lead.value });
    await M.activity.log('lead', lead.id, req.session.user.id, 'status_changed',
      `${lead.status} -> ${status}`);
    res.json({ ok: true, status });
  }));

  return r;
};
