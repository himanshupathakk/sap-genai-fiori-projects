using StockService as service from '../../srv/stock-service';

// ---------- Labels ----------
annotate service.Materials with {
  Material      @title: 'Material';
  Description   @title: 'Description';
  MaterialGroup @title: 'Material Group';
  BaseUnit      @title: 'Unit';
  UnitPrice     @title: 'Unit Price (EUR)';
  ReorderPoint  @title: 'Reorder Point';
  SafetyStock   @title: 'Safety Stock';
  Supplier      @title: 'Supplier';
  LeadTimeDays  @title: 'Lead Time (days)';
  DailyUsage    @title: 'Daily Usage';
  StockQty      @title: 'Stock Quantity';
  CoverageDays  @title: 'Coverage (days)';
  CoveragePct   @title: 'Coverage';
  StockStatus   @title: 'Stock Status';
  StockValue    @title: 'Stock Value (EUR)';
  AIAdvice      @title: 'AI Recommendation' @UI.MultiLineText;
  Criticality   @UI.Hidden;
};

annotate service.Materials with @(
  UI.HeaderInfo: {
    TypeName: 'Material', TypeNamePlural: 'Materials',
    Title: { Value: Description }, Description: { Value: Material }
  },
  UI.SelectionFields: [ MaterialGroup, StockStatus, Supplier ],

  // Data points used for micro charts and KPIs
  UI.DataPoint #coverage: { Value: CoveragePct, TargetValue: 100, Title: 'Coverage', Criticality: Criticality },
  UI.DataPoint #stockProgress: { Value: StockQty, TargetValue: ReorderPoint, Visualization: #Progress, Title: 'Stock vs reorder point', Criticality: Criticality },
  UI.DataPoint #stockValue: { Value: StockValue, Title: 'Stock Value (EUR)' },
  UI.DataPoint #coverageDays: { Value: CoverageDays, Title: 'Coverage (days)', Criticality: Criticality },
  UI.Chart #coverageRadial: {
    ChartType: #Donut, Title: 'Coverage',
    Measures: [ CoveragePct ],
    MeasureAttributes: [{ Measure: CoveragePct, Role: #Axis1, DataPoint: '@UI.DataPoint#coverage' }]
  },

  UI.LineItem: [
    { $Type: 'UI.DataFieldForAction', Action: 'StockService.requestReplenishment', Label: 'Request Replenishment' },
    { $Type: 'UI.DataFieldForAction', Action: 'StockService.generateAIAdvice', Label: 'AI Recommendation' },
    { Value: Material },
    { Value: Description },
    { Value: MaterialGroup },
    { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.Chart#coverageRadial', Label: 'Coverage' },
    { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#stockProgress', Label: 'Stock vs Reorder Point' },
    { Value: StockStatus, Criticality: Criticality, CriticalityRepresentation: #WithIcon },
    { Value: StockValue },
    { Value: Supplier }
  ],

  UI.HeaderFacets: [
    { $Type: 'UI.ReferenceFacet', Target: '@UI.Chart#coverageRadial', Label: 'Coverage' },
    { $Type: 'UI.ReferenceFacet', Target: '@UI.DataPoint#stockProgress' },
    { $Type: 'UI.ReferenceFacet', Target: '@UI.DataPoint#coverageDays' },
    { $Type: 'UI.ReferenceFacet', Target: '@UI.DataPoint#stockValue' }
  ],
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'StockService.requestReplenishment', Label: 'Request Replenishment' },
    { $Type: 'UI.DataFieldForAction', Action: 'StockService.generateAIAdvice', Label: 'AI Recommendation' }
  ],
  UI.FieldGroup #General: { Data: [
    { Value: MaterialGroup }, { Value: BaseUnit }, { Value: UnitPrice }, { Value: Supplier }, { Value: LeadTimeDays }
  ]},
  UI.FieldGroup #Planning: { Data: [
    { Value: StockQty }, { Value: ReorderPoint }, { Value: SafetyStock }, { Value: DailyUsage },
    { Value: StockStatus, Criticality: Criticality, CriticalityRepresentation: #WithIcon }
  ]},
  UI.FieldGroup #AI: { Data: [ { Value: AIAdvice } ] },
  UI.Facets: [
    { $Type: 'UI.CollectionFacet', ID: 'overview', Label: 'Overview', Facets: [
      { $Type: 'UI.ReferenceFacet', Label: 'General', Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', Label: 'Planning', Target: '@UI.FieldGroup#Planning' }
    ]},
    { $Type: 'UI.ReferenceFacet', Label: 'AI Recommendation', Target: '@UI.FieldGroup#AI' },
    { $Type: 'UI.ReferenceFacet', Label: 'Stock per Plant', Target: 'stock/@UI.LineItem' },
    { $Type: 'UI.ReferenceFacet', Label: 'Replenishment Requests', Target: 'requests/@UI.LineItem' }
  ]
);

annotate service.StockLevels with {
  plant    @title: 'Plant' @Common.Text: plant.Name @Common.TextArrangement: #TextFirst;
  Quantity @title: 'Quantity';
  DailyUsage @title: 'Daily Usage';
};
annotate service.StockLevels with @(
  UI.DataPoint #qty: { Value: Quantity, TargetValue: DailyUsage, Visualization: #Number },
  UI.LineItem: [ { Value: plant_Plant }, { Value: Quantity }, { Value: DailyUsage } ]
);

annotate service.ReplenishmentRequests with {
  plant    @title: 'Plant';
  Quantity @title: 'Quantity';
  Reason   @title: 'Reason';
  Status   @title: 'Status';
  createdAt @title: 'Requested On';
  createdBy @title: 'Requested By';
};
annotate service.ReplenishmentRequests with @(
  UI.LineItem: [ { Value: createdAt }, { Value: plant_Plant }, { Value: Quantity }, { Value: Reason }, { Value: Status }, { Value: createdBy } ]
);
