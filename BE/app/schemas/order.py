"""Schema đặt hàng — khớp FE src/models/order.ts (checkoutSchema, lookupSchema) và cart.ts."""

from typing import Literal

from pydantic import Field, field_validator

from app.core import phone as phone_util
from app.schemas.common import CamelModel

DeliveryType = Literal["SLOT", "EXPRESS", "PICKUP"]
PaymentMethod = Literal["COD", "MOCKPAY", "VIETQR"]


class CartLine(CamelModel):
    product_id: int
    qty: int = Field(ge=1, le=50)


class CartQuoteIn(CamelModel):
    items: list[CartLine] = Field(max_length=60)


class OrderPreviewIn(CamelModel):
    items: list[CartLine]
    delivery_type: DeliveryType = "SLOT"
    phone: str | None = None
    ward_code: str | None = None


class OrderCreateIn(CamelModel):
    receiver_name: str = Field(min_length=2, max_length=120)
    phone: str
    province_code: str
    ward_code: str
    street: str | None = Field(default=None, max_length=255)
    delivery_type: DeliveryType
    slot_id: str | None = None
    pickup_time: str | None = None
    out_of_stock_option: Literal["REPLACE", "CALL", "REMOVE"] = "REPLACE"
    payment_method: PaymentMethod
    note: str | None = Field(default=None, max_length=500)
    items: list[CartLine] = Field(min_length=1)
    save_address: bool = False

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        if not phone_util.is_valid(v):
            raise ValueError("Số điện thoại chưa đúng (10 số, bắt đầu bằng 03/05/07/08/09)")
        return phone_util.normalize(v)


class OrderLookupIn(CamelModel):
    code: str = Field(pattern=r"^DH\d{4,}$")
    phone: str


class StatusChangeIn(CamelModel):
    to: str
    note: str | None = None
    reason: str | None = None


class PaymentCreateIn(CamelModel):
    order_code: str
    method: Literal["MOCKPAY"] = "MOCKPAY"
