const cds = require('@sap/cds');
const { validateClaim, canSubmit } = require('./rules');
const { SELECT, UPDATE } = cds.ql;

const LOCKED = ['status', 'total', 'currency', 'submittedAt', 'decidedBy', 'decidedAt', 'decisionReason'];

module.exports = class ClaimService extends cds.ApplicationService {
  async init() {
    const { Claims, ClaimItems } = this.entities;
    const isReviewer = req => req.user.is('Reviewer');
    const load = async ID => {
      const claim = await SELECT.one.from(Claims).where({ ID });
      if (claim) claim.items = await SELECT.from(ClaimItems).where({ parent_ID: ID });
      return claim;
    };

    // Ownership: employees only ever read their own claims; reviewers read all.
    this.before('READ', Claims, req => { if (!isReviewer(req)) req.query.where({ createdBy: req.user.id }); });
    this.before('READ', ClaimItems, req => { if (!isReviewer(req)) req.reject(403, 'Read items through their claim.'); });

    this.before('CREATE', Claims, req => {
      if (!req.user.is('Employee')) return req.reject(403, 'Only employees can create claims.');
      // Defaults (status Draft, total 0) may already be filled in; anything else is a manipulation attempt.
      if (req.data.status && req.data.status !== 'Draft') return req.reject(400, 'New claims must start as Draft.');
      for (const k of ['submittedAt', 'decidedBy', 'decidedAt', 'decisionReason']) if (req.data[k]) return req.reject(400, `Field ${k} is set by the system.`);
      const { errors, data } = validateClaim(req.data);
      if (errors.length) return req.reject(400, errors.join(' '));
      Object.assign(req.data, data, { status: 'Draft', currency: 'EUR' });
    });

    this.before('UPDATE', Claims, async req => {
      const existing = await load(req.data.ID);
      if (!existing) return req.reject(404, 'Claim not found.');
      if (existing.createdBy !== req.user.id) return req.reject(403, 'You can only change your own claims.');
      if (existing.status !== 'Draft') return req.reject(409, `Claim is ${existing.status}; only drafts can be changed.`);
      for (const k of LOCKED) if (req.data[k] !== undefined && k !== 'currency') return req.reject(400, `Field ${k} is controlled by the workflow.`);
      const merged = { ...existing, ...req.data, items: req.data.items ?? existing.items };
      const { errors, data } = validateClaim(merged);
      if (errors.length) return req.reject(400, errors.join(' '));
      Object.assign(req.data, { title: data.title, costCenter: data.costCenter, justification: data.justification, total: data.total });
      if (req.data.items) req.data.items = data.items;
    });

    this.before('DELETE', Claims, async req => {
      const existing = await SELECT.one.from(Claims).where({ ID: req.data.ID });
      if (!existing) return req.reject(404, 'Claim not found.');
      if (existing.createdBy !== req.user.id) return req.reject(403, 'You can only delete your own claims.');
      if (existing.status !== 'Draft') return req.reject(409, 'Only drafts can be deleted; submitted claims keep their history.');
    });

    this.on('me', req => ({ id: req.user.id, employee: req.user.is('Employee'), reviewer: isReviewer(req) }));

    this.on('submitClaim', async req => {
      const claim = await load(req.data.ID);
      if (!claim) return req.reject(404, 'Claim not found.');
      if (claim.createdBy !== req.user.id) return req.reject(403, 'You can only submit your own claims.');
      if (claim.status !== 'Draft') return req.reject(409, `Claim is already ${claim.status}.`);
      const errors = canSubmit(claim);
      if (errors.length) return req.reject(400, errors.join(' '));
      // Conditional update: a second, parallel submit cannot change the state twice.
      const n = await UPDATE(Claims).set({ status: 'Submitted', submittedAt: new Date().toISOString() }).where({ ID: claim.ID, status: 'Draft' });
      if (n !== 1) return req.reject(409, 'Claim changed meanwhile. Reload and try again.');
      return SELECT.one.from(Claims).where({ ID: claim.ID });
    });

    this.on('decideClaim', async req => {
      if (!isReviewer(req)) return req.reject(403, 'Only reviewers can decide claims.');
      const { ID, decision } = req.data;
      const reason = typeof req.data.reason === 'string' ? req.data.reason.trim() : '';
      if (!['Approved', 'Rejected'].includes(decision)) return req.reject(400, 'Decision must be Approved or Rejected.');
      if (decision === 'Rejected' && reason.length < 5) return req.reject(400, 'A rejection needs a reason (min. 5 characters).');
      const claim = await SELECT.one.from(Claims).where({ ID });
      if (!claim) return req.reject(404, 'Claim not found.');
      if (claim.createdBy === req.user.id) return req.reject(403, 'You cannot review your own claim (four-eyes principle).');
      if (claim.status !== 'Submitted') return req.reject(409, `Claim is ${claim.status}; only submitted claims can be decided.`);
      const n = await UPDATE(Claims).set({ status: decision, decisionReason: reason || 'Approved within policy', decidedBy: req.user.id, decidedAt: new Date().toISOString() })
        .where({ ID, status: 'Submitted' });
      if (n !== 1) return req.reject(409, 'Another reviewer decided this claim meanwhile. Reload.');
      return SELECT.one.from(Claims).where({ ID });
    });

    return super.init();
  }
};
