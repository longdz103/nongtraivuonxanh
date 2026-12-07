/** ĐĂNG NHẬP / ĐĂNG KÝ khách hàng: tên tài khoản hoặc SĐT + mật khẩu, hoặc Google. Xong → quay lại ?next= */
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm, type FieldValues, type Path, type UseFormSetError } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/controllers/useAuth';
import { ApiError, errorMessage } from '@/services/http';
import { loginSchema, registerSchema, type LoginForm, type RegisterForm } from '@/models/user';
import { Button, Field, Input } from '../../components/common/ui';
import { Logo } from '../../components/common/Logo';
import { GoogleSignIn } from '../../components/store/GoogleSignIn';
import { env } from '@/config/env';
import { DEMO_PASSWORD, STAFF_QUICK_LOGIN } from '@/config/site';
import type { Me } from '@/models/user';

/** Chỉ cho quay về đường dẫn nội bộ (chặn open redirect qua ?next=https://…) */
function safeNext(raw: string | null): string {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}

function applyFieldErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>): boolean {
  const fe = err instanceof ApiError ? err.fieldErrors : undefined;
  if (!fe) return false;
  Object.entries(fe).forEach(([k, m]) => setError(k as Path<T>, { message: m }));
  return true;
}

function AuthShell({ title, children, footer }: { title: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl items-center gap-8 py-6 md:grid-cols-2 md:py-12">
      <div className="hidden md:block">
        <Logo variant="full" className="h-14 w-auto" />
        <p className="mt-6 font-heading text-3xl font-extrabold leading-tight text-ink">Rau sạch hái mỗi sáng,<br />giao tận bếp trong ngày.</p>
        <p className="mt-3 text-ink-2">Tạo tài khoản để lưu sổ địa chỉ, xem lại đơn hàng và mua lại chỉ với một chạm.</p>
      </div>
      <div className="rounded-lg bg-white p-6 shadow-sm ring-1 ring-rule sm:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        <div className="mt-6">{children}</div>
        <div className="mt-6 border-t border-rule pt-4 text-center text-sm text-ink-2">{footer}</div>
      </div>
    </div>
  );
}

function GoogleBlock({ next }: { next: string }) {
  const { loginWithGoogle } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-ink-2">
        <span className="h-px flex-1 bg-rule" /> hoặc <span className="h-px flex-1 bg-rule" />
      </div>
      <GoogleSignIn
        busy={busy}
        onCredential={async (idToken) => {
          setBusy(true);
          setError(null);
          try {
            await loginWithGoogle(idToken);
            nav(next, { replace: true });
          } catch (e) {
            setError(errorMessage(e));
          } finally {
            setBusy(false);
          }
        }}
      />
      {error && <p role="alert" className="mt-2 text-center text-sm text-red-700">{error}</p>}
    </>
  );
}

