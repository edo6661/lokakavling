/** Links our storage returns: local and R2 files are relative, Cloudinary ones are absolute. */
export function isStoredFileUrl(value: string): boolean {
  if (/^https?:\/\/[^\s/]/i.test(value)) return true;
  return /^\/(uploads|api\/v1\/files)\/[^\s]+$/.test(value) && !value.includes("..");
}
