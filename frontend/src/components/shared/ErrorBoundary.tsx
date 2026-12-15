import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon, Home, RotateCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import BrandLogo from './BrandLogo';

interface ErrorFallbackProps {
  onReload: () => void;
}

const ErrorFallback = ({ onReload }: ErrorFallbackProps) => {
  const { t } = useTranslation('common');

  return (
    <div className="min-h-screen bg-[#F6F4EF] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-[14px] border border-[#E2DDD3] bg-white p-8 text-center shadow-[0_18px_40px_-14px_rgba(20,51,45,0.14)]">
        <div className="flex justify-center mb-6">
          <BrandLogo variant="full" size="md" />
        </div>
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FCECEB] text-[#B43C32]">
          <AlertOctagon size={24} aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-[#16221F]">
          {t('errorBoundary.title')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#52605C]">
          {t('errorBoundary.description')}
        </p>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onReload}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#14332D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D473F] transition-colors cursor-pointer"
          >
            <RotateCw size={15} aria-hidden="true" />
            {t('errorBoundary.reload')}
          </button>
          <a
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-[10px] border border-[#E2DDD3] bg-white px-4 py-2.5 text-sm font-semibold text-[#16221F] hover:bg-[#EFECE5] transition-colors"
          >
            <Home size={15} aria-hidden="true" />
            {t('errorBoundary.backHome')}
          </a>
        </div>
      </div>
    </div>
  );
};

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught UI error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return <ErrorFallback onReload={this.handleReload} />;
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
