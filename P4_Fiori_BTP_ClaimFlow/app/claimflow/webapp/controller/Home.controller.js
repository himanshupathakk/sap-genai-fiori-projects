sap.ui.define([
  "sap/ui/core/mvc/Controller", "sap/ui/model/json/JSONModel", "../model/api", "../model/formatter"
], function (Controller, JSONModel, api, formatter) {
  "use strict";
  return Controller.extend("claimflow.app.controller.Home", {
    fmt: formatter,
    onInit: function () {
      this.getView().setModel(new JSONModel({ busy: false, all: [], visible: [], status: "All", query: "", message: "", messageType: "Information", kpi: {} }), "home");
      this.getOwnerComponent().getRouter().getRoute("home").attachPatternMatched(this.onRefresh, this);
    },
    onRefresh: async function () {
      const m = this.getView().getModel("home");
      if (m.getProperty("/busy")) return;
      m.setProperty("/busy", true);
      try {
        const claims = (await api.listClaims()).map(c => Object.assign(c, { total: Number(c.total), items: (c.items || []).map(i => Object.assign(i, { amount: Number(i.amount) })) }));
        m.setProperty("/all", claims);
        m.setProperty("/message", claims.length + " claim(s) loaded from the service. Employees see their own claims; reviewers see all.");
        m.setProperty("/messageType", "Information");
        this._kpis(claims); this.applyFilter(); this.drawCharts();
      } catch (e) {
        m.setProperty("/message", "Could not load claims: " + e.message + " Use the refresh button to retry.");
        m.setProperty("/messageType", "Error");
      } finally { m.setProperty("/busy", false); }
    },
    _kpis: function (c) {
      const sum = arr => arr.reduce((a, x) => a + x.total, 0);
      const by = s => c.filter(x => x.status === s);
      const decided = by("Approved").length + by("Rejected").length;
      this.getView().getModel("home").setProperty("/kpi", {
        drafts: String(by("Draft").length), submitted: String(by("Submitted").length),
        approvedAmount: (sum(by("Approved")) / 1000).toFixed(1),
        approvalRate: decided ? String(Math.round(by("Approved").length / decided * 100)) : "0"
      });
    },
    applyFilter: function () {
      const m = this.getView().getModel("home"), s = m.getProperty("/status"), q = (m.getProperty("/query") || "").toLowerCase();
      m.setProperty("/visible", m.getProperty("/all").filter(c => (s === "All" || c.status === s) &&
        (!q || [c.title, c.createdBy, c.costCenter].some(v => String(v || "").toLowerCase().includes(q)))));
    },
    onSearch: function (e) { this.getView().getModel("home").setProperty("/query", e.getParameter("newValue")); this.applyFilter(); },
    onTile: function (e) { this.getView().getModel("home").setProperty("/status", e.getSource().data("status")); this.applyFilter(); },
    drawCharts: function () {
      if (!window.MiniCharts) return;
      const claims = this.getView().getModel("home").getProperty("/all") || [];
      const dom = id => { const c = this.byId(id); return c && c.getDomRef(); };
      const S = MiniCharts.STATUS, count = {};
      claims.forEach(c => count[c.status] = (count[c.status] || 0) + 1);
      if (dom("chartStatus")) MiniCharts.donut(dom("chartStatus"), [
        { label: "Draft", value: count.Draft || 0, color: "#8a8a85" }, { label: "Submitted", value: count.Submitted || 0, color: "#2a78d6" },
        { label: "Approved", value: count.Approved || 0, color: S.good }, { label: "Rejected", value: count.Rejected || 0, color: S.critical }
      ].filter(d => d.value), { center: "claims", size: 190 });
      const cat = {}; claims.forEach(c => c.items.forEach(i => cat[i.category] = (cat[i.category] || 0) + i.amount));
      const eur = v => Number(v).toLocaleString("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
      if (dom("chartCategory")) MiniCharts.bar(dom("chartCategory"), Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value })), { format: eur, labelWidth: 100 });
      const mon = {}; claims.forEach(c => { const k = String(c.createdAt).slice(0, 7); mon[k] = (mon[k] || 0) + c.total; });
      const keys = Object.keys(mon).sort();
      if (dom("chartMonth") && keys.length) MiniCharts.bar(dom("chartMonth"), keys.map(k => ({ label: new Date(k + "-01").toLocaleString("en", { month: "short" }), value: mon[k] })), { horizontal: false, singleColor: true, format: eur, axisFormat: v => (v / 1000).toFixed(1) + "k", height: 210 });
    },
    onOpen: function (e) {
      const id = e.getSource().getBindingContext("home").getProperty("ID");
      this.getOwnerComponent().getRouter().navTo("claim", { claimId: id });
    },
    onNew: function () { this.getOwnerComponent().getRouter().navTo("claim", { claimId: "new" }); }
  });
});
