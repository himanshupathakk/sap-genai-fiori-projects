sap.ui.define([
  "sap/ui/core/mvc/Controller", "sap/ui/model/json/JSONModel", "sap/m/MessageBox", "sap/m/MessageToast",
  "sap/m/Dialog", "sap/m/TextArea", "sap/m/Button", "../model/api", "../model/formatter"
], function (Controller, JSONModel, MessageBox, MessageToast, Dialog, TextArea, Button, api, formatter) {
  "use strict";
  const CATEGORIES = ["Travel", "Hotel", "Meals", "Equipment", "Training", "Other"];
  const today = () => new Date().toISOString().slice(0, 10);
  const blank = () => ({ title: "", costCenter: "", justification: "", status: "Draft", items: [{ category: "Travel", expenseDate: today(), description: "", amount: "" }] });

  return Controller.extend("claimflow.app.controller.Claim", {
    fmt: formatter,
    onInit: function () {
      this.getView().setModel(new JSONModel({ busy: false, loaded: false, categories: CATEGORIES, item: {} }), "claim");
      this.getOwnerComponent().getRouter().getRoute("claim").attachPatternMatched(this._matched, this);
    },
    _model: function () { return this.getView().getModel("claim"); },
    _matched: async function (e) { this._id = e.getParameter("arguments").claimId; await this.getOwnerComponent().sessionReady; this.onReload(); },

    // Load the stored record (the "accepted service data"). Unsaved browser edits are discarded.
    onReload: async function () {
      const m = this._model(), token = (this._token || 0) + 1; this._token = token;
      m.setData({ busy: true, loaded: false, categories: CATEGORIES, item: {}, message: "", dirty: false });
      if (this._id === "new") {
        m.setProperty("/item", blank()); m.setProperty("/isNew", true); m.setProperty("/loaded", true); m.setProperty("/busy", false);
        this._flags(); return;
      }
      try {
        const item = await api.getClaim(this._id);
        if (token !== this._token) return;
        item.items = (item.items || []).map(i => Object.assign(i, { amount: Number(i.amount) }));
        m.setProperty("/item", item); m.setProperty("/isNew", false); m.setProperty("/loaded", true);
      } catch (err) {
        if (token !== this._token) return;
        m.setProperty("/message", err.status === 404 ? "This claim does not exist or you are not allowed to see it. Go back to the list." : err.message);
        m.setProperty("/messageType", "Error");
      } finally { if (token === this._token) { m.setProperty("/busy", false); this._flags(); } }
    },
    _flags: function () {
      const m = this._model(), s = this.getOwnerComponent().getModel("session").getData(), it = m.getProperty("/item") || {};
      const owner = m.getProperty("/isNew") || it.createdBy === s.id;
      const draft = (it.status || "Draft") === "Draft";
      m.setProperty("/editable", !!(m.getProperty("/loaded") && owner && draft && s.employee));
      m.setProperty("/canSubmit", !!(!m.getProperty("/isNew") && owner && draft && m.getProperty("/loaded")));
      m.setProperty("/canDelete", !!(!m.getProperty("/isNew") && owner && draft && m.getProperty("/loaded")));
      m.setProperty("/canDecide", !!(s.reviewer && it.status === "Submitted" && it.createdBy !== s.id));
      this._total();
    },
    _total: function () {
      const items = this._model().getProperty("/item/items") || [];
      this._model().setProperty("/localTotal", items.reduce((a, i) => a + (Number(i.amount) > 0 ? Number(i.amount) : 0), 0).toFixed(2));
      this.drawChart();
    },
    drawChart: function () {
      const dom = this.byId("chartItems") && this.byId("chartItems").getDomRef();
      if (!dom || !window.MiniCharts) return;
      const cat = {}; (this._model().getProperty("/item/items") || []).forEach(i => { const v = Number(i.amount) || 0; if (v > 0) cat[i.category] = (cat[i.category] || 0) + v; });
      const data = Object.entries(cat).map(([label, value]) => ({ label, value }));
      if (!data.length) { dom.innerHTML = "<div style='color:#556b82;padding:2rem 0;text-align:center'>Add items to see the breakdown.</div>"; return; }
      MiniCharts.donut(dom, data, { size: 170, center: "EUR", centerValue: Math.round(data.reduce((a, d) => a + d.value, 0)), format: v => v.toFixed(2) + " €" });
    },
    onChange: function () { this._model().setProperty("/dirty", true); this._total(); },
    onAddItem: function () {
      const items = this._model().getProperty("/item/items").concat([{ category: "Travel", expenseDate: today(), description: "", amount: "" }]);
      this._model().setProperty("/item/items", items); this.onChange();
    },
    onRemoveItem: function (e) {
      const path = e.getSource().getBindingContext("claim").getPath(), idx = Number(path.split("/").pop());
      const items = this._model().getProperty("/item/items").slice(); items.splice(idx, 1);
      this._model().setProperty("/item/items", items); this.onChange();
    },
    _payload: function () {
      const it = this._model().getProperty("/item");
      return { title: it.title, costCenter: it.costCenter, justification: it.justification || "",
        items: (it.items || []).map(i => Object.assign(i.ID ? { ID: i.ID } : {}, { category: i.category, expenseDate: i.expenseDate, description: i.description, amount: Number(i.amount) })) };
    },
    onSave: async function () {
      const m = this._model(); if (m.getProperty("/busy")) return;
      const p = this._payload();
      // Quick client checks for fast feedback. The server checks everything again.
      if ((p.title || "").trim().length < 5) return MessageBox.error("Enter a title with at least 5 characters.");
      if (!/^CC-\d{4}$/i.test((p.costCenter || "").trim())) return MessageBox.error("Cost center must look like CC-1234.");
      m.setProperty("/busy", true);
      try {
        const saved = m.getProperty("/isNew") ? await api.createClaim(p) : await api.updateClaim(this._model().getProperty("/item/ID"), p);
        MessageToast.show("Draft saved by the service (total " + Number(saved.total).toFixed(2) + " EUR).");
        if (m.getProperty("/isNew")) { this.getOwnerComponent().getRouter().navTo("claim", { claimId: saved.ID }, true); }
        else { m.setProperty("/busy", false); await this.onReload(); }
      } catch (err) {
        // Input stays in the form so the user can correct it and retry.
        MessageBox.error(err.message + (err.status ? "" : " Network problem: reload the list before retrying – the server may have saved it."));
      } finally { m.setProperty("/busy", false); }
    },
    onSubmit: async function () {
      const m = this._model(); if (m.getProperty("/busy")) return;
      m.setProperty("/busy", true);
      try { const r = await api.submitClaim(m.getProperty("/item/ID")); MessageToast.show("Claim submitted for review (" + r.status + ")."); m.setProperty("/busy", false); await this.onReload(); }
      catch (err) { MessageBox.error(err.message); }
      finally { m.setProperty("/busy", false); }
    },
    _decide: async function (decision, reason) {
      const m = this._model(); m.setProperty("/busy", true);
      try { const r = await api.decideClaim(m.getProperty("/item/ID"), decision, reason); MessageToast.show("Claim " + r.status + "."); m.setProperty("/busy", false); await this.onReload(); }
      catch (err) { MessageBox.error(err.message); }
      finally { m.setProperty("/busy", false); }
    },
    onApprove: function () { this._decide("Approved", ""); },
    onReject: function () {
      const area = new TextArea({ width: "100%", rows: 3, placeholder: "Reason (shown to the employee, min. 5 characters)" });
      const dialog = new Dialog({ title: "Reject claim", content: [area], contentWidth: "28rem",
        beginButton: new Button({ text: "Reject", type: "Reject", press: () => { dialog.close(); this._decide("Rejected", area.getValue()); } }),
        endButton: new Button({ text: "Cancel", press: () => dialog.close() }), afterClose: () => dialog.destroy() });
      dialog.addStyleClass("sapUiContentPadding"); this.getView().addDependent(dialog); dialog.open();
    },
    onDelete: function () {
      MessageBox.confirm("Delete this draft claim?", { onClose: async a => {
        if (a !== MessageBox.Action.OK) return;
        try { await api.deleteClaim(this._model().getProperty("/item/ID")); MessageToast.show("Draft deleted."); this.onBack(); }
        catch (err) { MessageBox.error(err.message); }
      } });
    },
    onBack: function () {
      const go = () => this.getOwnerComponent().getRouter().navTo("home", {}, true);
      if (this._model().getProperty("/dirty") && this._model().getProperty("/editable"))
        MessageBox.confirm("Leave without saving? Unsaved edits are only in your browser.", { onClose: a => a === MessageBox.Action.OK && go() });
      else go();
    }
  });
});
