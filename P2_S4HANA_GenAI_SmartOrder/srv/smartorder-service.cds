using { smartorder as db } from '../db/schema';

@path: 'smartorder'
service SmartOrderService {
  @readonly entity Customers       as projection on db.Customers;
  @readonly entity Products        as projection on db.Products;
  @readonly entity SalesOrders     as projection on db.SalesOrders;
  @readonly entity SalesOrderItems as projection on db.SalesOrderItems;
  @readonly entity IntakeLogs      as projection on db.IntakeLogs;

  type DraftItem {
    product     : String;
    description : String;
    quantity    : Integer;
    unitPrice   : Decimal(15, 2);
    amount      : Decimal(15, 2);
    stock       : Integer;
    status      : String;
  }
  type Draft {
    logID         : UUID;
    customerID    : String;
    customerName  : String;
    requestedDate : Date;
    items         : many DraftItem;
    netAmount     : Decimal(15, 2);
    confidence    : Integer;
    warnings      : many String;
    errors        : many String;
    mode          : String;
  }

  // Step 1: Generative AI reads a free-text customer e-mail and proposes a sales order draft.
  action analyzeEmail(text : LargeString)                    returns Draft;
  // Step 2: a person reviews the draft; the backend re-validates and creates the S/4HANA sales order.
  action createSalesOrder(logID : UUID, draft : LargeString) returns SalesOrders;
  // Generative AI summary of the sales KPIs for the sales manager.
  action salesInsights()                                     returns String;
  // Optional: read live sales orders from the SAP S/4HANA Cloud sandbox (needs S4_API_KEY).
  action syncFromS4()                                        returns String;
}
