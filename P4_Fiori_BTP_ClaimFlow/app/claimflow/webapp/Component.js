sap.ui.define(["sap/ui/core/UIComponent", "sap/ui/model/json/JSONModel", "./model/api"], function (UIComponent, JSONModel, api) {
  "use strict";
  return UIComponent.extend("claimflow.app.Component", {
    metadata: { manifest: "json" },
    init: function () {
      UIComponent.prototype.init.apply(this, arguments);
      // "session" model: who is signed in and which roles the backend reports.
      const session = new JSONModel({ id: "", employee: false, reviewer: false, loaded: false });
      this.setModel(session, "session");
      // Controllers wait for this promise before they decide which buttons a user may see.
      this.sessionReady = api.me().then(u => session.setData(Object.assign(u, { loaded: true })))
        .catch(e => session.setProperty("/error", e.message));
      this.getRouter().initialize();
    }
  });
});
