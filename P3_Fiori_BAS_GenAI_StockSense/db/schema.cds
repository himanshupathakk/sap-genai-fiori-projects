// StockSense data model – mirrors SAP S/4HANA product master (API_PRODUCT_SRV) and
// material stock (API_MATERIAL_STOCK_SRV, A_MatlStkInAcctMod) per plant.
using { cuid, managed } from '@sap/cds/common';
namespace stocksense;

entity Plants {
  key Plant : String(4);
      Name  : String(40);
      City  : String(40);
}

entity Materials {
  key Material      : String(18);
      Description   : String(60);
      MaterialGroup : String(30);
      BaseUnit      : String(3);
      UnitPrice     : Decimal(15, 2);
      ReorderPoint  : Integer;
      SafetyStock   : Integer;
      Supplier      : String(60);
      LeadTimeDays  : Integer;
      DailyUsage    : Integer;
      StockQty      : Integer;
      CoverageDays  : Decimal(9, 1);
      CoveragePct   : Integer;           // coverage vs. 2 x lead time, for the radial micro chart
      StockStatus   : String(10);        // OK, Low, Critical
      Criticality   : Integer;           // 3 green, 2 yellow, 1 red (Fiori criticality)
      StockValue    : Decimal(15, 2);
      AIAdvice      : LargeString;       // filled by Generative AI on request
      stock         : Composition of many StockLevels on stock.material = $self;
      requests      : Composition of many ReplenishmentRequests on requests.material = $self;
}

entity StockLevels {
  key material   : Association to Materials;
  key plant      : Association to Plants;
      Quantity   : Integer;
      DailyUsage : Integer;
}

entity ReplenishmentRequests : cuid, managed {
  material : Association to Materials;
  plant    : Association to Plants;
  Quantity : Integer;
  Reason   : String(200);
  Status   : String(12) default 'Requested'; // Requested, Approved, Rejected
}
