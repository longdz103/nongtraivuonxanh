/**
 * "HÔM NAY ĂN GÌ?" — hỏi tự do (25.1, 25.6). Câu hỏi gửi BE /ai/suggest; Gemini chỉ hiểu câu hỏi và viết lời giới thiệu,
 * KHÔNG chọn sản phẩm hay tính giá. Lỗi/hết hạn mức → kết quả theo quy tắc, không lỗi trang (NFR-AI-03).
 * Không nhập thông tin cá nhân; SĐT/email bị lọc trước khi gửi AI (TC-AI-05).
 */
import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAskAi } from '@/controllers/useRecipes';
import { RecipeCard } from '../../components/store/bits';
import { RecipeBrowser } from './RecipesPage';
import { Button, ErrorBox, Textarea } from '../../components/common/ui';
import { money } from '@/lib/format';

const EXAMPLES = ['Tối nay nấu gì cho 4 người, dưới 150 nghìn, có trẻ con', 'Bữa trưa chay nhanh dưới 20 phút cho 2 người', 'Trời lạnh, muốn nấu canh hoặc lẩu cho 3 người'];

export default function AskPage() {
  const [q, setQ] = useState('');
  const ask = useAskAi();
  const submit = (text: string) => {
    const t = text.trim();
    if (t.length >= 3) ask.mutate(t);
  };
  return (
    <div className="pt-6">
      <h1 className="font-heading text-3xl font-extrabold md:text-4xl">Hôm nay ăn gì?</h1>
      <p className="mt-1 max-w-2xl text-ink-2">Mô tả bữa ăn: số người, ngân sách, kiêng gì, muốn nấu nhanh hay không. Cửa hàng gợi ý 2–3 thực đơn chỉ từ món đang bán và còn hàng.</p>
      <form
        className="mt-4 max-w-3xl"
        onSubmit={(e) => {
          e.preventDefault();
          submit(q);
        }}
      >
        <label htmlFor="ask" className="sr-only">Câu hỏi</label>
        <Textarea id="ask" value={q} maxLength={300} onChange={(e) => setQ(e.target.value)} placeholder="Ví dụ: tối nay nấu gì cho 4 người, dưới 150 nghìn" rows={3} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-2">{q.length}/300 ký tự · Đừng nhập số điện thoại, địa chỉ · Tối đa 10 câu hỏi/giờ</p>
          <Button type="submit" icon={<Sparkles className="size-4" aria-hidden />} loading={ask.isPending} disabled={q.trim().length < 3}>Gợi ý thực đơn</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((e) => (
            <button key={e} type="button" onClick={() => { setQ(e); submit(e); }} className="min-h-11 rounded-full bg-white/80 px-4 text-left text-sm ring-1 ring-rule hover:bg-white">
              {e}
            </button>
          ))}
        </div>
      </form>

      <div aria-live="polite" className="mt-8">
        {ask.error && <ErrorBox error={ask.error} />}
        {ask.data && (
          <>
            {ask.data.notice && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm ring-1 ring-amber-200">{ask.data.notice}</p>}
            <p className="mb-4 text-sm text-ink-2">
              Hiểu là: {ask.data.criteria.servings ?? 2} người
              {ask.data.criteria.budget_vnd ? ` · ngân sách ${money(ask.data.criteria.budget_vnd)}` : ''}
              {ask.data.criteria.max_minutes ? ` · ≤ ${ask.data.criteria.max_minutes} phút` : ''}
              {ask.data.criteria.exclude?.length ? ` · tránh ${ask.data.criteria.exclude.join(', ')}` : ''}
            </p>
            <div className="space-y-8">
              {ask.data.menus.map((m) => (
                <section key={m.title}>
                  <h2 className="text-xl font-bold">{m.title} <span className="font-normal text-ink-2">· ước tính {money(m.estimatedCost)}</span></h2>
                  <div className="mt-3 grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-3">
                    {m.recipes.map((s) => <RecipeCard key={s.recipe.id} r={s.recipe} />)}
                  </div>
                </section>
              ))}
            </div>
            <p className="mt-6 text-xs text-ink-2">Gợi ý tham khảo, không phải lời khuyên y tế. Dị ứng/kiêng chỉ dùng để lọc nguyên liệu.</p>
          </>
        )}
      </div>
      <div className="mt-8">
        <RecipeBrowser />
      </div>
    </div>
  );
}
