/**
 * TÀI KHOẢN KHÁCH (kính nhẹ — 26.1): đơn của tôi · sổ địa chỉ (SĐT không xác thực, 23.5) · yêu thích · trả hàng ·
 * hồ sơ · dữ liệu cá nhân (tải dữ liệu, yêu cầu xóa trong 72 giờ — Luật 91/2025, FR-20).
 */
import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Download, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/controllers/useAuth';
import { useAddresses, useChangePassword, usePrivacy, useProfile, useWishlist } from '@/controllers/useAccount';
import { useMyOrders, useMyReturns } from '@/controllers/useOrders';
import { useArea } from '@/controllers/useArea';
import { useToast } from '@/controllers/useToast';
import { ACCOUNT_NAV } from '@/config/site';
import { Badge, Button, EmptyState, ErrorBox, Field, Input, Pagination, Select, Spinner, Textarea } from '../../components/common/ui';
import { ConfirmDialog, Modal } from '../../components/common/overlay';
import { LoginButton, OrderStatusBadge } from '../../components/store/bits';
import { ProductCard } from '../../components/store/product';
import { cn } from '@/lib/cn';
import { date, dateTime, money } from '@/lib/format';
import { downloadText } from '@/lib/csv';
import { maskPhone } from '@/lib/phone';
import { addressSchema, changePasswordSchema, profileSchema, type Address, type AddressForm, type ChangePasswordForm, type ProfileForm } from '@/models/user';
import { ApiError } from '@/services/http';
import { ORDER_STATUS_LABEL, RETURN_REASON_LABEL } from '@/models/order';

