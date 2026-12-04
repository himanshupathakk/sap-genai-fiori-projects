In this application, sales clerks of a bicycle wholesaler capture sales orders that customers send by e-mail and
monitor the sales performance. The data model must follow the SAP S/4HANA sales order API (API_SALES_ORDER_SRV),
the customer API (API_BUSINESS_PARTNER, A_Customer) and the product API (API_PRODUCT_SRV, A_Product).

Application Title: SmartOrder AI

Entities:
* Customers: CustomerID (10 characters, key), Name, City, Country (2-letter ISO code), CreditLimit (amount in EUR)
* Products: Product (key, e.g. BK-1001), Description, Price, Currency, Stock (integer), Unit
* SalesOrders: SalesOrder (8-digit number, key), Customer (association), OrderDate, RequestedDeliveryDate,
  NetAmount, Currency, Status (Open, In Process, Delivered, Invoiced), Source (Manual, AI Email, S/4HANA),
  AIConfidence (0-100), Items (composition)
* SalesOrderItems: ItemNo (10, 20, 30 ...), Product (association), Quantity, NetPrice, Amount
* IntakeLogs: e-mail text, extracted JSON, confidence, AI mode, result (Draft, Created, Rejected), message, sales order

Search Fields (Default) for Sales Orders:
* Customer
* Order Date
* Status
* Source

Table Columns:
* Sales Order, Customer, Order Date, Requested Delivery Date, Net Amount, Status, Source, AI Confidence

Functionality:
* List report of sales orders with filters, and an object page with the order items.
* Status shown with criticality colours (Open = information, In Process = warning, Delivered/Invoiced = positive).
* Users can export the table to Excel.
* Generate meaningful sample data: 10 European bicycle retailers, 12 products (bikes, accessories, spare parts),
  60 sales orders between July and November 2026.
