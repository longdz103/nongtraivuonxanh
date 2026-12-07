/**
 * TRANG CHỦ Vườn Xanh (kiểu sàn TMĐT): banner + ô ưu đãi · dải cam kết · danh mục · flash sale · hôm nay ăn gì · bán chạy · bài viết mới.
 * Các khối nằm ở components/store/home.tsx; dữ liệu từ API.
 */
import { BestSellers, CategoryIcons, FlashSaleRow, HeroBanner, LatestArticles, PromiseStrip, TodayDishes } from '../../components/store/home';
import { SlipBar } from '../../components/store/Slip';

export default function HomePage() {
  return (
    <>
      <h1 className="sr-only">Vườn Xanh — chợ nông sản trực tuyến</h1>
      <HeroBanner />
      <PromiseStrip />
      <CategoryIcons />
      <FlashSaleRow />
      <TodayDishes />
      <BestSellers />
      <LatestArticles />
      <SlipBar />
    </>
  );
}