export function AccountLayout() {
  const { me, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!me)
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <h1 className="text-2xl font-bold">Đăng nhập để xem tài khoản</h1>
        <p className="mt-2 text-ink-2">Khách vãng lai vẫn <Link to="/tra-cuu-don" className="underline">tra cứu đơn</Link> được bằng mã đơn + số điện thoại.</p>
        <div className="mt-6 flex justify-center"><LoginButton next={loc.pathname} /></div>
      </div>
    );
  return (
    <div className="pt-5">
      <h1 className="font-heading text-3xl font-extrabold uppercase">Tài khoản</h1>
      <p className="text-ink-2">{me.fullName} · {me.email}</p>
      <div className="mt-4 grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Menu tài khoản" className="no-scrollbar -mx-3 flex gap-1 overflow-x-auto px-3 lg:mx-0 lg:flex-col lg:px-0">
          {ACCOUNT_NAV.map((a) => (
            <NavLink key={a.to} to={a.to} className={({ isActive }) => cn('flex h-11 shrink-0 items-center rounded-xl px-3 font-medium', isActive ? 'bg-white font-bold text-accent ring-1 ring-rule' : 'hover:bg-white/60')}>
              {a.label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}

export function AccountIndex() {
  return <Navigate to="/tai-khoan/don-hang" replace />;
}

/* ------------------------------------------------------------------ đơn của tôi */
export function MyOrdersPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const q = useMyOrders(page, status || undefined);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Đơn của tôi</h2>
        <Select aria-label="Lọc trạng thái" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="h-11 w-auto">
          <option value="">Tất cả trạng thái</option>
          {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      {q.isLoading && <Spinner />}
      {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
      {q.data && !q.data.items.length && <EmptyState title="Chưa có đơn nào" action={<Link to="/" className="font-semibold underline">Đi chợ ngay</Link>} />}
      <ul className="space-y-3">
        {q.data?.items.map((o) => (
          <li key={o.id}>
            <Link to={`/tai-khoan/don-hang/${o.code}`} className="block rounded-md bg-white p-4 ring-1 ring-rule hover:shadow-md">
              <div className="flex flex-wrap items-center gap-2">
                <b className="text-lg">{o.code}</b>
                <OrderStatusBadge status={o.status} />
                <span className="ml-auto font-bold tabular">{money(o.total)}</span>
              </div>
              <p className="mt-1 text-sm text-ink-2">{dateTime(o.createdAt)} · {o.deliveryLabel} · {o.itemCount} món</p>
              <p className="truncate text-sm">{o.firstItems.join(', ')}</p>
            </Link>
          </li>
        ))}
      </ul>
      {q.data && <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={setPage} />}
    </section>
  );
}

/* ------------------------------------------------------------------ sổ địa chỉ */
function AddressDialog({ open, onClose, editing }: { open: boolean; onClose: () => void; editing: Address | null }) {
  const { provinces } = useArea();
  const { create, update } = useAddresses();
  const toast = useToast();
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<AddressForm>({
    resolver: zodResolver(addressSchema),
    defaultValues: editing ? { receiverName: editing.receiverName, phone: editing.phone, provinceCode: editing.provinceCode, wardCode: editing.wardCode, street: editing.street, isDefault: editing.isDefault } : { receiverName: '', phone: '', provinceCode: 'HN', wardCode: '', street: '', isDefault: false },
  });
  const prov = provinces.find((p) => p.code === watch('provinceCode'));
  const m = editing ? update : create;
  const save = handleSubmit((v) => {
    const opts = { onSuccess: () => { toast.ok('Đã lưu địa chỉ'); onClose(); }, onError: (e: Error) => toast.err(e.message) };
    if (editing) update.mutate({ id: editing.id, v }, opts);
    else create.mutate(v, opts);
  });
  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Sửa địa chỉ' : 'Thêm địa chỉ'} footer={<Button loading={m.isPending} onClick={save}>Lưu</Button>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên người nhận" htmlFor="ad-n" error={errors.receiverName?.message} required><Input id="ad-n" {...register('receiverName')} /></Field>
        <Field label="Số điện thoại" htmlFor="ad-p" error={errors.phone?.message} hint="Chỉ kiểm tra định dạng, không gửi OTP" required><Input id="ad-p" type="tel" inputMode="numeric" {...register('phone')} /></Field>
        <Field label="Tỉnh/thành" htmlFor="ad-pr" required>
          <Select id="ad-pr" {...register('provinceCode', { onChange: () => setValue('wardCode', '') })}>{provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select>
        </Field>
        <Field label="Phường/xã" htmlFor="ad-w" error={errors.wardCode?.message} required>
          <Select id="ad-w" {...register('wardCode')}><option value="">— Chọn —</option>{prov?.wards.map((w) => <option key={w.code} value={w.code}>{w.name}</option>)}</Select>
        </Field>
        <Field label="Số nhà, tên đường" htmlFor="ad-s" error={errors.street?.message} className="sm:col-span-2" required><Input id="ad-s" {...register('street')} /></Field>
        <label className="flex min-h-11 items-center gap-3 sm:col-span-2"><input type="checkbox" className="size-5 accent-[var(--accent)]" {...register('isDefault')} /> Đặt làm mặc định</label>
      </div>
    </Modal>
  );
}

export function AddressesPage() {
  const { list, remove } = useAddresses();
  const [editing, setEditing] = useState<Address | null>(null);
  const [open, setOpen] = useState(false);
  const [del, setDel] = useState<Address | null>(null);
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xl font-bold">Sổ địa chỉ</h2>
        <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => { setEditing(null); setOpen(true); }}>Thêm địa chỉ</Button>
      </div>
      {list.isLoading && <Spinner />}
      {list.data && !list.data.length && <EmptyState title="Chưa có địa chỉ" icon={<MapPin className="size-8" aria-hidden />}>Địa chỉ được lưu khi bạn đặt hàng hoặc thêm ở đây.</EmptyState>}
      <ul className="grid gap-3 md:grid-cols-2">
        {list.data?.map((a) => (
          <li key={a.id} className="rounded-md bg-white p-4 ring-1 ring-rule">
            <p className="font-semibold">{a.receiverName} {a.isDefault && <Badge tone="ok">Mặc định</Badge>}</p>
            {/* che số khi hiển thị (23.5) */}
            <p className="text-sm text-ink-2">{maskPhone(a.phone)}</p>
            <p className="text-sm">{a.street}, {a.wardName}, {a.provinceName}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="outline" icon={<Pencil className="size-3.5" aria-hidden />} onClick={() => { setEditing(a); setOpen(true); }}>Sửa</Button>
              <Button size="sm" variant="danger" icon={<Trash2 className="size-3.5" aria-hidden />} onClick={() => setDel(a)}>Xóa</Button>
            </div>
          </li>
        ))}
      </ul>
      {open && <AddressDialog open={open} onClose={() => setOpen(false)} editing={editing} />}
      <ConfirmDialog open={Boolean(del)} onClose={() => setDel(null)} danger title="Xóa địa chỉ này?" confirmLabel="Xóa" loading={remove.isPending} onConfirm={() => remove.mutate(del!.id, { onSuccess: () => setDel(null) })}>
        Các đơn đã đặt vẫn giữ địa chỉ cũ (snapshot).
      </ConfirmDialog>
    </section>
  );
}

/* ------------------------------------------------------------------ yêu thích */
export function WishlistPage() {
  const w = useWishlist();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Yêu thích</h2>
      {w.list.isLoading && <Spinner />}
      {w.list.data && !w.list.data.length && <EmptyState title="Chưa có sản phẩm yêu thích">Bấm biểu tượng trái tim trên thẻ sản phẩm để lưu.</EmptyState>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{w.list.data?.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ trả hàng */
export function MyReturnsPage() {
  const q = useMyReturns();
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Yêu cầu trả hàng</h2>
      <p className="mb-3 text-sm text-ink-2">Tạo yêu cầu ở trang chi tiết đơn (trong 24 giờ sau khi giao). <Link to="/trang/doi-tra" className="underline">Chính sách đổi trả</Link></p>
      {q.isLoading && <Spinner />}
      {q.data && !q.data.length && <EmptyState title="Chưa có yêu cầu trả hàng" />}
      <ul className="space-y-3">
        {q.data?.map((r) => (
          <li key={r.id} className="rounded-md bg-white p-4 ring-1 ring-rule">
            <p className="flex flex-wrap items-center gap-2">
              <Link to={`/tai-khoan/don-hang/${r.orderCode}`} className="font-bold underline">{r.orderCode}</Link>
              <Badge tone={r.status === 'APPROVED' ? 'ok' : r.status === 'REJECTED' ? 'bad' : 'warn'}>{r.status === 'REQUESTED' ? 'Chờ duyệt' : r.status === 'APPROVED' ? 'Đã duyệt' : 'Từ chối'}</Badge>
              <span className="text-sm text-ink-2">{date(r.createdAt)}</span>
            </p>
            <p className="mt-1 text-sm">{RETURN_REASON_LABEL[r.reason]} · {r.resolution === 'REFUND' ? 'Hoàn tiền' : 'Đổi hàng mới'} — {r.description}</p>
            {r.decisionNote && <p className="text-sm text-ink-2">Phản hồi: {r.decisionNote}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ hồ sơ */
export function ProfilePage() {
  const { me } = useAuth();
  const m = useProfile();
  const toast = useToast();
  const { register, handleSubmit, formState: { errors } } = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), defaultValues: { fullName: me?.fullName ?? '', phone: me?.phone ?? '', analyticsConsent: me?.analyticsConsent ?? false } });
  return (
    <section className="max-w-lg">
      <h2 className="mb-3 text-xl font-bold">Hồ sơ</h2>
      <form noValidate className="space-y-4 rounded-md bg-white p-5 ring-1 ring-rule" onSubmit={handleSubmit((v) => m.mutate(v, { onSuccess: () => toast.ok('Đã lưu hồ sơ'), onError: (e) => toast.err(e.message) }))}>
        {me?.username && <Field label="Tên tài khoản" htmlFor="pf-u"><Input id="pf-u" value={me.username} readOnly disabled /></Field>}
        {me?.email && <Field label="Email" htmlFor="pf-e"><Input id="pf-e" value={me.email} readOnly disabled /></Field>}
        <Field label="Họ tên" htmlFor="pf-n" error={errors.fullName?.message} required><Input id="pf-n" {...register('fullName')} /></Field>
        <Field label="Số điện thoại" htmlFor="pf-p" error={errors.phone?.message}><Input id="pf-p" type="tel" inputMode="numeric" {...register('phone')} /></Field>
        {/* ô đồng ý riêng, KHÔNG tích sẵn (22.1) */}
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-0.5 size-5 accent-[var(--accent)]" {...register('analyticsConsent')} /> Cho phép ghi sự kiện ẩn danh (xem/thêm giỏ) để cải thiện cửa hàng. Không chứa thông tin cá nhân.</label>
        <Button type="submit" loading={m.isPending}>Lưu</Button>
      </form>
      {me?.hasPassword !== false && <ChangePasswordBlock />}
    </section>
  );
}

export function ChangePasswordBlock() {
  const m = useChangePassword();
  const [done, setDone] = useState(false);
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  return (
    <form
      noValidate
      className="mt-6 space-y-4 rounded-lg bg-white p-5 ring-1 ring-rule"
      onSubmit={handleSubmit((v) => {
        setDone(false);
        m.mutate(v, {
          onSuccess: () => {
            setDone(true);
            reset();
          },
          onError: (e) => {
            if (e instanceof ApiError && e.code === 'WRONG_PASSWORD') setError('currentPassword', { message: e.message });
            else if (e instanceof ApiError && e.fieldErrors?.newPassword) setError('newPassword', { message: e.fieldErrors.newPassword });
            else setError('root', { message: e.message });
          },
        });
      })}
    >
      <h3 className="font-bold">Đổi mật khẩu</h3>
      <Field label="Mật khẩu hiện tại" htmlFor="cp-cur" error={errors.currentPassword?.message} required><Input id="cp-cur" type="password" autoComplete="current-password" {...register('currentPassword')} /></Field>
      <Field label="Mật khẩu mới" htmlFor="cp-new" error={errors.newPassword?.message} hint="Tối thiểu 8 ký tự, có chữ và số" required><Input id="cp-new" type="password" autoComplete="new-password" {...register('newPassword')} /></Field>
      <Field label="Nhập lại mật khẩu mới" htmlFor="cp-new2" error={errors.confirmPassword?.message} required><Input id="cp-new2" type="password" autoComplete="new-password" {...register('confirmPassword')} /></Field>
      {errors.root?.message && <p role="alert" className="text-sm text-red-700">{errors.root.message}</p>}
      {done && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Đã đổi mật khẩu</p>}
      <p className="text-xs text-ink-2">Các thiết bị khác đang đăng nhập sẽ bị đăng xuất.</p>
      <Button type="submit" loading={m.isPending}>Đổi mật khẩu</Button>
    </form>
  );
}

/* ------------------------------------------------------------------ dữ liệu cá nhân */
export function PrivacyPage() {
  const { me, signOut } = useAuth();
  const p = usePrivacy();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  return (
    <section className="max-w-2xl space-y-4">
      <h2 className="text-xl font-bold">Dữ liệu cá nhân</h2>
      <div className="rounded-md bg-white p-5 ring-1 ring-rule">
        <h3 className="font-bold">Tải dữ liệu của tôi</h3>
        <p className="mt-1 text-sm text-ink-2">Tệp JSON gồm hồ sơ, sổ địa chỉ, lịch sử đơn và đánh giá của bạn.</p>
        <Button className="mt-3" variant="outline" icon={<Download className="size-4" aria-hidden />} loading={p.exportData.isPending}
          onClick={() => p.exportData.mutate(undefined, { onSuccess: (d) => { downloadText(`du-lieu-${me?.email}.json`, JSON.stringify(d, null, 2), 'application/json'); toast.ok('Đã tải dữ liệu'); } })}>
          Tải xuống
        </Button>
      </div>
      <div className="rounded-md bg-white p-5 ring-1 ring-red-200">
        <h3 className="font-bold text-red-800">Yêu cầu xóa tài khoản</h3>
        <p className="mt-1 text-sm text-ink-2">Xử lý trong 72 giờ (bản demo). Hồ sơ và sổ địa chỉ bị xóa; đơn hàng được ẩn danh hóa và giữ theo nghĩa vụ lưu dữ liệu giao dịch.</p>
        {p.requestDeletion.data && <p role="status" className="mt-2 rounded-xl bg-amber-50 p-3 text-sm">Đã ghi nhận. Hạn xử lý: {dateTime(p.requestDeletion.data.dueAt)}</p>}
        <Button className="mt-3" variant="danger" onClick={() => setOpen(true)} disabled={Boolean(p.requestDeletion.data)}>Gửi yêu cầu xóa</Button>
      </div>
      <ConfirmDialog open={open} onClose={() => setOpen(false)} danger title="Gửi yêu cầu xóa tài khoản?" confirmLabel="Gửi yêu cầu" loading={p.requestDeletion.isPending}
        onConfirm={() => p.requestDeletion.mutate(reason, { onSuccess: () => { setOpen(false); toast.ok('Đã gửi yêu cầu xóa'); } })}>
        <Field label="Lý do (không bắt buộc)" htmlFor="del-r"><Textarea id="del-r" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </ConfirmDialog>
      <Button variant="ghost" onClick={signOut}>Đăng xuất</Button>
    </section>
  );
}
