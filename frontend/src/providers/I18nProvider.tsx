import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import i18n, { i18nReady } from '../i18n';
import PageLoader from '../pages/PageLoader';

interface I18nProviderProps {
  children: ReactNode;
}

export function I18nProvider({ children }: I18nProviderProps) {
  const [ready, setReady] = useState<boolean>(() => i18n.isInitialized);

  useEffect(() => {
    let active = true;
    void i18nReady.then(() => {
      if (active) {
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (!ready) {
    return <PageLoader />;
  }

  return (
    <I18nextProvider i18n={i18n}>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </I18nextProvider>
  );
}

export default I18nProvider;
