/**
 * 9. KHÁCH HÀNG & NỘI DUNG (18.15): danh sách khách, khóa/mở; SĐT bị chặn; yêu cầu tải/xóa dữ liệu (72 giờ);
 * duyệt & trả lời đánh giá; liên hệ/khiếu nại; trang chính sách (markdown) và FAQ.
 */
import { useEffect, useState } from 'react';
import { A, useAMutation, useAQuery } from '@/controllers/admin/useAdminData';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { Card, DataTable, Money, PageHeader, Tabs, Toolbar, type Column } from '../../components/admin/kit';
import { Badge, Button, Field, Input, Pagination, Select, Spinner, Stars, Textarea } from '../../components/common/ui';
import { Markdown } from '../../components/common/misc';
import { dateTime } from '@/lib/format';
import type { AdminReview, ContactMessage, CustomerRow } from '@/models/admin';
import type { FaqItem } from '@/models/content';

const TABS = [
  { to: '/admin/khach-hang', label: 'Khách hàng', end: true },
  { to: '/admin/khach-hang/chan-sdt', label: 'SĐT bị chặn' },
  { to: '/admin/khach-hang/danh-gia', label: 'Đánh giá' },
  { to: '/admin/khach-hang/lien-he', label: 'Liên hệ' },
  { to: '/admin/khach-hang/du-lieu', label: 'Yêu cầu dữ liệu' },
  { to: '/admin/khach-hang/noi-dung', label: 'Trang chính sách & FAQ' },
];

export function CustomersPage() {
  const { me } = useAdminAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const list = useAQuery(['customers', q, page], () => A.customers.list({ q, page }));
  const setStatus = useAMutation((v: { id: number; s: 'active' | 'blocked' }) => A.customers.setStatus(v.id, v.s), 'Đã cập nhật — tài khoản bị khóa nhận 403 ở request kế tiếp');
  const cols: Column<CustomerRow>[] = [
    { key: 'name', header: 'Khách', render: (r) => <><b>{r.fullName}</b><span className="block text-xs text-ink-2">{r.email}</span></> },
    { key: 'phone', header: 'SĐT', render: (r) => r.phoneMasked, mobileHidden: true },
    { key: 'orders', header: 'Đơn', align: 'right', render: (r) => r.orderCount },
    { key: 'spent', header: 'Đã mua', align: 'right', render: (r) => <Money v={r.totalSpent} /> },
    { key: 'last', header: 'Đơn gần nhất', render: (r) => (r.lastOrderAt ? dateTime(r.lastOrderAt) : '—'), mobileHidden: true },
    { key: 'st', header: 'Trạng thái', render: (r) => <Badge tone={r.status === 'active' ? 'ok' : 'bad'}>{r.status === 'active' ? 'Hoạt động' : 'Đã khóa'}</Badge> },
    { key: 'act', header: '', render: (r) => me?.role === 'admin' && <Button size="sm" variant={r.status === 'active' ? 'danger' : 'outline'} onClick={() => setStatus.mutate({ id: r.id, s: r.status === 'active' ? 'blocked' : 'active' })}>{r.status === 'active' ? 'Khóa' : 'Mở khóa'}</Button> },
  ];
  return (
    <>
      <PageHeader title="Khách hàng & nội dung" sub="Không có chức năng “đăng nhập thay người khác” (impersonation) để giữ audit log đúng" />
      <Tabs items={TABS} />
      <Toolbar><Input aria-label="Tìm" placeholder="Tên / email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="w-64" /></Toolbar>
      <DataTable rows={list.data?.items} columns={cols} rowKey={(r) => r.id} loading={list.isFetching} error={list.error} />
      {list.data && <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onChange={setPage} />}
    </>
  );
}

export function BlockedPhonesPage() {
  const q = useAQuery(['blocked'], A.customers.blockedPhones);
  const block = useAMutation((v: { phone: string; reason: string }) => A.customers.blockPhone(v.phone, v.reason), 'Đã chặn số');
  const unblock = useAMutation((h: string) => A.customers.unblockPhone(h), 'Đã bỏ chặn');
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');
  const { me } = useAdminAuth();
  return (
    <>
      <PageHeader title="SĐT bị chặn" sub="Đặt đơn bằng số bị chặn → 403 kèm gợi ý gọi hotline (TC-ORD-COD-02)" />
      <Tabs items={TABS} />
      <Card title="Chặn số mới" className="mb-4">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Số điện thoại" htmlFor="bp-p"><Input id="bp-p" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-48" /></Field>
          <Field label="Lý do" htmlFor="bp-r"><Input id="bp-r" value={reason} onChange={(e) => setReason(e.target.value)} className="w-72" /></Field>
          <Button disabled={!phone} loading={block.isPending} onClick={() => block.mutate({ phone, reason }, { onSuccess: () => { setPhone(''); setReason(''); } })}>Chặn</Button>
        </div>
      </Card>
      <DataTable rows={q.data} rowKey={(r) => r.phoneHash} loading={q.isFetching} columns={[
        { key: 'p', header: 'SĐT (đã che)', render: (r) => r.phoneMasked },
        { key: 'r', header: 'Lý do', render: (r) => r.reason },
        { key: 'by', header: 'Người chặn', render: (r) => r.createdBy },
        { key: 'at', header: 'Lúc', render: (r) => dateTime(r.createdAt) },
        { key: 'a', header: '', render: (r) => me?.role === 'admin' && <Button size="sm" variant="ghost" onClick={() => unblock.mutate(r.phoneHash)}>Bỏ chặn</Button> },
      ]} />
    </>
  );
}

