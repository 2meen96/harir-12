import type { AppointmentRecord, BookingSource, BookingTimeSlot } from '../services/firebase';

export const TIME_SLOT_LABELS_AR: Record<BookingTimeSlot, string> = {
  morning: 'صباحاً (10:00 ص – 1:00 م)',
  afternoon: 'ظهراً (1:00 م – 5:00 م)',
  evening: 'مساءً (5:00 م – 9:00 م)'
};

export const BOOKING_SOURCE_LABELS_AR: Record<BookingSource, string> = {
  mobile: 'حجز أونلاين (موبايل)',
  in_clinic: 'استشارة داخل العيادة'
};

export const APPOINTMENT_STATUS_LABELS_AR: Record<
  AppointmentRecord['status'],
  string
> = {
  pending: 'طلب جديد',
  confirmed: 'موعد مؤكد',
  completed: 'تمت الجلسة',
  cancelled: 'ملغي'
};

export function generateBookingRef(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `AES-${num}`;
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = (raw || '').replace(/[^\d]/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  return digits;
}

export function buildWhatsAppBookingMessage(params: {
  clinicName: string;
  bookingRef: string;
  patientName: string;
  patientPhone: string;
  serviceTitleAr: string;
  date: string;
  timeSlot: BookingTimeSlot;
  bookingSource: BookingSource;
  consultationSummary?: string;
  notes?: string;
}): string {
  const lines = [
    `مرحباً ${params.clinicName}، أرغب بتأكيد حجز موعد تجميلي:`,
    ``,
    `رقم الطلب: ${params.bookingRef}`,
    `الاسم: ${params.patientName}`,
    `رقم الهاتف: ${params.patientPhone}`,
    `الخدمة: ${params.serviceTitleAr}`,
    `الموعد المقترح: ${params.date} — ${TIME_SLOT_LABELS_AR[params.timeSlot]}`,
    `طريقة الطلب: ${BOOKING_SOURCE_LABELS_AR[params.bookingSource]}`
  ];

  if (params.consultationSummary?.trim()) {
    lines.push(``, `تفاصيل المحاكاة المختارة:`, params.consultationSummary.trim());
  }

  if (params.notes?.trim()) {
    lines.push(``, `ملاحظات إضافية: ${params.notes.trim()}`);
  }

  lines.push(
    ``,
    `(سأرفق صورة نتيجة المحاكاة مباشرة في هذه المحادثة — مع الإقرار بأنها محاكاة تقريبية قريبة من الواقع للاستشارة فقط، وإخلاء مسؤولية التطبيق والعيادة واعتماد التقييم المباشر مع المختص)`
  );

  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneRaw: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phoneRaw);
  const encoded = encodeURIComponent(message);
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function buildAdminWhatsAppReplyUrl(
  appointment: AppointmentRecord,
  clinicName: string
): string {
  const msg = [
    `مرحباً ${appointment.patientName}،`,
    `نتواصل معك من ${clinicName} بخصوص طلب الحجز رقم (${appointment.bookingRef}).`,
    `الخدمة: ${appointment.serviceTitleAr}`,
    `الموعد: ${appointment.date} — ${TIME_SLOT_LABELS_AR[appointment.timeSlot]}`,
    ``,
    `يسعدنا تأكيد موعدك والترحيب بك في المركز.`
  ].join('\n');

  return buildWhatsAppUrl(appointment.patientPhone, msg);
}

/**
 * Compresses an AI result image to a lightweight JPEG thumbnail (<= ~80KB)
 * safe for storing in a Firestore appointment document without approaching the 1MB limit.
 */
export async function compressResultThumbnail(
  imageSrc?: string | null
): Promise<string> {
  if (!imageSrc) return '';

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || maxDim) * scale));
        const height = Math.max(1, Math.round((img.height || maxDim) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
        resolve(dataUrl.length <= 150000 ? dataUrl : '');
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = imageSrc;
  });
}
