import { Check, Copy, ExternalLink, FileText, Mail, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_CONTACT, buildWhatsappUrl } from '../../constants/developerContact';

const TEXT_LINK_CLASS =
  'inline-flex min-h-9 items-center gap-1.5 rounded-sm text-sm text-[#52605C] underline-offset-4 transition-colors hover:text-[#14332D] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] focus-visible:ring-offset-2';

export function ContactSection() {
  const { t } = useTranslation('landing');
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(DEVELOPER_CONTACT.email);
      setCopied(true);
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    } catch {
      window.location.href = `mailto:${DEVELOPER_CONTACT.email}`;
    }
  };

  const whatsappUrl = buildWhatsappUrl(t('contact.cta.whatsappMessage'));

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="scroll-mt-16 bg-white py-14 sm:py-16"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl">
          <h2
            id="contact-heading"
            className="text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {t('contact.title')}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#52605C]">
            {t('contact.subtitle')}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#6E7B77]">
            {t('contact.note')}
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 lg:items-end">
          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] bg-[#14332D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E473F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] focus-visible:ring-offset-2 sm:w-auto"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              {t('contact.cta.whatsapp')}
            </a>

            <a
              href={`mailto:${DEVELOPER_CONTACT.email}`}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[10px] border border-[#D5CFC3] bg-white px-4 text-sm font-semibold text-[#16221F] transition-colors hover:bg-[#F6F4EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] focus-visible:ring-offset-2 sm:w-auto"
            >
              <Mail className="size-4" aria-hidden="true" />
              {t('contact.cta.email')}
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              className={TEXT_LINK_CLASS}
            >
              {copied ? (
                <Check className="size-3.5 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              {copied ? t('contact.cta.emailCopied') : t('contact.cta.copyEmail')}
            </button>

            <a
              href={DEVELOPER_CONTACT.cvPath}
              target="_blank"
              rel="noopener noreferrer"
              className={TEXT_LINK_CLASS}
            >
              <FileText className="size-3.5" aria-hidden="true" />
              {t('contact.cta.viewCv')}
            </a>

            <a
              href={DEVELOPER_CONTACT.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className={TEXT_LINK_CLASS}
            >
              {t('contact.cta.linkedin')}
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
