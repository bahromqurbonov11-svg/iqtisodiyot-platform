
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PasswordInput } from '@/components/ui';
import { supabase } from '@/services/supabase';
import { tr, useI18n } from '@/i18n';

export function ResetPasswordPage() {
  useI18n();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (password.length < 8) {
      setError(tr('Parol kamida 8 ta belgidan iborat bo‘lishi kerak.'));
      return;
    }

    if (password !== confirmPassword) {
      setError(tr('Parollar bir xil emas.'));
      return;
    }

    setLoading(true);

    try {
      const { data, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !data.session) {
        throw new Error(
          tr('Tiklash sessiyasi topilmadi. Yangi tiklash havolasini so‘rang.')
        );
      }

      const { error: updateError } =
        await supabase.auth.updateUser({ password });

      if (updateError) {
        throw updateError;
      }

      setMessage(tr('Parol muvaffaqiyatli yangilandi.'));
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tr('Parolni yangilashda xatolik yuz berdi.')
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        maxWidth: 440,
        margin: '70px auto',
        padding: 24,
      }}
    >
      <h1>{tr('Yangi parol o‘rnatish')}</h1>

      <p className="muted mt-3">
        {tr('Hisobingiz uchun yangi parol belgilang.')}
      </p>

      <form onSubmit={handleSubmit} className="mt-4">
        <div className="field">
          <label htmlFor="new-password">
            {tr('Yangi parol')}
          </label>

          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <div className="field mt-3">
          <label htmlFor="confirm-password">
            {tr('Parolni takrorlang')}
          </label>

          <PasswordInput
            id="confirm-password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            required
          />
        </div>

        {error && (
          <p className="text-danger mt-3" role="alert">
            {error}
          </p>
        )}

        {message && (
          <p className="text-success mt-3" role="status">
            {message}
          </p>
        )}

        <button
          type="submit"
          className="btn btn--primary btn--md mt-4"
          disabled={loading}
        >
          {loading
            ? tr('Saqlanmoqda...')
            : tr('Yangi parolni saqlash')}
        </button>
      </form>

      <p className="mt-4">
        <Link to="/kirish" className="link">
          {tr('Kirish sahifasiga qaytish')}
        </Link>
      </p>
    </div>
  );
}
