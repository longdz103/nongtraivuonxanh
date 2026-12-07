/** NỘI DUNG: trang chính sách (22.2), FAQ, liên hệ/khiếu nại có mã theo dõi, 404 */
import { Link, useParams, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useContact, useFaq, usePage, useStoreInfo } from '@/controllers/useContent';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useToast } from '@/controllers/useToast';
import { Markdown, Breadcrumb } from '../../components/common/misc';
import { Button, ErrorBox, Field, Input, Select, Spinner, Textarea } from '../../components/common/ui';
import { ContactBlock } from '../../components/store/bits';
import { POLICY_LINKS } from '@/config/site';
import { date } from '@/lib/format';
import { contactSchema, type ContactForm } from '@/models/content';
import { cn } from '@/lib/cn';

function PolicyNav() {
  const { slug } = useParams();
  return (
    <nav aria-label="Chính sách" className="space-y-1">
      {POLICY_LINKS.map((p) => (
        <Link key={p.to} to={p.to} aria-current={p.to.endsWith(`/${slug}`) ? 'page' : undefined} className={cn('flex min-h-11 items-center rounded-xl px-3 hover:bg-white/70', p.to.endsWith(`/${slug}`) && 'bg-white font-bold')}>
          {p.label}
        </Link>
      ))}
    </nav>
  );
}

export function PolicyPage() {
  const { slug = '' } = useParams();
  const q = usePage(slug);
  return (
    <div className="pt-5">
      <Breadcrumb items={[{ to: '/', label: 'Trang chủ' }, { label: q.data?.title ?? 'Chính sách' }]} />
      <div className="mt-4 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block"><PolicyNav /></aside>
        <article className="rounded-md bg-white p-5 ring-1 ring-rule md:p-8">
          {q.isLoading && <Spinner />}
          {q.error && <ErrorBox error={q.error} />}
          {q.data && (
            <>
              <h1 className="font-heading text-3xl font-extrabold md:text-4xl">{q.data.title}</h1>
              <p className="mt-1 text-sm text-ink-2">Cập nhật {date(q.data.updatedAt)}</p>
              <Markdown source={q.data.markdown} />
            </>
          )}
        </article>
      </div>
    </div>
  );
}

export function FaqPage() {
  const q = useFaq();
  return (
    <div className="mx-auto max-w-3xl pt-6">
      <h1 className="font-heading text-3xl font-extrabold md:text-4xl">Câu hỏi thường gặp</h1>
      {q.isLoading && <Spinner />}
      <div className="mt-4 space-y-2">
        {q.data?.map((f) => (
          <details key={f.id} className="group rounded-md bg-white ring-1 ring-rule">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 font-semibold">
              {f.question} <span aria-hidden className="transition group-open:rotate-180">▾</span>
            </summary>
            <div className="px-4 pb-4"><Markdown source={f.answer} /></div>
          </details>
        ))}
      </div>
      <ContactBlock className="mt-6" />
    </div>
  );
}

