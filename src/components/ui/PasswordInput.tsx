import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { tr, useI18n } from '@/i18n';

/** Parol maydoni: ko‘zcha bosilsa yozilgan parol ko‘rinadi, yana bosilsa yashirinadi. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  useI18n();
  const [visible, setVisible] = useState(false);
  const label = visible ? tr('Parolni yashirish') : tr('Parolni ko‘rsatish');

  return (
    <div className="password-input">
      <input autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-input__toggle"
        aria-label={label}
        title={label}
        // Kursor parol maydonida qoladi, telefonda klaviatura yopilmaydi.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
      </button>
    </div>
  );
}
