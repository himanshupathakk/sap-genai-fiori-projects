const cds = require('@sap/cds');
const { SELECT, INSERT, UPDATE } = cds.ql;
const rules = require('./lib/rules');
const ai = require('./lib/ai');

module.exports = class StockService extends cds.ApplicationService {
  async init() {
    const { Materials, StockLevels, Plants, ReplenishmentRequests } = this.entities;
    const keyOf = req => { const p = req.params[0]; return typeof p === 'object' ? p.Material : p; };

    // Bound action: create a replenishment request (business rules enforced in the backend)
    this.on('requestReplenishment', Materials, async req => {
      const Material = keyOf(req);
      const m = await SELECT.one.from(Materials).where({ Material });
      const plants = await SELECT.from(Plants);
      const open = await SELECT.from(ReplenishmentRequests).where({ material_Material: Material });
      const input = { plant: req.data.plant, quantity: req.data.quantity, reason: req.data.reason };
      const errors = rules.validateRequest(m, input, plants, open);
      if (errors.length) return req.reject(400, errors.join(' '));
      const ID = cds.utils.uuid();
      await INSERT.into(ReplenishmentRequests).entries({ ID, material_Material: Material, plant_Plant: input.plant, Quantity: input.quantity, Reason: input.reason || 'Below reorder point', Status: 'Requested' });
      req.info(`Replenishment of ${input.quantity} ${m.BaseUnit} requested for plant ${input.plant}.`);
      return SELECT.one.from(ReplenishmentRequests).where({ ID });
    });

    // Bound action: Generative AI recommendation stored on the material
    this.on('generateAIAdvice', Materials, async req => {
      const Material = keyOf(req);
      const m = await SELECT.one.from(Materials).where({ Material });
      if (!m) return req.reject(404, 'Material not found.');
      const levels = await SELECT.from(StockLevels).where({ material_Material: Material });
      const text = await ai.advice(m, levels);
      await UPDATE(Materials).set({ AIAdvice: text }).where({ Material });
      return SELECT.one.from(Materials).where({ Material });
    });

    return super.init();
  }
};
