import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Modal from '../shared/Modal';
import Input from '../shared/Input';
import { DEMO_PASSWORD } from '../../constants/demoAccounts';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEmail?: string;
}

export function ForgotPasswordModal({
  isOpen,
  onClose,
  initialEmail = '',
}: ForgotPasswordModalProps) {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState('');
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError(t('forgotPassword.emailRequired'));
      return;
    }
    setError('');
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    const token = `LK-RST-${suffix}`;
    setGeneratedToken(token);
  };

  const handleClose = () => {
    setError('');
    setGeneratedToken(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('forgotPassword.title')} size="md">
      <div className="space-y-4">
        <p className="text-sm text-[#52605C]">{t('forgotPassword.subtitle')}</p>

        {!generatedToken ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label={t('forgotPassword.emailLabel')}
              name="resetEmail"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              error={error}
              placeholder={t('forgotPassword.emailPlaceholder')}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-[10px] border border-[#E2DDD3] bg-white px-4 py-2 text-sm font-semibold text-[#16221F] hover:bg-[#EFECE5] cursor-pointer"
              >
                {t('forgotPassword.close')}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#14332D] px-4 py-2 text-sm font-semibold text-[#F6F4EF] hover:bg-[#1D473F] cursor-pointer"
              >
                <KeyRound className="size-4" aria-hidden="true" />
                {t('forgotPassword.submit')}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[10px] border border-[#B8DFCA] bg-[#E8F5EE] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1B6B4F]">
                {t('forgotPassword.tokenLabel')}
              </p>
              <p className="mt-1 font-mono text-base font-bold text-[#14332D]">{generatedToken}</p>
            </div>

            <div className="rounded-[10px] border border-[#F3D4A8] bg-[#FEF4E6] p-4 text-xs leading-relaxed text-[#9E5810]">
              <p>{t('forgotPassword.demoNotice')}</p>
              <code className="mt-1.5 inline-block rounded border border-[#F3D4A8] bg-white px-2 py-0.5 font-mono font-bold text-[#14332D]">
                {DEMO_PASSWORD}
              </code>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-[10px] bg-[#14332D] px-4 py-2 text-sm font-semibold text-[#F6F4EF] hover:bg-[#1D473F] cursor-pointer"
              >
                {t('forgotPassword.close')}
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