export function ReviewsAdminPage() {
  const [status, setStatus] = useState('PENDING');
  const q = useAQuery(['reviews', status], () => A.customers.reviews(status || undefined));
  const mod = useAMutation((v: { id: number; status?: 'APPROVED' | 'HIDDEN'; reply?: string }) => A.customers.moderateReview(v.id, { status: v.status, reply: v.reply }), 'Đã cập nhật đánh giá');
  const [reply, setReply] = useState<Record<number, string>>({});
  return (
    <>
      <PageHeader title="Đánh giá" sub="Kiểm duyệt trước khi hiện; nội dung hiển thị dạng text để chống XSS (TC-SEC-02)" />
      <Tabs items={TABS} />
      <Toolbar>
        <Select aria-label="Trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}><option value="PENDING">Chờ duyệt</option><option value="APPROVED">Đã duyệt</option><option value="HIDDEN">Đã ẩn</option><option value="">Tất cả</option></Select>
      </Toolbar>
      <div className="grid gap-3 lg:grid-cols-2">
        {q.data?.map((r: AdminReview) => (
          <Card key={r.id} title={<>{r.productName} <Stars value={r.rating} size={14} /></>} actions={<Badge tone={r.status === 'APPROVED' ? 'ok' : r.status === 'PENDING' ? 'warn' : 'neutral'}>{r.status === 'APPROVED' ? 'Đã duyệt' : r.status === 'PENDING' ? 'Chờ duyệt' : 'Đã ẩn'}</Badge>}>
            <p className="text-sm text-ink-2">{r.authorName} · {dateTime(r.createdAt)}</p>
            <p className="mt-1 whitespace-pre-line text-sm">{r.content}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {r.status !== 'APPROVED' && <Button size="sm" onClick={() => mod.mutate({ id: r.id, status: 'APPROVED' })}>Duyệt</Button>}
              {r.status !== 'HIDDEN' && <Button size="sm" variant="outline" onClick={() => mod.mutate({ id: r.id, status: 'HIDDEN' })}>Ẩn</Button>}
            </div>
            <div className="mt-2 flex gap-2">
              <Input aria-label="Trả lời" placeholder="Cửa hàng trả lời…" value={reply[r.id] ?? r.reply ?? ''} onChange={(e) => setReply({ ...reply, [r.id]: e.target.value })} className="h-10" />
              <Button size="sm" variant="outline" onClick={() => mod.mutate({ id: r.id, reply: reply[r.id] ?? '' })}>Gửi</Button>
            </div>
          </Card>
        ))}
      </div>
      {q.data && !q.data.length && <p className="text-sm text-ink-2">Không có đánh giá.</p>}
    </>
  );
}

export function ContactMessagesPage() {
  const q = useAQuery(['messages'], A.customers.messages);
  const upd = useAMutation((v: { id: number; s: ContactMessage['status'] }) => A.customers.updateMessage(v.id, v.s), 'Đã cập nhật');
  return (
    <>
      <PageHeader title="Liên hệ & khiếu nại" sub="Xác nhận trong 24 giờ, phản hồi phương án trong 3 ngày làm việc (trang Giải quyết khiếu nại)" />
      <Tabs items={TABS} />
      <div className="space-y-2">
        {q.data?.map((m) => (
          <Card key={m.id} title={<>{m.trackingCode} · {m.kind === 'COMPLAINT' ? 'Khiếu nại' : 'Câu hỏi'}</>} actions={<Select aria-label="Trạng thái" value={m.status} onChange={(e) => upd.mutate({ id: m.id, s: e.target.value as ContactMessage['status'] })} className="h-9 w-auto"><option value="NEW">Mới</option><option value="IN_PROGRESS">Đang xử lý</option><option value="DONE">Xong</option></Select>}>
            <p className="text-sm text-ink-2">{m.name} · {m.contact} · {dateTime(m.createdAt)}{m.orderCode ? ` · đơn ${m.orderCode}` : ''}</p>
            <p className="mt-1 whitespace-pre-line text-sm">{m.message}</p>
          </Card>
        ))}
        {q.data && !q.data.length && <p className="text-sm text-ink-2">Chưa có tin nhắn. Thử gửi ở trang Liên hệ của cửa hàng.</p>}
      </div>
    </>
  );
}

