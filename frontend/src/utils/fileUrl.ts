export const isBuktiPdfUrl = (url: string): boolean => {
  const lower = url.toLowerCase();
  const path = lower.split('?')[0];
  return (
    path.endsWith('.pdf') ||
    lower.includes('application/pdf') ||
    lower.includes('/raw/upload/') ||
    lower.includes('format=pdf')
  );
};
