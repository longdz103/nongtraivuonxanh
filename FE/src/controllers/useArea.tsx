/** CONTROLLER — khu vực giao (chọn trước, nhớ cho lần sau — 18.9 bước 1) */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { deliveryService } from '@/services/delivery.service';
import { KEYS, storage } from '@/lib/storage';
import type { DeliveryArea, Province } from '@/models/delivery';

interface AreaCtx {
  area: DeliveryArea | null;
  provinces: Province[];
  setArea: (provinceCode: string, wardCode: string) => void;
  served: boolean;
  pickerOpen: boolean;
  openPicker: (v: boolean) => void;
}
const Ctx = createContext<AreaCtx | null>(null);

export function AreaProvider({ children }: { children: ReactNode }) {
  const [area, setAreaState] = useState<DeliveryArea | null>(() => storage.get<DeliveryArea | null>(KEYS.area, null));
  const [pickerOpen, openPicker] = useState(false);
  const q = useQuery({ queryKey: ['areas'], queryFn: deliveryService.areas, staleTime: 3_600_000 });
  const provinces = useMemo(() => q.data ?? [], [q.data]);
  const setArea = useCallback(
    (provinceCode: string, wardCode: string) => {
      const p = provinces.find((x) => x.code === provinceCode);
      const w = p?.wards.find((x) => x.code === wardCode);
      if (!p || !w) return;
      const a = { provinceCode, provinceName: p.name, wardCode, wardName: w.name };
      setAreaState(a);
      storage.set(KEYS.area, a);
    },
    [provinces],
  );
  const served = useMemo(() => {
    if (!area) return false;
    return Boolean(provinces.find((p) => p.code === area.provinceCode)?.wards.find((w) => w.code === area.wardCode)?.served);
  }, [area, provinces]);
  const value = useMemo(() => ({ area, provinces, setArea, served, pickerOpen, openPicker }), [area, provinces, setArea, served, pickerOpen]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useArea() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useArea phải nằm trong AreaProvider');
  return c;
}
