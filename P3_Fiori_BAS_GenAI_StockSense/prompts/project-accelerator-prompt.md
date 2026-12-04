In this application, inventory planners of a bicycle manufacturer monitor the stock health of materials
across plants and request replenishment before materials run out. Data follows SAP S/4HANA product master
(API_PRODUCT_SRV) and material stock (API_MATERIAL_STOCK_SRV).

Application Title: StockSense – Inventory Health

Entities:
* Plants: Plant (4 characters, key), Name, City
* Materials: Material (key), Description, MaterialGroup (Raw material, Semi-finished, Packaging, Spare part), BaseUnit,
  UnitPrice, ReorderPoint, SafetyStock, Supplier, LeadTimeDays, DailyUsage, StockQty, CoverageDays, CoveragePct,
  StockStatus (OK, Low, Critical), Criticality, StockValue, AIAdvice (long text)
* StockLevels: Material + Plant (keys), Quantity, DailyUsage
* ReplenishmentRequests: ID, Material, Plant, Quantity, Reason, Status (Requested, Approved, Rejected), created by/at

Search Fields (Default): Material Group, Stock Status, Supplier

Table Columns: Material, Description, Material Group, Coverage (radial micro chart), Stock vs Reorder Point
(progress indicator), Stock Status (with criticality colour and icon), Stock Value, Supplier

Functionality:
* List report with filters and Excel export; click a row to open an object page.
* Object page header with coverage radial chart, stock progress indicator, coverage days and stock value.
* Object page sections: General, Planning, AI Recommendation, Stock per Plant (table), Replenishment Requests (table).
* Action "Request Replenishment" with parameters Plant, Quantity, Reason.
* Action "AI Recommendation" that fills the AIAdvice field.
* Generate sample data: 3 plants (Hamburg, Munich, Leipzig), 15 materials, stock for each plant; some materials
  below safety stock (Critical) and below reorder point (Low).
