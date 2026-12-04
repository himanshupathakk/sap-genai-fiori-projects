using { cuid, managed } from '@sap/cds/common';
namespace claimflow;

// One expense claim (header). Status is controlled by actions, never by direct PATCH.
entity Claims : cuid, managed {
  title          : String(100);
  costCenter     : String(7);            // format CC-1234
  justification  : String(500);          // required when total > 1000 EUR
  status         : String(10) default 'Draft'; // Draft, Submitted, Approved, Rejected
  total          : Decimal(12, 2) default 0;  // always calculated by the server
  currency       : String(3) default 'EUR';
  submittedAt    : Timestamp;
  decidedBy      : String(60);
  decidedAt      : Timestamp;
  decisionReason : String(300);
  items          : Composition of many ClaimItems on items.parent = $self;
}

entity ClaimItems : cuid {
  parent      : Association to Claims;
  category    : String(12);   // Travel, Hotel, Meals, Equipment, Training, Other
  expenseDate : Date;
  description : String(120);
  amount      : Decimal(10, 2);
}
