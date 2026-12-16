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
