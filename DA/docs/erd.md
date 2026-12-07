# ERD — Vườn Xanh

> Sinh tự động từ `BE/app/models` (`python -m scripts.dump_schema`). Chỉ hiện khóa và cột chính; đủ cột xem `DA/sql/schema.sql`.

## Bán hàng

```mermaid
erDiagram
    users {
        string supabase_uid UK
        string email UK
        enum status
        biginteger id PK
    }
    addresses {
        biginteger user_id FK
        biginteger id PK
    }
    orders {
        string code UK
        biginteger customer_id FK
        enum status
        biginteger total
        biginteger id PK
    }
    order_items {
        biginteger order_id FK
        biginteger product_id FK
        string name
        integer qty
        biginteger flash_sale_item_id FK
        biginteger replaced_from_product_id FK
        biginteger id PK
    }
    order_status_history {
        biginteger order_id FK
        biginteger id PK
    }
    payments {
        string payment_ref UK
        biginteger order_id FK
        biginteger amount
        enum status
        string bank_txn_id UK
        biginteger confirmed_by FK
        biginteger id PK
    }
    receipts {
        string code UK
        biginteger order_id FK
        enum status
        biginteger voided_by FK
        biginteger id PK
    }
    return_requests {
        biginteger order_id FK
        enum status
        biginteger decided_by FK
        biginteger id PK
    }
    reviews {
        biginteger order_id FK
        biginteger product_id FK
        biginteger customer_id FK
        enum status
        biginteger id PK
    }
    products {
        string sku UK
        string barcode UK
        string slug UK
        string name
        biginteger category_id FK
        biginteger supplier_id FK
        enum status
        biginteger id PK
    }
    categories {
        string slug UK
        string name
        biginteger parent_id FK
        enum status
        biginteger id PK
    }
    users ||--o{ addresses : "user_id"
    users ||--o{ orders : "customer_id"
    products ||--o{ order_items : "replaced_from_product_id"
    products ||--o{ order_items : "product_id"
    orders ||--o{ order_items : "order_id"
    orders ||--o{ order_status_history : "order_id"
    orders ||--o{ payments : "order_id"
    users ||--o{ payments : "confirmed_by"
    users ||--o{ receipts : "voided_by"
    orders ||--o{ receipts : "order_id"
    users ||--o{ return_requests : "decided_by"
    orders ||--o{ return_requests : "order_id"
    orders ||--o{ reviews : "order_id"
    products ||--o{ reviews : "product_id"
    users ||--o{ reviews : "customer_id"
    categories ||--o{ products : "category_id"
```

## Kho

```mermaid
erDiagram
    products {
        string sku UK
        string barcode UK
        string slug UK
        string name
        biginteger category_id FK
        biginteger supplier_id FK
        enum status
        biginteger id PK
    }
    categories {
        string slug UK
        string name
        biginteger parent_id FK
        enum status
        biginteger id PK
    }
    suppliers {
        string code UK
        string name
        enum status
        biginteger id PK
    }
    batches {
        biginteger product_id FK
        biginteger goods_receipt_id FK
        biginteger id PK
    }
    stock_movements {
        biginteger product_id FK
        biginteger batch_id FK
        enum type
        integer qty
        biginteger reversal_of FK
        biginteger created_by FK
        biginteger id PK
    }
    stock_reservations {
        biginteger order_id FK
        biginteger product_id FK
        integer qty
        enum status
        biginteger id PK
    }
    goods_receipts {
        string code UK
        biginteger supplier_id FK
        enum status
        biginteger created_by FK
        biginteger approved_by FK
        biginteger id PK
    }
    goods_receipt_lines {
        biginteger goods_receipt_id FK
        biginteger product_id FK
        integer qty
        biginteger id PK
    }
    stock_disposals {
        string code UK
        biginteger product_id FK
        biginteger batch_id FK
        integer qty
        enum status
        biginteger requested_by FK
        biginteger decided_by FK
        biginteger id PK
    }
    stocktakes {
        string code UK
        enum status
        biginteger created_by FK
        biginteger approved_by FK
        biginteger id PK
    }
    stocktake_lines {
        biginteger stocktake_id FK
        biginteger product_id FK
        biginteger id PK
    }
    categories ||--o{ products : "category_id"
    suppliers ||--o{ products : "supplier_id"
    goods_receipts ||--o{ batches : "goods_receipt_id"
    products ||--o{ batches : "product_id"
    products ||--o{ stock_movements : "product_id"
    batches ||--o{ stock_movements : "batch_id"
    products ||--o{ stock_reservations : "product_id"
    suppliers ||--o{ goods_receipts : "supplier_id"
    products ||--o{ goods_receipt_lines : "product_id"
    goods_receipts ||--o{ goods_receipt_lines : "goods_receipt_id"
    products ||--o{ stock_disposals : "product_id"
    batches ||--o{ stock_disposals : "batch_id"
    products ||--o{ stocktake_lines : "product_id"
    stocktakes ||--o{ stocktake_lines : "stocktake_id"
```

