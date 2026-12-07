"""Service · Giao hàng — khu vực 2 cấp, kiểu giao, khung giờ còn chỗ (giờ chốt 15:00), giờ nhận tại cửa hàng."""

from typing import Any

from sqlalchemy.orm import Session

from app.services import pricing
from app.services.common import get_setting, now, qint


def list_areas(db: Session, query: dict[str, str]) -> Any:
    """GET /delivery/areas — Tỉnh/thành và phường/xã (địa chỉ 2 cấp), cờ phục vụ"""
    return pricing.areas(db)


def delivery_options(db: Session, query: dict[str, str]) -> Any:
    """GET /delivery/options — Kiểu giao + khung giờ còn chỗ + giờ nhận tại cửa hàng cho phường/xã"""
    cfg = pricing.delivery_cfg(db)
    found = pricing.find_ward(db, query.get("wardCode"))
    subtotal = qint(query, "subtotal", 0) or 0
    slots, cutoff_passed = pricing.slot_list(db)
    served = bool(found and found[1].served)
    h = now().hour
    open_ = 7 <= h < 19
    express_ok = served and bool(found and found[1].express) and cfg["expressEnabled"] and open_
    return {
        "area": {"provinceCode": found[0].code, "provinceName": found[0].name, "wardCode": found[1].code, "wardName": found[1].name}
        if found
        else None,
        "served": served,
        "types": [
            {
                "type": "SLOT",
                "label": "Giao theo khung giờ",
                "fee": pricing.shipping_fee(cfg, "SLOT", subtotal),
                "available": served,
                "reason": None if served else "Ngoài vùng phục vụ",
            },
            {"type": "PICKUP", "label": "Nhận tại cửa hàng", "fee": 0, "available": True},
            {
                "type": "EXPRESS",
                "label": "Giao nhanh 2 giờ",
                "fee": cfg["expressFee"],
                "available": express_ok,
                "reason": None
                if express_ok
                else ("Chỉ khu vực gần cửa hàng" if not (found and found[1].express) else ("Ngoài giờ mở cửa" if not open_ else None)),
            },
        ],
        "slots": [s for s in slots if s["available"]],
        "pickupTimes": pricing.pickup_times(),
        "freeThreshold": cfg["freeThreshold"],
        "cutoffHour": cfg["cutoffHour"],
        "cutoffPassed": cutoff_passed,
        "storeAddress": str(get_setting(db, "address") or ""),
    }
