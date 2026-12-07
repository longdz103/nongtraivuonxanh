"""Nạp toàn bộ model để Base.metadata đầy đủ (Alembic autogenerate, scripts/dump_schema.py)."""

from app.models.catalog import Category, Product, ProductBundleItem, ProductPriceHistory, Review, Supplier
from app.models.content import Article
from app.models.delivery import DeliverySlot, Province, SlotBooking, Ward
from app.models.finance import AccountingPeriod, CashTransaction, CodSettlement, CodSettlementLine, SupplierPayment, TaxProfile
from app.models.inventory import (
    Batch,
    GoodsReceipt,
    GoodsReceiptLine,
    StockDisposal,
    StockMovement,
    StockReservation,
    Stocktake,
    StocktakeLine,
)
from app.models.marketing import AiLog, FlashSale, FlashSaleItem, Recipe, RecipeIngredient
from app.models.order import IdempotencyKey, Order, OrderItem, OrderStatusHistory, Receipt, ReceiptCounter, ReturnRequest
from app.models.payment import Payment, PaymentWebhookEvent
from app.models.system import AnalyticsEvent, AuditLog, BlockedPhone, ContactMessage, ContentPage, DataRequest, Faq, Setting
from app.models.user import Address, CartItem, RefreshToken, User, WishlistItem

__all__ = [
    "AccountingPeriod",
    "Address",
    "AiLog",
    "AnalyticsEvent",
    "Article",
    "AuditLog",
    "Batch",
    "BlockedPhone",
    "CartItem",
    "CashTransaction",
    "Category",
    "CodSettlement",
    "CodSettlementLine",
    "ContactMessage",
    "ContentPage",
    "DataRequest",
    "DeliverySlot",
    "Faq",
    "FlashSale",
    "FlashSaleItem",
    "GoodsReceipt",
    "GoodsReceiptLine",
    "IdempotencyKey",
    "Order",
    "OrderItem",
    "OrderStatusHistory",
    "Payment",
    "PaymentWebhookEvent",
    "Product",
    "ProductBundleItem",
    "ProductPriceHistory",
    "Province",
    "Receipt",
    "ReceiptCounter",
    "Recipe",
    "RefreshToken",
    "RecipeIngredient",
    "ReturnRequest",
    "Review",
    "Setting",
    "SlotBooking",
    "StockDisposal",
    "StockMovement",
    "StockReservation",
    "Stocktake",
    "StocktakeLine",
    "Supplier",
    "SupplierPayment",
    "TaxProfile",
    "User",
    "Ward",
    "WishlistItem",
]
