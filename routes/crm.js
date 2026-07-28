'use strict';
const express = require('express');
const bcrypt = require('bcryptjs');
const {
  q, log, listLeads, listTickets, createTicket, metrics,
} = require('../db');

const LEAD_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];
const TICKET_STATUSES = ['intake', 'in_progress', 'review', 'revision', 'delivered'];
const PRIORITIES = ['low', 'normal', 'rush'];
const JOB_TYPES = ['Vector redraw', 'Virtual mockup', 'Print artwork', 'Apparel graphic',
  'Web design', 'Web build', 'SEO audit', 'Ad creative', 'Social content', 'Other'];

/* Role model. Kept as data so permissions are auditable in one place. */
const CAN = {
  admin:    { leads: 'write', tickets: 'write', pipeline: true, users: true, deleteLeads: true, seeValue: true },
  sales:    { leads: 'write', tickets: 'write', pipeline: true, users: false, deleteLeads: false, seeValue: true },
  designer: { leads: 'read',  tickets: 'write', pipeline: false, users: false, deleteLeads: false, seeValue: false },
};

module.exports = function ({ requireCsrf }) {
  const r = express.Router();

  /* --------------------------------------------------------------- guards */
  r.use((req, res, next) => {
    // The login routes live on the same /crm prefix but are mounted separately.
    if (req.path === '/login' || req.path === '/logout') return next();
    if (!req.session.user) {
      const back = encodeURIComponent(req.originalUrl);
      return res.redirect(`/crm/login?next=${back}`);
    }
    req.can = CAN[req.session.user.role] || CAN.designer;
    res.locals.can = req.can;
    res.locals.staff = q.staff.all();
    next();
  });

  const need = (flag) => (req, res, next) => {
    const v = req.can[flag];
    if (v === true || v === 'write') return next();
    return res.status(403).render('error', {
      title: 'Not allowed', code: 403,
      message: `Your role (${req.session.user.role}) cannot do that.`,
    });
  };

  const view = (name) => `crm/${name}`;
  const flash = (req, kind, text) => { req.session.flash = { kind, text }; };

  /* ------------------------------------------------------------ dashboard */
  r.get('/', (req, res) => {
    const m = metrics();
    res.render(view('dashboard'), {
      metaTitle: 'Dashboard | Spectrum Infinite CRM',
      m,
      recentLeads: listLeads({ limit: 6 }),
      myTickets: listTickets({ owner: req.session.user.id, limit: 6 }),
      dueTickets: listTickets({ limit: 200 })
        .filter((t) => t.status !== 'delivered' && t.due_at)
        .slice(0, 6),
      activity: q.recentActivity.all(10),
      LEAD_STATUSES, TICKET_STATUSES,
    });
  });

  /* ---------------------------------------------------------------- leads */
  r.get('/leads', (req, res) => {
    const { status, owner, search } = req.query;
    res.render(view('leads'), {
      metaTitle: 'Leads | Spectrum Infinite CRM',
      leads: listLeads({ status, owner, search }),
      filters: { status: status || '', owner: owner || '', search: search || '' },
      LEAD_STATUSES,
    });
  });

  r.get('/leads/:id', (req, res, next) => {
    const lead = q.leadById.get(Number(req.params.id));
    if (!lead) return next();
    res.render(view('lead'), {
      metaTitle: `${lead.name} | Leads | Spectrum Infinite CRM`,
      lead,
      notes: q.notesFor.all('lead', lead.id),
      tickets: listTickets({ limit: 200 }).filter((t) => t.lead_id === lead.id),
      LEAD_STATUSES, JOB_TYPES, PRIORITIES,
    });
  });

  r.post('/leads/:id', requireCsrf, need('leads'), (req, res, next) => {
    const lead = q.leadById.get(Number(req.params.id));
    if (!lead) return next();
    const status = LEAD_STATUSES.includes(req.body.status) ? req.body.status : lead.status;
    const ownerRaw = req.body.owner_id;
    const owner = ownerRaw ? Number(ownerRaw) : null;
    const value = req.can.seeValue ? Math.max(0, Number(req.body.value) || 0) : lead.value;

    q.updateLead.run(status, Number.isFinite(owner) ? owner : null, value, lead.id);
    if (status !== lead.status) {
      log('lead', lead.id, req.session.user.id, 'status_changed', `${lead.status} -> ${status}`);
    } else {
      log('lead', lead.id, req.session.user.id, 'updated', null);
    }
    flash(req, 'ok', 'Lead updated.');
    res.redirect(`/crm/leads/${lead.id}`);
  });

  r.post('/leads/:id/notes', requireCsrf, (req, res, next) => {
    const lead = q.leadById.get(Number(req.params.id));
    if (!lead) return next();
    const body = String(req.body.body || '').trim().slice(0, 4000);
    if (body) {
      q.insertNote.run('lead', lead.id, req.session.user.id, body);
      log('lead', lead.id, req.session.user.id, 'note_added', null);
      flash(req, 'ok', 'Note added.');
    }
    res.redirect(`/crm/leads/${lead.id}`);
  });

  r.post('/leads/:id/delete', requireCsrf, (req, res, next) => {
    if (!req.can.deleteLeads) {
      return res.status(403).render('error', {
        title: 'Not allowed', code: 403,
        message: 'Only an admin can delete a lead.',
      });
    }
    const lead = q.leadById.get(Number(req.params.id));
    if (!lead) return next();
    q.deleteLead.run(lead.id);
    log('lead', lead.id, req.session.user.id, 'deleted', lead.name);
    flash(req, 'ok', `Deleted ${lead.name}.`);
    res.redirect('/crm/leads');
  });

  /* Convert a lead into a job ticket. */
  r.post('/leads/:id/tickets', requireCsrf, need('tickets'), (req, res, next) => {
    const lead = q.leadById.get(Number(req.params.id));
    if (!lead) return next();
    const title = String(req.body.title || '').trim().slice(0, 200);
    if (!title) { flash(req, 'err', 'A ticket needs a title.'); return res.redirect(`/crm/leads/${lead.id}`); }
    const id = createTicket({
      lead_id: lead.id, title,
      job_type: JOB_TYPES.includes(req.body.job_type) ? req.body.job_type : 'Other',
      description: String(req.body.description || '').slice(0, 4000) || lead.message,
      priority: PRIORITIES.includes(req.body.priority) ? req.body.priority : 'normal',
      owner_id: req.body.owner_id ? Number(req.body.owner_id) : null,
      due_at: String(req.body.due_at || '').slice(0, 20) || null,
    }, req.session.user.id);
    flash(req, 'ok', 'Ticket created.');
    res.redirect(`/crm/tickets/${id}`);
  });

  /* -------------------------------------------------------------- tickets */
  r.get('/tickets', (req, res) => {
    const { status, owner, search, mine } = req.query;
    const o = mine ? req.session.user.id : owner;
    res.render(view('tickets'), {
      metaTitle: 'Job tickets | Spectrum Infinite CRM',
      tickets: listTickets({ status, owner: o, search }),
      filters: { status: status || '', owner: o || '', search: search || '', mine: !!mine },
      TICKET_STATUSES, JOB_TYPES, PRIORITIES,
    });
  });

  r.post('/tickets', requireCsrf, need('tickets'), (req, res) => {
    const title = String(req.body.title || '').trim().slice(0, 200);
    if (!title) { flash(req, 'err', 'A ticket needs a title.'); return res.redirect('/crm/tickets'); }
    const id = createTicket({
      title,
      job_type: JOB_TYPES.includes(req.body.job_type) ? req.body.job_type : 'Other',
      description: String(req.body.description || '').slice(0, 4000),
      priority: PRIORITIES.includes(req.body.priority) ? req.body.priority : 'normal',
      owner_id: req.body.owner_id ? Number(req.body.owner_id) : null,
      due_at: String(req.body.due_at || '').slice(0, 20) || null,
      attachment: String(req.body.attachment || '').slice(0, 500) || null,
    }, req.session.user.id);
    flash(req, 'ok', 'Ticket created.');
    res.redirect(`/crm/tickets/${id}`);
  });

  r.get('/tickets/:id', (req, res, next) => {
    const t = q.ticketById.get(Number(req.params.id));
    if (!t) return next();
    res.render(view('ticket'), {
      metaTitle: `${t.ref} ${t.title} | Spectrum Infinite CRM`,
      t,
      lead: t.lead_id ? q.leadById.get(t.lead_id) : null,
      notes: q.notesFor.all('ticket', t.id),
      TICKET_STATUSES, PRIORITIES, JOB_TYPES,
    });
  });

  r.post('/tickets/:id', requireCsrf, need('tickets'), (req, res, next) => {
    const t = q.ticketById.get(Number(req.params.id));
    if (!t) return next();
    const status = TICKET_STATUSES.includes(req.body.status) ? req.body.status : t.status;
    const priority = PRIORITIES.includes(req.body.priority) ? req.body.priority : t.priority;
    const owner = req.body.owner_id ? Number(req.body.owner_id) : null;
    const due = String(req.body.due_at || '').slice(0, 20) || null;
    q.updateTicket.run(status, priority, owner, due, t.id);
    log('ticket', t.id, req.session.user.id,
      status !== t.status ? 'status_changed' : 'updated',
      status !== t.status ? `${t.status} -> ${status}` : null);
    flash(req, 'ok', 'Ticket updated.');
    res.redirect(`/crm/tickets/${t.id}`);
  });

  r.post('/tickets/:id/notes', requireCsrf, (req, res, next) => {
    const t = q.ticketById.get(Number(req.params.id));
    if (!t) return next();
    const body = String(req.body.body || '').trim().slice(0, 4000);
    if (body) {
      q.insertNote.run('ticket', t.id, req.session.user.id, body);
      log('ticket', t.id, req.session.user.id, 'note_added', null);
      flash(req, 'ok', 'Note added.');
    }
    res.redirect(`/crm/tickets/${t.id}`);
  });

  /* ------------------------------------------------------------- pipeline */
  r.get('/pipeline', need('pipeline'), (req, res) => {
    const all = listLeads({ limit: 500 });
    const columns = LEAD_STATUSES.map((s) => ({
      key: s,
      leads: all.filter((l) => l.status === s),
      total: all.filter((l) => l.status === s).reduce((n, l) => n + (l.value || 0), 0),
    }));
    res.render(view('pipeline'), {
      metaTitle: 'Pipeline | Spectrum Infinite CRM',
      columns, LEAD_STATUSES, m: metrics(),
    });
  });

  /* Used by the drag-and-drop board. */
  r.post('/api/leads/:id/status', requireCsrf, need('leads'), (req, res) => {
    const lead = q.leadById.get(Number(req.params.id));
    if (!lead) return res.status(404).json({ ok: false, error: 'No such lead' });
    const status = req.body.status;
    if (!LEAD_STATUSES.includes(status)) {
      return res.status(422).json({ ok: false, error: 'Unknown status' });
    }
    q.updateLead.run(status, lead.owner_id, lead.value, lead.id);
    log('lead', lead.id, req.session.user.id, 'status_changed', `${lead.status} -> ${status}`);
    res.json({ ok: true, status });
  });

  /* ---------------------------------------------------------------- users */
  r.get('/users', need('users'), (req, res) => {
    res.render(view('users'), {
      metaTitle: 'Team | Spectrum Infinite CRM',
      users: q.allUsers.all(), activity: q.recentActivity.all(25),
    });
  });

  r.post('/users', requireCsrf, need('users'), (req, res) => {
    const name = String(req.body.name || '').trim().slice(0, 120);
    const email = String(req.body.email || '').trim().toLowerCase().slice(0, 160);
    const password = String(req.body.password || '');
    const role = ['admin', 'sales', 'designer'].includes(req.body.role) ? req.body.role : 'designer';

    if (name.length < 2 || !/^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(email)) {
      flash(req, 'err', 'Name and a valid email address are required.');
      return res.redirect('/crm/users');
    }
    if (password.length < 10) {
      flash(req, 'err', 'Password must be at least 10 characters.');
      return res.redirect('/crm/users');
    }
    try {
      const info = q.insertUser.run(name, email, bcrypt.hashSync(password, 10), role);
      log('user', Number(info.lastInsertRowid), req.session.user.id, 'user_created', `${email} (${role})`);
      flash(req, 'ok', `${name} added as ${role}.`);
    } catch (e) {
      flash(req, 'err', String(e.message).includes('UNIQUE')
        ? 'That email address already has an account.' : 'Could not create that user.');
    }
    res.redirect('/crm/users');
  });

  r.post('/users/:id/toggle', requireCsrf, need('users'), (req, res) => {
    const id = Number(req.params.id);
    const u = q.userById.get(id);
    if (!u) return res.redirect('/crm/users');
    if (u.id === req.session.user.id) {
      flash(req, 'err', 'You cannot deactivate your own account.');
      return res.redirect('/crm/users');
    }
    const activeAdmins = q.allUsers.all().filter((x) => x.role === 'admin' && x.active).length;
    if (u.role === 'admin' && u.active && activeAdmins <= 1) {
      flash(req, 'err', 'That is the last active admin. Promote someone else first.');
      return res.redirect('/crm/users');
    }
    q.setUserActive.run(u.active ? 0 : 1, u.id);
    log('user', u.id, req.session.user.id, u.active ? 'user_deactivated' : 'user_reactivated', u.email);
    flash(req, 'ok', `${u.name} ${u.active ? 'deactivated' : 'reactivated'}.`);
    res.redirect('/crm/users');
  });

  r.post('/users/:id/role', requireCsrf, need('users'), (req, res) => {
    const u = q.userById.get(Number(req.params.id));
    const role = ['admin', 'sales', 'designer'].includes(req.body.role) ? req.body.role : null;
    if (!u || !role) return res.redirect('/crm/users');
    const activeAdmins = q.allUsers.all().filter((x) => x.role === 'admin' && x.active).length;
    if (u.role === 'admin' && role !== 'admin' && activeAdmins <= 1) {
      flash(req, 'err', 'That is the last admin. Promote someone else first.');
      return res.redirect('/crm/users');
    }
    q.setUserRole.run(role, u.id);
    log('user', u.id, req.session.user.id, 'role_changed', `${u.role} -> ${role}`);
    flash(req, 'ok', `${u.name} is now ${role}.`);
    res.redirect('/crm/users');
  });

  return r;
};
