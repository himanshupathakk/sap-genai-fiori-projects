// CAP service implementation: connects the Generative AI layer with the S/4HANA sales order data.
const cds = require('@sap/cds');
const { SELECT, INSERT, UPSERT, UPDATE } = cds.ql;
const ai = require('./lib/ai');
const rules = require('./lib/rules');
const s4 = require('./lib/s4client');

module.exports = class SmartOrderService extends cds.ApplicationService {
  async init() {
    const { Customers, Products, SalesOrders, SalesOrderItems, IntakeLogs } = this.entities;

    const openExposure = async () => {
      const open = await SELECT.from(SalesOrders).columns('customer_CustomerID', 'NetAmount').where({ Status: { in: ['Open', 'In Process'] } });
      const sum = {};
      open.forEach(o => { sum[o.customer_CustomerID] = (sum[o.customer_CustomerID] || 0) + Number(o.NetAmount); });
      return sum;
    };

    // ---- Step 1: GenAI extraction + backend validation -> draft (nothing is created yet)
    this.on('analyzeEmail', async req => {
      const text = String(req.data.text || '').trim();
      if (text.length < 15) return req.reject(400, 'Paste the customer e-mail (at least 15 characters).');
      if (text.length > 5000) return req.reject(400, 'E-mail is too long (maximum 5000 characters).');
      const [customers, products] = await Promise.all([SELECT.from(Customers), SELECT.from(Products)]);
      const extracted = await ai.extractOrder(text, customers, products);
      const draft = rules.enrichDraft(extracted, customers, products, await openExposure());
      const logID = cds.utils.uuid();
      await INSERT.into(IntakeLogs).entries({ ID: logID, EmailText: text, ExtractedJSON: JSON.stringify(extracted), Confidence: draft.confidence, Mode: extracted.mode, Result: 'Draft', Message: (draft.errors.join(' ') || 'Draft ready for review').slice(0, 500) });
      return { logID, mode: extracted.mode, ...draft };
    });

    // ---- Step 2: human-approved draft -> sales order (rules are checked AGAIN on the server)
    this.on('createSalesOrder', async req => {
      let input;
      try { input = JSON.parse(req.data.draft); } catch { return req.reject(400, 'Draft must be valid JSON.'); }
      const [customers, products] = await Promise.all([SELECT.from(Customers), SELECT.from(Products)]);
      const draft = rules.enrichDraft({ ...input, confidence: input.confidence ?? 100 }, customers, products, await openExposure());
      if (draft.errors.length) {
        if (req.data.logID) await UPDATE(IntakeLogs).set({ Result: 'Rejected', Message: draft.errors.join(' ').slice(0, 500) }).where({ ID: req.data.logID });
        return req.reject(400, draft.errors.join(' '));
      }
      const numbers = (await SELECT.from(SalesOrders).columns('SalesOrder')).map(r => r.SalesOrder);
      const SalesOrder = rules.nextSalesOrderNumber(numbers);
      await INSERT.into(SalesOrders).entries({
        SalesOrder, customer_CustomerID: draft.customerID, OrderDate: new Date().toISOString().slice(0, 10),
        RequestedDeliveryDate: draft.requestedDate || rules.addDays(14), NetAmount: draft.netAmount, Currency: 'EUR',
        Status: 'Open', Source: 'AI Email', AIConfidence: draft.confidence
      });
      await INSERT.into(SalesOrderItems).entries(draft.items.map((i, n) => ({ parent_SalesOrder: SalesOrder, ItemNo: (n + 1) * 10, product_Product: i.product, Quantity: i.quantity, NetPrice: i.unitPrice, Amount: i.amount })));
      for (const i of draft.items) {   // reserve stock (never below zero)
        const p = products.find(x => x.Product === i.product);
        await UPDATE(Products).set({ Stock: Math.max(0, p.Stock - i.quantity) }).where({ Product: i.product });
      }
      if (req.data.logID) await UPDATE(IntakeLogs).set({ Result: 'Created', SalesOrder, Message: 'Sales order created after human review' }).where({ ID: req.data.logID });
      return SELECT.one.from(SalesOrders).where({ SalesOrder });
    });

    // ---- GenAI management summary
    this.on('salesInsights', async () => {
      const [orders, items, customers, products] = await Promise.all([SELECT.from(SalesOrders), SELECT.from(SalesOrderItems), SELECT.from(Customers), SELECT.from(Products)]);
      orders.forEach(o => { o.items = items.filter(i => i.parent_SalesOrder === o.SalesOrder); });
      return ai.insights(rules.kpis(orders, customers, products));
    });

    // ---- Optional live read from SAP S/4HANA Cloud sandbox
    this.on('syncFromS4', async req => {
      try {
        const rows = await s4.readSalesOrders(30);
        const customers = await SELECT.from(Customers);
        for (const r of rows) {
          if (!customers.find(c => c.CustomerID === r.soldToParty)) {
            await UPSERT.into(Customers).entries({ CustomerID: r.soldToParty, Name: 'S/4 customer ' + r.soldToParty, City: '', Country: '', CreditLimit: 100000 });
            customers.push({ CustomerID: r.soldToParty });
          }
          await UPSERT.into(SalesOrders).entries({ SalesOrder: r.SalesOrder, customer_CustomerID: r.soldToParty, OrderDate: r.OrderDate, RequestedDeliveryDate: r.RequestedDeliveryDate, NetAmount: r.NetAmount, Currency: r.Currency, Status: r.Status, Source: 'S/4HANA' });
        }
        return `${rows.length} sales orders read from SAP S/4HANA and stored.`;
      } catch (e) { return req.reject(502, 'S/4HANA not reachable: ' + e.message); }
    });

    return super.init();
  }
};
