import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  LogIn,
  MessageCircle,
  Phone,
  ShieldAlert,
  Smartphone,
  User as UserIcon,
  X
} from 'lucide-react';
import {
  SIMULATION_CONSENT_CHECKBOX_AR,
  SIMULATION_DISCLAIMER_SUBTITLE_AR
} from './SimulationDisclaimerBanner';
import {
  ADMIN_EMAIL,
  type BookingSource,
  type BookingTimeSlot,
  createAppointment,
  loginWithGoogle,
  useAuth,
  useClinicSettings
} from '../services/firebase';
import {
  TIME_SLOT_LABELS_AR,
  buildWhatsAppBookingMessage,
  buildWhatsAppUrl,
  compressResultThumbnail,
  generateBookingRef
} from '../utils/bookingWhatsApp';
import { downloadResultImage } from '../utils/downloadImage';

export interface BookingContextPayload {
  serviceType: string;
  serviceTitleAr: string;
  consultationSummary?: string;
  resultImage?: string | null;
  initialPatientName?: string;
  downloadFileName?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  context: BookingContextPayload;
}

function getDefaultDateISO(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AppointmentBookingModal({ isOpen, onClose, context }: Props) {
  const { user } = useAuth();
  const { settings } = useClinicSettings();

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [date, setDate] = useState(getDefaultDateISO);
  const [timeSlot, setTimeSlot] = useState<BookingTimeSlot>('evening');
  const [bookingSource, setBookingSource] = useState<BookingSource>('mobile');
  const [notes, setNotes] = useState('');
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [savingAfterLogin, setSavingAfterLogin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [confirmedBooking, setConfirmedBooking] = useState<{
    bookingRef: string;
    savedToClinic: boolean;
    whatsappMessage: string;
    whatsappUrl: string;
    patientName: string;
    patientPhone: string;
    date: string;
    timeSlot: BookingTimeSlot;
    bookingSource: BookingSource;
    notes: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setConfirmedBooking(null);
    setCopied(false);
    setPatientName(context.initialPatientName || (user?.email !== ADMIN_EMAIL ? user?.displayName || '' : ''));
    setBookingSource(user?.email === ADMIN_EMAIL ? 'in_clinic' : 'mobile');
    setDate(getDefaultDateISO());
    setNotes('');
    setDisclaimerAccepted(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, context.initialPatientName, user?.displayName, user?.email, onClose]);

  const todayISO = useMemo(() => getTodayISO(), []);

  if (!isOpen) return null;

  const validateFields = (): string | null => {
    if (patientName.trim().length < 2) {
      return 'يرجى كتابة الاسم الكامل للمراجع.';
    }
    const phoneDigits = patientPhone.replace(/[^\d]/g, '');
    if (phoneDigits.length < 7) {
      return 'يرجى إدخال رقم هاتف / واتساب صحيح للتواصل وتأكيد الموعد.';
    }
    if (!date) {
      return 'يرجى اختيار التاريخ المناسب للموعد.';
    }
    if (!disclaimerAccepted) {
      return 'يرجى التأشير على إقرار إخلاء مسؤولية التطبيق والعيادة قبل تأكيد الحجز.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateFields();
    if (validationErr) {
      setErrorMsg(validationErr);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);

    const bookingRef = generateBookingRef();
    const cleanName = patientName.trim();
    const cleanPhone = patientPhone.trim();
    const cleanNotes = notes.trim();
    const summary = (context.consultationSummary || '').trim();

    let savedToClinic = false;

    try {
      if (user) {
        const resultThumb = await compressResultThumbnail(context.resultImage);
        await createAppointment({
          bookingRef,
          patientName: cleanName,
          patientPhone: cleanPhone,
          serviceType: context.serviceType || 'consultation',
          serviceTitleAr: context.serviceTitleAr || 'استشارة تجميلية',
          date,
          timeSlot,
          bookingSource,
          consultationSummary: summary,
          notes: cleanNotes,
          resultThumb
        });
        savedToClinic = true;
      }

      const whatsappMessage = buildWhatsAppBookingMessage({
        clinicName: settings.clinicName,
        bookingRef,
        patientName: cleanName,
        patientPhone: cleanPhone,
        serviceTitleAr: context.serviceTitleAr || 'استشارة تجميلية',
        date,
        timeSlot,
        bookingSource,
        consultationSummary: summary,
        notes: cleanNotes
      });

      const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, whatsappMessage);

      setConfirmedBooking({
        bookingRef,
        savedToClinic,
        whatsappMessage,
        whatsappUrl,
        patientName: cleanName,
        patientPhone: cleanPhone,
        date,
        timeSlot,
        bookingSource,
        notes: cleanNotes
      });
    } catch (err: any) {
      console.error('Booking submission error:', err);
      setErrorMsg('تعذر حفظ الطلب في السحابة حالياً. يمكنك المحاولة مجدداً أو الإرسال مباشرة عبر واتساب.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignInAndSaveToClinic = async () => {
    if (!confirmedBooking || confirmedBooking.savedToClinic) return;
    setSavingAfterLogin(true);
    setErrorMsg(null);
    try {
      await loginWithGoogle();
      const resultThumb = await compressResultThumbnail(context.resultImage);
      await createAppointment({
        bookingRef: confirmedBooking.bookingRef,
        patientName: confirmedBooking.patientName,
        patientPhone: confirmedBooking.patientPhone,
        serviceType: context.serviceType || 'consultation',
        serviceTitleAr: context.serviceTitleAr || 'استشارة تجميلية',
        date: confirmedBooking.date,
        timeSlot: confirmedBooking.timeSlot,
        bookingSource: confirmedBooking.bookingSource,
        consultationSummary: (context.consultationSummary || '').trim(),
        notes: confirmedBooking.notes,
        resultThumb
      });
      setConfirmedBooking((prev) => (prev ? { ...prev, savedToClinic: true } : prev));
    } catch (err) {
      console.error('Sign-in & save booking error:', err);
      setErrorMsg('تعذر إتمام تسجيل الدخول أو حفظ الطلب، يمكنك المتابعة بإرسال الطلب عبر واتساب.');
    } finally {
      setSavingAfterLogin(false);
    }
  };

  const handleCopyMessage = async () => {
    if (!confirmedBooking) return;
    try {
      await navigator.clipboard.writeText(confirmedBooking.whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setErrorMsg('تعذر النسخ التلقائي، يمكنك إرسال الطلب عبر زر واتساب مباشرة.');
    }
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="حجز موعد وإرسال النتيجة للعيادة"
      onClick={onClose}
      className="fixed inset-0 z-[95] bg-brand-ink/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-brand-on-ink/20">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-black text-brand-on-ink">
              {confirmedBooking ? 'تم تجهيز طلب الحجز بنجاح' : 'حجز موعد وإرسال النتيجة للعيادة'}
            </h3>
            <p className="text-xs text-brand-on-ink/75 truncate mt-0.5">
              {settings.clinicName} · {context.serviceTitleAr}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الحجز"
            className="w-10 h-10 rounded-xl bg-brand-on-ink/15 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 max-h-[82vh] overflow-y-auto space-y-4">
          {/* Consultation Preview Summary */}
          <div className="flex items-start gap-3.5 p-3 rounded-xl bg-brand-on-ink/10 border border-brand-on-ink/20">
            {context.resultImage && (
              <div className="w-16 h-20 rounded-lg overflow-hidden border border-brand-accent bg-brand-ink shrink-0">
                <img
                  src={context.resultImage}
                  alt="نتيجة المحاكاة المختارة"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-black text-brand-accent-on-dark">
                {context.serviceTitleAr}
              </div>
              {context.consultationSummary ? (
                <p className="text-[11px] leading-relaxed text-brand-on-ink/90 whitespace-pre-line line-clamp-3">
                  {context.consultationSummary}
                </p>
              ) : (
                <p className="text-[11px] leading-relaxed text-brand-on-ink/80">
                  سيتم إرفاق تفاصيل الخدمة المختارة مع طلب الحجز ليراجعها المختص قبل الجلسة.
                </p>
              )}
            </div>
          </div>

          {!confirmedBooking ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Booking Channel Selector (Mobile vs In-Clinic) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-brand-on-ink">
                  نوع الحجز
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBookingSource('mobile')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      bookingSource === 'mobile'
                        ? 'bg-brand-accent text-brand-on-accent border-brand-accent'
                        : 'bg-brand-on-ink/10 text-brand-on-ink border-brand-on-ink/25 hover:border-brand-on-ink'
                    }`}
                  >
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>حجز من الموبايل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingSource('in_clinic')}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      bookingSource === 'in_clinic'
                        ? 'bg-brand-accent text-brand-on-accent border-brand-accent'
                        : 'bg-brand-on-ink/10 text-brand-on-ink border-brand-on-ink/25 hover:border-brand-on-ink'
                    }`}
                  >
                    <Building2 className="w-4 h-4 shrink-0" />
                    <span>استشارة داخل العيادة</span>
                  </button>
                </div>
              </div>

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-brand-on-ink">
                    <UserIcon className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                    <span>الاسم الكامل للمراجع</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="مثال: سارة أحمد"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-canvas text-brand-ink placeholder:text-brand-ink/55 text-xs font-bold border-2 border-transparent focus:border-brand-accent focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-brand-on-ink">
                    <Phone className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                    <span>رقم الهاتف / واتساب</span>
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    required
                    maxLength={32}
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="0770 XXX XXXX"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-canvas text-brand-ink placeholder:text-brand-ink/55 text-xs font-bold text-right border-2 border-transparent focus:border-brand-accent focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              {/* Date & Time Slot */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-brand-on-ink">
                    <Calendar className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                    <span>التاريخ المفضل للجلسة</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={todayISO}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-canvas text-brand-ink text-xs font-bold border-2 border-transparent focus:border-brand-accent focus:outline-none tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-brand-on-ink">
                    <Clock className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                    <span>الفترة الزمنية المناسبة</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['morning', 'afternoon', 'evening'] as BookingTimeSlot[]).map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setTimeSlot(slot)}
                        className={`min-h-[44px] px-2 py-2 rounded-xl border-2 text-[11px] font-black transition-colors cursor-pointer ${
                          timeSlot === slot
                            ? 'bg-brand-accent text-brand-on-accent border-brand-accent'
                            : 'bg-brand-on-ink/10 text-brand-on-ink border-brand-on-ink/25 hover:border-brand-on-ink'
                        }`}
                      >
                        {slot === 'morning' ? 'صباحاً' : slot === 'afternoon' ? 'ظهراً' : 'مساءً'}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-brand-on-ink/75">
                    {TIME_SLOT_LABELS_AR[timeSlot]}
                  </p>
                </div>
              </div>

              {/* Optional Notes */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-brand-on-ink">
                  ملاحظات إضافية (اختياري)
                </label>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="أي تفاصيل تود مشاركتها مع الطبيب أو فريق الاستقبال..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-brand-canvas text-brand-ink placeholder:text-brand-ink/55 text-xs font-semibold border-2 border-transparent focus:border-brand-accent focus:outline-none resize-none"
                />
              </div>

              {/* Mandatory App & Clinic Liability Disclaimer Acknowledgment */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-brand-on-ink/90">
                  <span className="flex items-center gap-1.5 text-brand-accent-on-dark font-black">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>تأكيد إخلاء مسؤولية التطبيق والعيادة (إلزامي)</span>
                  </span>
                  <span className="text-[10px] text-brand-on-ink/75">
                    {SIMULATION_DISCLAIMER_SUBTITLE_AR}
                  </span>
                </div>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={disclaimerAccepted}
                  onClick={() => {
                    setDisclaimerAccepted((prev) => !prev);
                    setErrorMsg(null);
                  }}
                  className={`w-full min-h-[48px] p-3 rounded-xl border-2 text-right flex items-start gap-2.5 transition-colors cursor-pointer ${
                    disclaimerAccepted
                      ? 'bg-brand-canvas text-brand-ink border-brand-accent'
                      : 'bg-brand-on-ink/10 text-brand-on-ink border-brand-on-ink/35 hover:border-brand-accent'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      disclaimerAccepted
                        ? 'bg-brand-accent border-brand-ink text-brand-on-accent'
                        : 'bg-transparent border-brand-accent'
                    }`}
                  >
                    {disclaimerAccepted && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold leading-relaxed">
                    {SIMULATION_CONSENT_CHECKBOX_AR}
                  </span>
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-brand-accent/20 border border-brand-accent text-xs font-bold text-brand-on-ink">
                  {errorMsg}
                </div>
              )}

              {/* Submit Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-brand-on-ink/35 text-xs font-bold text-brand-on-ink hover:bg-brand-on-ink/10 transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-canvas text-brand-on-accent text-xs font-black flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري تثبيت الطلب...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {user ? 'تأكيد الحجز وإرسال للعيادة' : 'تجهيز الحجز والإرسال عبر واتساب'}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* Confirmation & Instant WhatsApp Handoff View */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-brand-canvas text-brand-ink space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-black text-sm">
                    <CheckCircle2 className="w-5 h-5 text-brand-accent-text shrink-0" />
                    <span>
                      {confirmedBooking.savedToClinic
                        ? 'تم حفظ طلبك في نظام العيادة بنجاح'
                        : 'تم تجهيز رسالة الحجز الفورية للعيادة'}
                    </span>
                  </div>
                  <span className="text-xs font-black tabular-nums">
                    {confirmedBooking.bookingRef}
                  </span>
                </div>
                <p className="text-xs font-semibold text-brand-ink/85 leading-relaxed">
                  {confirmedBooking.patientName} · {confirmedBooking.date} ·{' '}
                  {TIME_SLOT_LABELS_AR[confirmedBooking.timeSlot]}
                </p>
              </div>

              {/* Primary WhatsApp Send CTA */}
              <a
                href={confirmedBooking.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-brand-accent hover:bg-brand-canvas text-brand-on-accent text-sm font-black flex items-center justify-center gap-2.5 shadow-lg transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                <span>إرسال التفاصيل عبر واتساب العيادة الآن</span>
              </a>

              {/* Secondary Utility Actions: Download Result Photo + Copy Message */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {context.resultImage && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadResultImage(
                        context.resultImage,
                        context.downloadFileName || `booking-${confirmedBooking.bookingRef}`
                      )
                    }
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-brand-on-ink/40 bg-brand-on-ink/10 hover:bg-brand-on-ink/20 text-brand-on-ink text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-brand-accent-on-dark" />
                    <span>تحميل النتيجة لإرفاقها بواتساب</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-brand-on-ink/40 bg-brand-on-ink/10 hover:bg-brand-on-ink/20 text-brand-on-ink text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-brand-accent-on-dark" />
                      <span>تم نسخ رسالة الحجز</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-brand-accent-on-dark" />
                      <span>نسخ رسالة الحجز</span>
                    </>
                  )}
                </button>
              </div>

              {/* Optional 1-Tap Save to Clinic Cloud Dashboard for Guest Users */}
              {!confirmedBooking.savedToClinic && (
                <div className="p-3.5 rounded-xl border border-brand-on-ink/25 bg-brand-on-ink/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <p className="text-[11px] text-brand-on-ink/85 leading-relaxed">
                    هل ترغب بتثبيت الطلب تلقائياً في سجل حجوزات العيادة أيضاً؟ سجل دخولك السريع بحساب Google:
                  </p>
                  <button
                    type="button"
                    disabled={savingAfterLogin}
                    onClick={handleSignInAndSaveToClinic}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-brand-canvas hover:bg-brand-accent text-brand-ink text-xs font-black flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {savingAfterLogin ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogIn className="w-3.5 h-3.5" />
                    )}
                    <span>حفظ في سجل العيادة</span>
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl bg-brand-accent/20 border border-brand-accent text-xs font-bold text-brand-on-ink">
                  {errorMsg}
                </div>
              )}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-5 py-2 rounded-xl border border-brand-on-ink/35 text-xs font-bold text-brand-on-ink hover:bg-brand-on-ink/10 transition-colors cursor-pointer"
                >
                  إغلاق والعودة للتطبيق
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
