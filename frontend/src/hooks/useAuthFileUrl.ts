import { useEffect, useState } from 'react';
import { storage } from '../utils/storage';

const isDirectUrl = (url: string) => {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/uploads/seed/public/')
  );
};

export interface AuthFileUrlState {
  resolvedUrl: string | null;
  isLoading: boolean;
  hasError: boolean;
  mimeType: string | null;
}

/**
 * Resolves protected `/uploads/*` and `/api/v1/files/*` URLs via authenticated fetch
 * into revocable `blob:` URLs so `<img>` and `<iframe>` work without leaking JWTs in URLs.
 */
export function useAuthFileUrl(url: string | null | undefined): AuthFileUrlState {
  const [state, setState] = useState<AuthFileUrlState>(() => {
    if (!url) {
      return { resolvedUrl: null, isLoading: false, hasError: false, mimeType: null };
    }
    if (isDirectUrl(url)) {
      return { resolvedUrl: url, isLoading: false, hasError: false, mimeType: null };
    }
    return { resolvedUrl: null, isLoading: true, hasError: false, mimeType: null };
  });

  useEffect(() => {
    if (!url) {
      setState({ resolvedUrl: null, isLoading: false, hasError: false, mimeType: null });
      return;
    }

    if (isDirectUrl(url)) {
      setState({ resolvedUrl: url, isLoading: false, hasError: false, mimeType: null });
      return;
    }

    const controller = new AbortController();
    let objectUrl: string | null = null;

    setState({ resolvedUrl: null, isLoading: true, hasError: false, mimeType: null });

    const token = storage.getToken();
    fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setState({
          resolvedUrl: objectUrl,
          isLoading: false,
          hasError: false,
          mimeType: blob.type || res.headers.get('content-type'),
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setState({
          resolvedUrl: null,
          isLoading: false,
          hasError: true,
          mimeType: null,
        });
      });

    return () => {
      controller.abort();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [url]);

  return state;
}
