import { useTranslation } from 'react-i18next';

// i18n-ignore-next-line -- live demo host used as decorative browser chrome
const DEMO_HOST_CHROME = 'kavling.edawg.my.id';

interface FeatureScreenshotFrameProps {
  src: string;
  titleId: string;
  title: string;
  caption: string;
  alt: string;
}

export function FeatureScreenshotFrame({
  src,
  titleId,
  title,
  caption,
  alt,
}: FeatureScreenshotFrameProps) {
  return (
    <figure
      aria-labelledby={titleId}
      className="min-w-0 overflow-hidden rounded-[14px] border border-[#E2DDD3] bg-white shadow-sm"
    >
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2DDD3] px-4 py-3 sm:px-5">
        <span id={titleId} className="text-sm font-semibold text-[#16221F]">
          {title}
        </span>
        <span className="text-xs text-[#52605C]">{caption}</span>
      </figcaption>

      <div className="border-b border-[#E2DDD3] bg-[#F6F4EF] px-3 py-2">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-[#D5CEC0]" />
          <span aria-hidden="true" className="size-2.5 rounded-full bg-[#D5CEC0]" />
          <span aria-hidden="true" className="size-2.5 rounded-full bg-[#D5CEC0]" />
          <div className="ml-2 min-w-0 flex-1 truncate rounded-md border border-[#E2DDD3] bg-white px-2.5 py-1 font-mono text-[10px] text-[#52605C] sm:text-xs">
            {DEMO_HOST_CHROME}
          </div>
        </div>
      </div>

      <div className="bg-[#EFECE5]/60 p-2 sm:p-3">
        <div className="overflow-hidden rounded-[10px] border border-[#E2DDD3] bg-white">
          <img
            src={src}
            alt={alt}
            loading="lazy"
            decoding="async"
            className="block h-auto max-h-[20rem] w-full object-cover object-top sm:max-h-[27rem]"
          />
        </div>
      </div>
    </figure>
  );
}

export function DashboardAuditShot() {
  const { t } = useTranslation('landing');
  return (
    <FeatureScreenshotFrame
      src="/images/screenshots/03-dashboard.png"
      titleId="feature-shot-dashboard-title"
      title={t('features.moments.dashboard.shotTitle')}
      caption={t('features.shotCaption')}
      alt={t('features.moments.dashboard.shotAlt')}
    />
  );
}

export function KavlingSalesShot() {
  const { t } = useTranslation('landing');
  return (
    <FeatureScreenshotFrame
      src="/images/screenshots/04-kavling-sales.png"
      titleId="feature-shot-sales-title"
      title={t('features.moments.sales.shotTitle')}
      caption={t('features.shotCaption')}
      alt={t('features.moments.sales.shotAlt')}
    />
  );
}

export function SpkProjectShot() {
  const { t } = useTranslation('landing');
  return (
    <FeatureScreenshotFrame
      src="/images/screenshots/05-spk-project.png"
      titleId="feature-shot-spk-title"
      title={t('features.moments.spk.shotTitle')}
      caption={t('features.shotCaption')}
      alt={t('features.moments.spk.shotAlt')}
    />
  );
}

export function CustomerPortalShot() {
  const { t } = useTranslation('landing');
  return (
    <FeatureScreenshotFrame
      src="/images/screenshots/06-customer-portal.png"
      titleId="feature-shot-portal-title"
      title={t('features.moments.portal.shotTitle')}
      caption={t('features.shotCaption')}
      alt={t('features.moments.portal.shotAlt')}
    />
  );
}
