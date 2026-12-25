
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { Button, Notice, PasswordInput } from '@/components/ui';
import { paths } from '@/navigation/paths';
import { useAuth } from '@/services/auth/AuthContext';
import { AuthShell } from './AuthShell';
import { tr, useI18n } from '@/i18n';

export function LoginPage() {
  useI18n();
  const { provider } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (loading) return;

    setError(null);
    setLoading(true);

    const fd = new FormData(e.currentTarget);

    const login = String(fd.get('login') || '').trim();
    const password = String(fd.get('password') || '');

    if (!login || !password) {
      setError(tr('Login va parolni kiriting.'));
      setLoading(false);
      return;
    }

    try {
      const signedIn = await provider.signIn(login, password);
      const code = params.get('xona')?.toUpperCase();
      const room = params.get('battle') === '1' ? 'battle' : params.get('debat') === '1' ? 'debat' : null;
      const destination = room && code && /^[A-F0-9]{6}$/.test(code)
        ? paths.game(room) + '?xona=' + code : params.get('dars') === '1'
          ? (signedIn.role === 'admin' ? paths.adminLesson : paths.cabinetLesson) : paths.home;
      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr('Tizimga kirishda xatolik yuz berdi.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title={tr('Tizimga kirish')}
      subtitle={tr('Platformaga kirish uchun login va parolingizni kiriting.')}
      aside={
        <div className="auth__aside-inner">
          <div className="eyebrow eyebrow--light">
            {tr('Iqtisodiyot nazariyasi')}
          </div>

          <h2>{tr('Shaxsiy ta’lim kabinetingiz')}</h2>

          <p>
            {tr('Platformada o‘quv materiallari, mavzular, testlar va ta’limiy o‘yinlardan foydalaning.')}
          </p>

          <p>
            {tr('Ro‘yxatdan o‘tgan talabalar o‘z login va paroli orqali tizimga kiradilar.')}
          </p>
        </div>
      }
    >
      <form
        className="form mt-5"
        onSubmit={onSubmit}
      >
        <label className="field">
          <span>{tr('Login')}</span>

          <input
            name="login"
            autoComplete="username"
            placeholder={tr('Loginingizni kiriting')}
            required
          />
        </label>

        <div className="field">
          <label htmlFor="login-password">{tr('Parol')}</label>

          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            placeholder={tr('Parolingizni kiriting')}
            required
          />
        </div>

        {error && (
          <Notice kind="stage" title={tr('Kirishda xatolik')}>
            {error}
          </Notice>
        )}

        <Button
          type="submit"
          size="lg"
          block
          icon={<LogIn size={18} />}
          disabled={loading}
        >
          {loading ? tr('Tekshirilmoqda...') : tr('Kirish')}
        </Button>

        <p className="small center muted">
          {tr('Akkauntingiz yo‘qmi?')}{' '}
          <Link to={paths.register} className="link">
            {tr('Ro‘yxatdan o‘ting')}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