## Tiền

```mermaid
erDiagram
    cash_transactions {
        biginteger amount
        enum status
        biginteger reversal_of FK
        biginteger period_id FK
        biginteger approved_by FK
        biginteger id PK
    }
    accounting_periods {
        string code UK
        enum status
        biginteger closed_by FK
        biginteger id PK
    }
    cod_settlements {
        string code UK
        enum status
        biginteger closed_by FK
        biginteger id PK
    }
    cod_settlement_lines {
        biginteger settlement_id FK
        biginteger order_id FK
        enum status
        biginteger id PK
    }
    supplier_payments {
        biginteger supplier_id FK
        biginteger goods_receipt_id FK
        biginteger amount
        biginteger cash_transaction_id FK
        biginteger created_by FK
        biginteger id PK
    }
    suppliers {
        string code UK
        string name
        enum status
        biginteger id PK
    }
    goods_receipts {
        string code UK
        biginteger supplier_id FK
        enum status
        biginteger created_by FK
        biginteger approved_by FK
        biginteger id PK
    }
    orders {
        string code UK
        biginteger customer_id FK
        enum status
        biginteger total
        biginteger id PK
    }
    accounting_periods ||--o{ cash_transactions : "period_id"
    orders ||--o{ cod_settlement_lines : "order_id"
    cod_settlements ||--o{ cod_settlement_lines : "settlement_id"
    cash_transactions ||--o{ supplier_payments : "cash_transaction_id"
    goods_receipts ||--o{ supplier_payments : "goods_receipt_id"
    suppliers ||--o{ supplier_payments : "supplier_id"
    suppliers ||--o{ goods_receipts : "supplier_id"
```

## Flash sale & công thức

```mermaid
erDiagram
    flash_sales {
        string name
        enum status
        biginteger created_by FK
        biginteger id PK
    }
    flash_sale_items {
        biginteger flash_sale_id FK
        biginteger product_id FK
        biginteger below_cost_approved_by FK
        biginteger id PK
    }
    products {
        string sku UK
        string barcode UK
        string slug UK
        string name
        biginteger category_id FK
        biginteger supplier_id FK
        enum status
        biginteger id PK
    }
    recipes {
        string slug UK
        string name
        enum status
        biginteger id PK
    }
    recipe_ingredients {
        biginteger recipe_id FK
        biginteger product_id FK
        biginteger id PK
    }
    order_items {
        biginteger order_id FK
        biginteger product_id FK
        string name
        integer qty
        biginteger flash_sale_item_id FK
        biginteger replaced_from_product_id FK
        biginteger id PK
    }
    flash_sales ||--o{ flash_sale_items : "flash_sale_id"
    products ||--o{ flash_sale_items : "product_id"
    recipes ||--o{ recipe_ingredients : "recipe_id"
    products ||--o{ recipe_ingredients : "product_id"
    products ||--o{ order_items : "replaced_from_product_id"
    flash_sale_items ||--o{ order_items : "flash_sale_item_id"
    products ||--o{ order_items : "product_id"
```
