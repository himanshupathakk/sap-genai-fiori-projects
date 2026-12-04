using { stocksense as db } from '../db/schema';

@path: 'stock'
service StockService {
  @readonly
  entity Materials as projection on db.Materials actions {
    @Common.SideEffects: { TargetEntities: ['_it/requests'], TargetProperties: ['_it/StockStatus'] }
    action requestReplenishment(
      @(title: 'Plant', Common: { ValueListWithFixedValues, ValueList: { CollectionPath: 'Plants', Parameters: [{ $Type: 'Common.ValueListParameterInOut', LocalDataProperty: plant, ValueListProperty: 'Plant' }] } })
      plant : String(4),
      @title: 'Quantity' quantity : Integer,
      @title: 'Reason' reason : String(200)
    ) returns ReplenishmentRequests;

    @Common.SideEffects: { TargetProperties: ['_it/AIAdvice'] }
    action generateAIAdvice() returns Materials;
  };
  @readonly entity StockLevels as projection on db.StockLevels;
  @readonly entity Plants      as projection on db.Plants;
  @readonly entity ReplenishmentRequests as projection on db.ReplenishmentRequests;
}