/** Đăng nhập nhanh tài khoản nhân viên mẫu (VITE_QUICK_LOGIN; BE cần DEMO_ACCOUNTS=true) */
function StaffQuickLogin({ onLogin }: { onLogin: (identifier: string, password: string) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div className="mt-6 rounded-lg bg-green-50 p-4 ring-1 ring-green-100">
      <p className="text-sm font-semibold">Đăng nhập nhanh cho nhân viên</p>
      <div className="mt-3 grid gap-2">
        {STAFF_QUICK_LOGIN.map((a) => (
          <Button
            key={a.username}
            variant="outline"
            loading={busy === a.username}
            disabled={busy !== null}
            onClick={async () => {
              setBusy(a.username);
              await onLogin(a.username, DEMO_PASSWORD).finally(() => setBusy(null));
            }}
          >
            {a.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function LoginPage() {
  const { me, login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginForm>({ resolver: zodResolver(loginSchema), defaultValues: { identifier: '', password: '' } });
  const toAdmin = next.startsWith('/admin');
  // nhân viên/admin dùng chung trang này; back-office là trang riêng (admin.html) nên tải lại hẳn
  const afterLogin = (user: Me) => {
    if (user.role !== 'customer') window.location.assign(toAdmin ? next : '/admin');
    else nav(toAdmin ? '/' : next, { replace: true });
  };
  const submit = async (identifier: string, password: string) => {
    setError(null);
    try {
      afterLogin(await login(identifier, password));
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  if (me && !toAdmin) return <Navigate to={next} replace />;
  return (
    <AuthShell
      title="Đăng nhập"
      footer={<>Chưa có tài khoản? <Link to={`/dang-ky?next=${encodeURIComponent(next)}`} className="font-semibold text-accent hover:underline">Đăng ký ngay</Link></>}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((v) => submit(v.identifier, v.password))}
      >
        <Field label="Tên tài khoản hoặc số điện thoại" htmlFor="li-id" error={errors.identifier?.message}>
          <Input id="li-id" autoComplete="username" autoCapitalize="none" autoFocus {...register('identifier')} />
        </Field>
        <Field label="Mật khẩu" htmlFor="li-pw" error={errors.password?.message}>
          <Input id="li-pw" type="password" autoComplete="current-password" {...register('password')} />
        </Field>
        {me && toAdmin && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Bạn đang đăng nhập bằng tài khoản khách hàng. Đăng nhập bằng tài khoản nhân viên để vào trang quản trị.</p>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <Button type="submit" block loading={isSubmitting}>Đăng nhập</Button>
        <p className="text-xs text-ink-2">Quên mật khẩu? Gọi hotline để cửa hàng hỗ trợ đặt lại.</p>
      </form>
      <GoogleBlock next={next} />
      {env.quickLogin && <StaffQuickLogin onLogin={submit} />}
    </AuthShell>
  );
}

export function RegisterPage() {
  const { me, register: signUp } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', username: '', phone: '', email: '', password: '', confirmPassword: '' },
  });
  if (me) return <Navigate to={next} replace />;
  return (
    <AuthShell
      title="Tạo tài khoản"
      footer={<>Đã có tài khoản? <Link to={`/dang-nhap?next=${encodeURIComponent(next)}`} className="font-semibold text-accent hover:underline">Đăng nhập</Link></>}
    >
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit(async (v) => {
          setError(null);
          try {
            await signUp(v);
            nav(next, { replace: true });
          } catch (e) {
            if (!applyFieldErrors(e, setFieldError)) setError(errorMessage(e));
          }
        })}
      >
        <Field label="Họ tên" htmlFor="rg-name" error={errors.fullName?.message} required className="sm:col-span-2">
          <Input id="rg-name" autoComplete="name" {...register('fullName')} />
        </Field>
        <Field label="Tên tài khoản" htmlFor="rg-user" error={errors.username?.message} hint="3–32 ký tự: chữ không dấu, số, . hoặc _" required>
          <Input id="rg-user" autoComplete="username" autoCapitalize="none" {...register('username')} />
        </Field>
        <Field label="Số điện thoại" htmlFor="rg-phone" error={errors.phone?.message} required>
          <Input id="rg-phone" type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} />
        </Field>
        <Field label="Email (không bắt buộc)" htmlFor="rg-email" error={errors.email?.message} className="sm:col-span-2">
          <Input id="rg-email" type="email" autoComplete="email" {...register('email')} />
        </Field>
        <Field label="Mật khẩu" htmlFor="rg-pw" error={errors.password?.message} hint="Tối thiểu 8 ký tự, có chữ và số" required>
          <Input id="rg-pw" type="password" autoComplete="new-password" {...register('password')} />
        </Field>
        <Field label="Nhập lại mật khẩu" htmlFor="rg-pw2" error={errors.confirmPassword?.message} required>
          <Input id="rg-pw2" type="password" autoComplete="new-password" {...register('confirmPassword')} />
        </Field>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2">
          <Button type="submit" block loading={isSubmitting}>Đăng ký</Button>
        </div>
      </form>
      <GoogleBlock next={next} />
    </AuthShell>
  );
}
