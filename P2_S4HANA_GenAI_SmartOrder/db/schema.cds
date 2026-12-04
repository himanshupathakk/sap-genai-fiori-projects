// Data model. Customers, Products and SalesOrders mirror the SAP S/4HANA APIs
// API_BUSINESS_PARTNER (A_Customer), API_PRODUCT_SRV (A_Product) and API_SALES_ORDER_SRV (A_SalesOrder).
using { cuid, managed } from '@sap/cds/common';
namespace smartorder;

entity Customers {
  key CustomerID  : String(10);
      Name        : String(80);
      City        : String(40);
      Country     : String(2);
      CreditLimit : Decimal(15, 2);
}

entity Products {
  key Product     : String(20);
      Description : String(80);
      Price       : Decimal(15, 2);
      Currency    : String(3) default 'EUR';
      Stock       : Integer;
      Unit        : String(3) default 'PC';
}

entity SalesOrders {
  key SalesOrder            : String(10);
      customer              : Association to Customers;
      OrderDate             : Date;
      RequestedDeliveryDate : Date;
      NetAmount             : Decimal(15, 2);
      Currency              : String(3) default 'EUR';
      Status                : String(20) default 'Open'; // Open, In Process, Delivered, Invoiced
      Source                : String(20) default 'Manual'; // Manual, AI Email, S/4HANA
      AIConfidence          : Integer;
      items                 : Composition of many SalesOrderItems on items.parent = $self;
}

entity SalesOrderItems {
  key parent   : Association to SalesOrders;
  key ItemNo   : Integer;
      product  : Association to Products;
      Quantity : Integer;
      NetPrice : Decimal(15, 2);
      Amount   : Decimal(15, 2);
}

// Audit trail of every Generative AI interaction (prompt input, AI output, decision).
entity IntakeLogs : cuid, managed {
  EmailText     : LargeString;
  ExtractedJSON : LargeString;
  Confidence    : Integer;
  Mode          : String(60);
  Result        : String(20); // Draft, Created, Rejected
  Message       : String(500);
  SalesOrder    : String(10);
}