export function DataRequestsPage() {
  const q = useAQuery(['data-requests'], A.customers.dataRequests);
  const resolve = useAMutation((id: number) => A.customers.resolveDataRequest(id), 'Đã xử lý — hồ sơ được ẩn danh hóa, đơn hàng giữ theo nghĩa vụ lưu giao dịch');
  return (
    <>
      <PageHeader title="Yêu cầu dữ liệu cá nhân" sub="Tải dữ liệu / xóa tài khoản — hạn 72 giờ (FR-20)" />
      <Tabs items={TABS} />
      <DataTable rows={q.data} rowKey={(r) => r.id} loading={q.isFetching} empty="Không có yêu cầu" columns={[
        { key: 'e', header: 'Khách', render: (r) => r.customerEmail },
        { key: 'k', header: 'Loại', render: (r) => (r.kind === 'DELETE' ? 'Xóa tài khoản' : 'Tải dữ liệu') },
        { key: 'at', header: 'Gửi lúc', render: (r) => dateTime(r.createdAt) },
        { key: 'due', header: 'Hạn', render: (r) => dateTime(r.dueAt) },
        { key: 's', header: 'Trạng thái', render: (r) => <Badge tone={r.status === 'DONE' ? 'ok' : 'warn'}>{r.status === 'DONE' ? 'Đã xử lý' : 'Đang mở'}</Badge> },
        { key: 'a', header: '', render: (r) => r.status === 'OPEN' && <Button size="sm" onClick={() => resolve.mutate(r.id)}>Xử lý</Button> },
      ]} />
    </>
  );
}

export function ContentAdminPage() {
  const pages = useAQuery(['pages'], A.customers.pages);
  const faq = useAQuery(['faq'], A.customers.faq);
  const savePage = useAMutation((v: { slug: string; title: string; markdown: string }) => A.customers.savePage(v.slug, v), 'Đã lưu trang');
  const saveFaq = useAMutation((v: FaqItem[]) => A.customers.saveFaq(v), 'Đã lưu FAQ');
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [md, setMd] = useState('');
  const [items, setItems] = useState<FaqItem[]>([]);
  useEffect(() => {
    if (pages.data?.length && !slug) setSlug(pages.data[0].slug);
  }, [pages.data, slug]);
  useEffect(() => {
    const p = pages.data?.find((x) => x.slug === slug);
    if (p) { setTitle(p.title); setMd(p.markdown); }
  }, [slug, pages.data]);
  useEffect(() => { if (faq.data) setItems(faq.data); }, [faq.data]);
  if (!pages.data) return <Spinner />;
  return (
    <>
      <PageHeader title="Trang chính sách & FAQ" sub="Nội dung do BA viết (thư mục BA/noi-dung), QA kiểm tra theo checklist 22.4" />
      <Tabs items={TABS} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Soạn trang" actions={<Button size="sm" loading={savePage.isPending} onClick={() => savePage.mutate({ slug, title, markdown: md })}>Lưu</Button>}>
          <div className="grid gap-3">
            <Select aria-label="Trang" value={slug} onChange={(e) => setSlug(e.target.value)}>{pages.data.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</Select>
            <Input aria-label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Textarea aria-label="Nội dung markdown" rows={18} value={md} onChange={(e) => setMd(e.target.value)} className="font-mono text-sm" />
          </div>
        </Card>
        <Card title="Xem trước"><div className="max-h-[70vh] overflow-y-auto"><h2 className="text-2xl font-bold">{title}</h2><Markdown source={md} /></div></Card>
        <Card title="FAQ" className="xl:col-span-2" actions={<><Button size="sm" variant="outline" onClick={() => setItems([...items, { id: Date.now(), question: '', answer: '' }])}>Thêm câu</Button><Button size="sm" loading={saveFaq.isPending} onClick={() => saveFaq.mutate(items)}>Lưu FAQ</Button></>}>
          <ul className="space-y-2">
            {items.map((f, i) => (
              <li key={f.id} className="grid gap-2 rounded-xl bg-day p-2 md:grid-cols-[1fr_2fr_auto]">
                <Input aria-label="Câu hỏi" value={f.question} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, question: e.target.value } : x)))} />
                <Textarea aria-label="Trả lời" rows={2} value={f.answer} onChange={(e) => setItems(items.map((x, k) => (k === i ? { ...x, answer: e.target.value } : x)))} />
                <Button size="sm" variant="ghost" onClick={() => setItems(items.filter((_, k) => k !== i))}>Xóa</Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
