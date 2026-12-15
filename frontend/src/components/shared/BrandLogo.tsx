import { useState } from 'react';
import { cn } from '../../utils/cn';

export interface BrandLogoProps {
  variant?: 'mark' | 'full';
  theme?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MARK_SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
};

const TEXT_SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { title: string; sub: string }> = {
  sm: { title: 'text-base', sub: 'text-[9px]' },
  md: { title: 'text-lg', sub: 'text-[10px]' },
  lg: { title: 'text-xl', sub: 'text-[11px]' },
};

const InlineMonogram = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    aria-hidden="true"
    className={cn('shrink-0', className)}
  >
    <rect x="4" y="4" width="56" height="56" rx="14" fill="#14332D" />
    <rect
      x="8.5"
      y="8.5"
      width="47"
      height="47"
      rx="10"
      stroke="#C87D32"
      strokeOpacity="0.4"
      strokeWidth="1.25"
    />
    <path d="M16 46H48" stroke="#C87D32" strokeWidth="2.5" strokeLinecap="round" />
    <path
      d="M18 40V22L32 14L46 22"
      stroke="#F6F4EF"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M18 40H30" stroke="#F6F4EF" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M33 24V40" stroke="#C87D32" strokeWidth="3.2" strokeLinecap="round" />
    <path
      d="M44 25L34.5 32L44 39"
      stroke="#C87D32"
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const BrandLogo = ({
  variant = 'full',
  theme = 'light',
  size = 'md',
  className,
}: BrandLogoProps) => {
  const [imgFailed, setImgFailed] = useState(false);
  const markSize = MARK_SIZE_CLASSES[size];
  const textSize = TEXT_SIZE_CLASSES[size];

  return (
    <span
      className={cn('inline-flex items-center gap-2.5 select-none shrink-0', className)}
      aria-label="LokaKavling"
    >
      {!imgFailed ? (
        <img
          src="/brand/logo-mark.svg"
          alt=""
          aria-hidden="true"
          onError={() => setImgFailed(true)}
          className={cn(markSize, 'shrink-0 rounded-[10px] object-contain')}
        />
      ) : (
        <InlineMonogram className={markSize} />
      )}

      {variant === 'full' && (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              'font-bold tracking-tight',
              textSize.title,
              theme === 'dark' ? 'text-[#F6F4EF]' : 'text-[#14332D]'
            )}
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Loka<span className="text-[#C87D32]">Kavling</span>
          </span>
          <span
            className={cn(
              'font-semibold uppercase tracking-[0.16em] mt-0.5',
              textSize.sub,
              theme === 'dark' ? 'text-[#9CB3AC]' : 'text-[#52605C]'
            )}
          >
            Property ERP
          </span>
        </span>
      )}
    </span>
  );
};

export default BrandLogo;
