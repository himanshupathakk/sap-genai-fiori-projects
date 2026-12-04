// SAP S/4HANA connector for API_SALES_ORDER_SRV (OData V2).
// Uses the SAP Business Accelerator Hub sandbox when S4_API_KEY is set
// (https://api.sap.com/api/API_SALES_ORDER_SRV). The sandbox is for reading;
// a real S/4HANA tenant would be reached through a BTP destination instead (see README).
"use strict";
const BASE = process.env.S4_BASE_URL || "https://sandbox.api.sap.com/s4hanacloud/sap/opu/odata/sap/API_SALES_ORDER_SRV";
const STATUS = { A: "Open", B: "In Process", C: "Delivered" };

function odataDate(v) { // "/Date(1700000000000)/" -> "2023-11-14"
  const m = /\/Date\((\d+)/.exec(v || "");
  return m ? new Date(Number(m[1])).toISOString().slice(0, 10) : null;
}

async function readSalesOrders(top = 30) {
  if (!process.env.S4_API_KEY) throw new Error("Set S4_API_KEY (api.sap.com → Settings → Show API Key) to read from S/4HANA.");
  const url = `${BASE}/A_SalesOrder?$top=${top}&$orderby=SalesOrder desc&$expand=to_Item&$format=json`;
  const res = await fetch(url, { headers: { APIKey: process.env.S4_API_KEY, Accept: "application/json" } });
  if (!res.ok) throw new Error(`S/4HANA returned HTTP ${res.status}`);
  const rows = (await res.json()).d.results;
  return rows.map(r => ({
    SalesOrder: String(r.SalesOrder).slice(-10),
    soldToParty: r.SoldToParty,
    OrderDate: odataDate(r.SalesOrderDate),
    RequestedDeliveryDate: odataDate(r.RequestedDeliveryDate),
    NetAmount: Number(r.TotalNetAmount),
    Currency: r.TransactionCurrency,
    Status: STATUS[r.OverallSDProcessStatus] || "Open",
    items: (r.to_Item?.results || []).map(i => ({ ItemNo: Number(i.SalesOrderItem), material: i.Material, Quantity: Number(i.RequestedQuantity), Amount: Number(i.NetAmount) }))
  }));
}

module.exports = { readSalesOrders, odataDate };
