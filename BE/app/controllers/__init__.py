"""Gom toàn bộ router. Thứ tự include = thứ tự trong app/contract.py."""

from fastapi import APIRouter

from app.controllers import account, auth, cart, catalog, content, delivery, health, orders, payments, recipes
from app.controllers.admin import (
    admin_catalog,
    admin_content,
    admin_customers,
    admin_dashboard,
    admin_finance,
    admin_inventory,
    admin_marketing,
    admin_orders,
    admin_reports,
    admin_system,
)

api_router = APIRouter()
for module in (
    health,
    auth,
    catalog,
    delivery,
    cart,
    orders,
    payments,
    recipes,
    content,
    account,
    admin_dashboard,
    admin_orders,
    admin_catalog,
    admin_inventory,
    admin_finance,
    admin_marketing,
    admin_customers,
    admin_content,
    admin_reports,
    admin_system,
):
    api_router.include_router(module.router)
