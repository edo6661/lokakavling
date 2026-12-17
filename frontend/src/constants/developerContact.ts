export const DEVELOPER_CONTACT = {
  whatsapp: '6289649762100',
  email: 'muhammadridho5654@gmail.com',
  linkedin: 'https://www.linkedin.com/in/muhammad-ridho-81890720a/',
  cvPath: '/cv.pdf',
} as const;

/** Build a WhatsApp chat URL with an encoded pre-filled message. */
export function buildWhatsappUrl(message: string): string {
  return `https://wa.me/${DEVELOPER_CONTACT.whatsapp}?text=${encodeURIComponent(message)}`;
}
