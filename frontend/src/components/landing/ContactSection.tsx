import { ArrowUpRight, Check, Copy, FileText, Mail, MessageCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DEVELOPER_CONTACT, buildWhatsappUrl } from '../../constants/developerContact';

const ROW_CLASS =
  'group flex items-center justify-between gap-3 rounded-[12px] border border-[#E2DDD3] bg-white px-4 py-3 transition-colors hover:border-[#C5BDB0] hover:bg-[#FCFBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] focus-visible:ring-offset-2';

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
      className="scroll-mt-16 bg-white py-14 sm:py-18"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-8 rounded-[18px] border border-[#E2DDD3] bg-[#F6F4EF] p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-10 lg:p-10">
          {/* Left: Developer Intro & Primary Actions */}
          <div className="min-w-0 lg:col-span-6">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#9E5810]">
              {t('contact.eyebrow')}
            </p>
            <h2
              id="contact-heading"
              className="mt-2 text-2xl font-bold tracking-[-0.025em] text-[#16221F] sm:text-3xl"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {t('contact.title')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#52605C]">
              {t('contact.subtitle')}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#6E7B77]">
              {t('contact.note')}
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#14332D] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1E473F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] focus-visible:ring-offset-2"
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                {t('contact.cta.whatsapp')}
              </a>

              <a
                href={`mailto:${DEVELOPER_CONTACT.email}`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[#D5CFC3] bg-white px-4 text-sm font-semibold text-[#16221F] transition-colors hover:bg-[#FAF8F4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D] focus-visible:ring-offset-2"
              >
                <Mail className="size-4" aria-hidden="true" />
                {t('contact.cta.email')}
              </a>
            </div>
          </div>

          {/* Right: Structured Contact & Profile Rows */}
          <div className="flex min-w-0 flex-col gap-2.5 lg:col-span-6">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={ROW_CLASS}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-[#14332D]/8 text-[#14332D]">
                  <MessageCircle className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6E7B77]">
                    {t('contact.channels.whatsappLabel')}
                  </p>
                  <p className="truncate text-sm font-semibold text-[#16221F]">
                    +62 896-4976-2100
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 shrink-0 text-[#6E7B77] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#14332D]" aria-hidden="true" />
            </a>

            <div className={ROW_CLASS}>
              <a
                href={`mailto:${DEVELOPER_CONTACT.email}`}
                className="flex min-w-0 flex-1 items-center gap-3 focus-visible:outline-none"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-[#14332D]/8 text-[#14332D]">
                  <Mail className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6E7B77]">
                    {t('contact.channels.emailLabel')}
                  </p>
                  <p className="truncate text-sm font-semibold text-[#16221F]">
                    {DEVELOPER_CONTACT.email}
                  </p>
                </div>
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border border-[#E2DDD3] bg-[#FAF8F4] px-2.5 text-xs font-semibold text-[#16221F] transition-colors hover:bg-[#EFECE4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14332D]"
              >
                {copied ? (
                  <Check className="size-3.5 text-[#15803D]" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5 text-[#52605C]" aria-hidden="true" />
                )}
                {copied ? t('contact.cta.emailCopied') : t('contact.cta.copyEmail')}
              </button>
            </div>

            <a
              href={DEVELOPER_CONTACT.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className={ROW_CLASS}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-[#14332D]/8 text-xs font-bold text-[#14332D]">
                  in
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6E7B77]">
                    {t('contact.channels.linkedinLabel')}
                  </p>
                  <p className="truncate text-sm font-semibold text-[#16221F]">
                    linkedin.com/in/muhammad-ridho
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 shrink-0 text-[#6E7B77] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#14332D]" aria-hidden="true" />
            </a>

            <a
              href={DEVELOPER_CONTACT.cvPath}
              target="_blank"
              rel="noopener noreferrer"
              className={ROW_CLASS}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-[#C87D32]/12 text-[#9E5810]">
                  <FileText className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#6E7B77]">
                    {t('contact.channels.cvLabel')}
                  </p>
                  <p className="truncate text-sm font-semibold text-[#16221F]">
                    {t('contact.channels.cvValue')}
                  </p>
                </div>
              </div>
              <ArrowUpRight className="size-4 shrink-0 text-[#6E7B77] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#14332D]" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
