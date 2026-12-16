import { storage } from './storage';

export const isBuktiPdfUrl = (url: string): boolean => {
  if (typeof url !== 'string') return false;
  const lower = url.toLowerCase();
  const path = lower.split('?')[0];
  return (
    path.endsWith('.pdf') ||
    lower.includes('application/pdf') ||
    lower.includes('/raw/upload/') ||
    lower.includes('format=pdf')
  );
};

export const isDirectFileUrl = (url: string): boolean => {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/uploads/seed/public/')
  );
};

async function fetchAuthFileBlob(url: string): Promise<Blob> {
  const token = storage.getToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.blob();
}

/**
 * Opens a protected `/uploads/*` or `/api/v1/files/*` URL in a new browser tab
 * using an authenticated fetch + `blob:` URL, or opens public/external URLs directly.
 */
export async function openAuthFileInNewTab(url: string | null | undefined): Promise<boolean> {
  if (!url) return false;

  if (isDirectFileUrl(url)) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  }

  // Open tab synchronously on user gesture to avoid popup blockers
  const newTab = window.open('about:blank', '_blank');
  try {
    const blob = await fetchAuthFileBlob(url);
    const objectUrl = URL.createObjectURL(blob);
    if (newTab) {
      newTab.opener = null;
      newTab.location.href = objectUrl;
    } else {
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
    }
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
    return true;
  } catch {
    if (newTab && !newTab.closed) {
      newTab.close();
    }
    return false;
  }
}

/**
 * Downloads a protected `/uploads/*` or `/api/v1/files/*` URL via authenticated fetch
 * and revocable `blob:` URL, or triggers a direct download for public/blob URLs.
 */
export async function downloadAuthFile(
  url: string | null | undefined,
  filename?: string,
): Promise<boolean> {
  if (!url) return false;

  const fallbackName = url.split('?')[0].split('/').pop() || 'dokumen';
  const resolvedName = filename || fallbackName;

  const triggerDownload = (href: string) => {
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = resolvedName;
    anchor.rel = 'noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  if (isDirectFileUrl(url)) {
    triggerDownload(url);
    return true;
  }

  try {
    const blob = await fetchAuthFileBlob(url);
    const objectUrl = URL.createObjectURL(blob);
    triggerDownload(objectUrl);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1_000);
    return true;
  } catch {
    return false;
  }
}
