/** FLASH SALE PHIÊN CHỢ (18.11): sáng 6–9h · chiều 15–18h · tối muộn 20–22h. Không có ô nhập mã giảm giá (DEC-21). */
import { Zap } from 'lucide-react';
import { useFlashSales } from '@/controllers/useCatalog';
import { ProductCard, ProductGridSkeleton } from '../../components/store/product';
import { SlipBar } from '../../components/store/Slip';
import { Countdown } from '../../components/common/misc';
import { Badge, EmptyState, ErrorBox } from '../../components/common/ui';
import { time } from '@/lib/format';
import { FLASH_SLOT_LABEL } from '@/models/catalog';

const SLOT_NOTE = {
  MORNING: 'Rau lá, củ quả mới nhập trong ngày, trứng',
  AFTERNOON: 'Nguyên liệu bữa tối, combo nấu ăn',
  LATE: 'Lô cận hạn (còn ≤ 2 ngày) — giao sáng mai hoặc nhận tại cửa hàng',
};

export default function FlashSalePage() {
  const q = useFlashSales();
  return (
    <div className="pt-6">
      <h1 className="font-heading text-3xl font-extrabold md:text-4xl">
        <Zap className="mr-2 inline size-8 text-hot" aria-hidden />
        Flash sale phiên chợ
      </h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        Ba phiên mỗi ngày, mỗi món có số suất và giới hạn mỗi khách. Giá phiên chợ chỉ áp dụng khi đơn được tạo trong giờ phiên; hết giờ, giá trong giỏ tự về giá thường. Mỗi dòng hàng chỉ có một giá, không cộng dồn.
      </p>
      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {(['MORNING', 'AFTERNOON', 'LATE'] as const).map((s) => (
          <span key={s} className="rounded-full bg-white/80 px-3 py-1.5 ring-1 ring-rule">
            <b>{FLASH_SLOT_LABEL[s]}</b> {s === 'MORNING' ? '06:00–09:00' : s === 'AFTERNOON' ? '15:00–18:00' : '20:00–22:00'}
          </span>
        ))}
      </div>
      {q.isLoading && <div className="mt-6"><ProductGridSkeleton /></div>}
      {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !q.data.length && <div className="mt-6"><EmptyState title="Chưa có phiên nào sắp diễn ra" /></div>}
      {q.data?.map((s) => (
        <section key={s.id} className="mt-10" aria-labelledby={`fs-${s.id}`}>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 id={`fs-${s.id}`} className="font-heading text-2xl font-extrabold uppercase md:text-3xl">{s.name}</h2>
            {s.status === 'RUNNING' ? (
              <Badge tone="hot">Đang chạy · còn <Countdown to={s.endAt} /></Badge>
            ) : (
              <Badge tone="info">Bắt đầu {time(s.startAt)} · sau <Countdown to={s.startAt} onDone={() => q.refetch()} /></Badge>
            )}
            <span className="text-sm text-ink-2">{SLOT_NOTE[s.slot]}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4 xl:grid-cols-5">
            {s.items.map((i) => (
              <div key={i.productId} className="flex flex-col gap-1">
                <ProductCard p={s.status === 'RUNNING' ? i.product : { ...i.product, flashSale: null }} showCountdown />
                <div className="px-1 text-xs">
                  {s.status === 'RUNNING' ? (
                    <>
                      <div className="h-1.5 overflow-hidden rounded-full bg-rule" role="progressbar" aria-valuenow={i.sold} aria-valuemax={i.quota} aria-label="Suất đã bán">
                        <i className="block h-full bg-hot" style={{ width: `${(i.sold / i.quota) * 100}%` }} />
                      </div>
                      <p className="mt-1 text-ink-2">Đã bán {i.sold}/{i.quota} suất · tối đa {i.perCustomerLimit}/khách</p>
                    </>
                  ) : (
                    <p className="text-ink-2">Giá phiên: <b className="text-hot">{i.salePrice.toLocaleString('vi-VN')} đ</b> · {i.quota} suất</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
      <SlipBar />
    </div>
  );
}