export function ContactPage() {
  const [params] = useSearchParams();
  const toast = useToast();
  const m = useContact();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: { kind: params.get('loai') === 'khieu-nai' ? 'COMPLAINT' : 'QUESTION', orderCode: params.get('don') ?? '', name: '', contact: '', message: '' },
  });
  const { data: info } = useStoreInfo();
  const lat = info?.map.lat ?? 21.0362;
  const lng = info?.map.lng ?? 105.7906;
  const d = 0.006;
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d}%2C${lat - d / 2}%2C${lng + d}%2C${lat + d / 2}&layer=mapnik&marker=${lat}%2C${lng}`;
  const tel = info?.hotline ?? '';
  const cards = [
    { icon: Phone, title: 'Hotline', body: tel ? <a href={`tel:${tel.replace(/\s/g, '')}`} className="font-bold text-accent hover:underline">{tel}</a> : '—' },
    { icon: Clock, title: 'Giờ mở cửa', body: `Hằng ngày ${info?.supportHours ?? '7:00–21:00'}` },
    { icon: MapPin, title: 'Cửa hàng', body: info?.address ?? '' },
    { icon: Mail, title: 'Email', body: info?.email ? <a href={`mailto:${info.email}`} className="hover:underline">{info.email}</a> : '—' },
  ];
  return (
    <div className="pt-4">
      <Breadcrumb items={[{ to: '/', label: 'Trang chủ' }, { label: 'Liên hệ' }]} />
      <header className="mt-3 rounded-md bg-gradient-to-r from-accent to-accent-dark p-5 text-white md:p-8">
        <h1 className="font-heading text-3xl font-extrabold md:text-4xl">Liên hệ Vườn Xanh</h1>
        <p className="mt-1 max-w-2xl text-white/90">Cần hỗ trợ đơn hàng, đổi trả hay muốn góp ý? Gọi hotline, nhắn Zalo hoặc gửi lời nhắn — chúng tôi phản hồi trong 24 giờ.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {tel && <a href={`tel:${tel.replace(/\s/g, '')}`} className="inline-flex h-10 items-center gap-2 rounded-md bg-white px-4 text-sm font-bold text-accent-dark"><Phone className="size-4" aria-hidden /> Gọi {tel}</a>}
          {info?.zaloUrl && <a href={info.zaloUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md bg-[#0068ff] px-4 text-sm font-bold text-white"><MessageCircle className="size-4" aria-hidden /> Nhắn Zalo</a>}
          {info?.messengerUrl && <a href={info.messengerUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-md bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/40">Messenger</a>}
        </div>
      </header>
      <ul className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {cards.map((c) => (
          <li key={c.title} className="flex gap-3 rounded-md bg-white p-4 ring-1 ring-rule">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent"><c.icon className="size-5" aria-hidden /></span>
            <span className="min-w-0 text-sm"><b className="block">{c.title}</b><span className="text-ink-2">{c.body}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="overflow-hidden rounded-md bg-white ring-1 ring-rule">
          <iframe title="Bản đồ đường tới Vườn Xanh (OpenStreetMap)" className="h-72 w-full lg:h-full lg:min-h-[420px]" loading="lazy" src={mapSrc} />
          <p className="px-3 py-1.5 text-xs text-ink-2">
            © Những người đóng góp OpenStreetMap · <a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`} target="_blank" rel="noreferrer" className="underline">Mở bản đồ lớn</a>
          </p>
        </div>
        <form
          noValidate
          className="space-y-4 rounded-md bg-white p-5 ring-1 ring-rule"
          onSubmit={handleSubmit((v) => m.mutate(v, { onSuccess: (r) => { toast.ok(`Đã gửi. Mã theo dõi: ${r.trackingCode}`); reset(); }, onError: (e) => toast.err(e.message) }))}
        >
          <h2 className="text-lg font-bold">Gửi câu hỏi hoặc khiếu nại</h2>
          <Field label="Loại" htmlFor="ct-kind">
            <Select id="ct-kind" {...register('kind')}>
              <option value="QUESTION">Câu hỏi</option>
              <option value="COMPLAINT">Khiếu nại</option>
            </Select>
          </Field>
          <Field label="Họ tên" htmlFor="ct-name" error={errors.name?.message} required><Input id="ct-name" autoComplete="name" {...register('name')} /></Field>
          <Field label="Email hoặc số điện thoại" htmlFor="ct-contact" error={errors.contact?.message} required><Input id="ct-contact" {...register('contact')} /></Field>
          <Field label="Mã đơn (nếu có)" htmlFor="ct-order"><Input id="ct-order" placeholder="DH0001" {...register('orderCode')} /></Field>
          <Field label="Nội dung" htmlFor="ct-msg" error={errors.message?.message} required><Textarea id="ct-msg" rows={5} {...register('message')} /></Field>
          {m.data && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">Mã theo dõi của bạn: <b>{m.data.trackingCode}</b>. Phản hồi trong 24 giờ.</p>}
          <Button type="submit" loading={m.isPending}>Gửi</Button>
          <p className="text-xs text-ink-2">Thông tin chỉ dùng để phản hồi yêu cầu này. Xem <Link to="/trang/khieu-nai" className="underline">quy trình giải quyết khiếu nại</Link>.</p>
        </form>
      </div>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <p className="font-heading text-8xl font-extrabold text-accent">404</p>
      <h1 className="mt-2 text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 text-ink-2">Trang có thể đã đổi địa chỉ hoặc sản phẩm đã ngừng bán.</p>
      <Link to="/" className="mt-6 inline-flex h-11 items-center rounded-xl bg-accent px-5 font-semibold text-white">Về trang chủ</Link>
    </div>
  );
}
