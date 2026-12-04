sap.ui.define([], function () {
  "use strict";
  return {
    state: s => ({ Draft: "None", Submitted: "Information", Approved: "Success", Rejected: "Error" }[s] || "None"),
    icon: s => ({ Draft: "sap-icon://edit", Submitted: "sap-icon://paper-plane", Approved: "sap-icon://accept", Rejected: "sap-icon://decline" }[s] || ""),
    date: v => v ? String(v).slice(0, 10) : "–",
    count: items => (items || []).length + " item(s)"
  };
});
