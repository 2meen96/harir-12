import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Building2,
  CalendarCheck2,
  Clock,
  Columns2,
  Download,
  Loader2,
  LogIn,
  MessageCircle,
  Phone,
  Smartphone,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
  ZoomIn
} from 'lucide-react';
import {
  type AppointmentRecord,
  type AppointmentStatus,
  type SavedLookRecord,
  deleteSavedLook,
  loginWithGoogle,
  updateAppointmentStatus,
  useAuth,
  useClinicSettings,
  useUserAppointments,
  useUserSavedLooks
} from '../services/firebase';
import {
  APPOINTMENT_STATUS_LABELS_AR,
  BOOKING_SOURCE_LABELS_AR,
  TIME_SLOT_LABELS_AR,
  buildWhatsAppBookingMessage,
  buildWhatsAppUrl
} from '../utils/bookingWhatsApp';
import { downloadResultImage } from '../utils/downloadImage';
import ImageComparisonSlider from '../components/ImageComparisonSlider';
import AppointmentBookingModal, {
  type BookingContextPayload
} from '../components/AppointmentBookingModal';

type AccountTab = 'bookings' | 'looks';

function formatSavedDate(ts: any): string {
  try {
    const date = ts?.toDate?.();
    if (!date) return 'حديثاً';
    return new Intl.DateTimeFormat('ar-IQ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }).format(date);
  } catch {
    return 'حديثاً';
  }
}

export default function MyAccount() {
  const { user, loading: authLoading } = useAuth();
  const { settings } = useClinicSettings();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab: AccountTab = searchParams.get('tab') === 'looks' ? 'looks' : 'bookings';
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'looks' || paramTab === 'bookings') {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const { appointments, loading: loadingBookings } = useUserAppointments(user?.uid);
  const { looks, loading: loadingLooks } = useUserSavedLooks(user?.uid);

  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [confirmDeleteLookId, setConfirmDeleteLookId] = useState<string | null>(null);

  const [compareLook, setCompareLook] = useState<SavedLookRecord | null>(null);
  const [bookingContext, setBookingContext] = useState<BookingContextPayload | null>(null);
  const [zoomThumb, setZoomThumb] = useState<{ src: string; title: string } | null>(null);

  const switchTab = (tab: AccountTab) => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'all') return appointments;
    return appointments.filter((a) => a.status === statusFilter);
  }, [appointments, statusFilter]);

  const handleCancelBooking = async (appointmentId: string) => {
    setBusyId(appointmentId);
    try {
      await updateAppointmentStatus(appointmentId, 'cancelled');
      setConfirmCancelId(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLook = async (lookId: string) => {
    setBusyId(lookId);
    try {
      await deleteSavedLook(lookId);
      setConfirmDeleteLookId(null);
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading) {
    return (
      <div dir="rtl" className="flex-1 flex items-center justify-center p-12 text-brand-ink font-bold">
        جاري تحميل حسابك...
      </div>
    );
  }

  if (!user) {
    return (
      <div dir="rtl" className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent p-7 sm:p-8 text-center space-y-5 shadow-xl">
          <div className="w-14 h-14 rounded-2xl bg-brand-accent text-brand-on-accent flex items-center justify-center mx-auto">
            <UserIcon className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-brand-on-ink">حسابي وسجل تجاربي ومواعيدي</h1>
            <p className="text-xs sm:text-sm leading-relaxed text-brand-on-ink/85">
              سجّل دخولك بحساب Google لمتابعة حالة مواعيدك المحجوزة لحظياً والوصول إلى معرض صور المحاكاة التي قمت بحفظها من أي جهاز.
            </p>
          </div>
          <button
            type="button"
            onClick={loginWithGoogle}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-sm font-black flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4.5 h-4.5" />
            <span>تسجيل الدخول بحساب Google</span>
          </button>
        </div>
      </div>
    );
  }

  const confirmedCount = appointments.filter((a) => a.status === 'confirmed').length;

  return (
    <div dir="rtl" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-ink/20 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-bold text-brand-accent-text">مساحتك الشخصية المحفوظة</p>
          <h1 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
            مرحباً، {user.displayName || 'مراجعنا العزيز'}
          </h1>
          <p className="text-xs text-brand-ink/75 tabular-nums">
            مواعيدي: {appointments.length}
            {confirmedCount > 0 ? ` (${confirmedCount} مؤكد)` : ''} · تجاربي المحفوظة: {looks.length}
          </p>
        </div>

        {/* Section Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-brand-ink/10 border border-brand-ink/20">
          <button
            type="button"
            onClick={() => switchTab('bookings')}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-black flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'bookings'
                ? 'bg-brand-ink text-brand-on-ink'
                : 'text-brand-ink hover:bg-brand-ink/10'
            }`}
          >
            <CalendarCheck2 className="w-4 h-4" />
            <span className="tabular-nums">مواعيدي وحجوزاتي ({appointments.length})</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('looks')}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-black flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'looks'
                ? 'bg-brand-ink text-brand-on-ink'
                : 'text-brand-ink hover:bg-brand-ink/10'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span className="tabular-nums">سجل تجاربي المحفوظة ({looks.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: MY APPOINTMENTS */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {/* Status Filter Strip */}
          {appointments.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-brand-ink text-brand-on-ink'
                      : 'bg-brand-elevated text-brand-ink border border-brand-ink/25 hover:border-brand-ink'
                  }`}
                >
                  {st === 'all' ? 'كل المواعيد' : APPOINTMENT_STATUS_LABELS_AR[st]}
                </button>
              ))}
            </div>
          )}

          {loadingBookings ? (
            <div className="p-12 text-center text-sm font-bold text-brand-ink flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-brand-accent-text" />
              <span>جاري تحميل مواعيدك...</span>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="p-12 rounded-2xl border border-dashed border-brand-ink/35 text-center space-y-3 bg-brand-elevated/40">
              <CalendarCheck2 className="w-10 h-10 text-brand-ink/40 mx-auto" />
              <h2 className="text-base font-black text-brand-ink">
                {appointments.length === 0 ? 'لا توجد مواعيد محجوزة حتى الآن' : 'لا توجد مواعيد بهذه الحالة'}
              </h2>
              <p className="text-xs text-brand-ink/75 max-w-md mx-auto">
                جرّب المحاكاة في عيادة الفيلر أو بوابة الخدمات ثم اضغط «احجز موعداً بهذه النتيجة» لتتابع حالة موعدك هنا لحظياً.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Link
                  to="/filler-botox"
                  className="min-h-[42px] px-5 py-2.5 rounded-xl bg-brand-ink hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-ink text-xs font-black transition-colors inline-flex items-center"
                >
                  عيادة الفيلر والبوتوكس
                </Link>
                <Link
                  to="/services"
                  className="min-h-[42px] px-5 py-2.5 rounded-xl border border-brand-ink text-brand-ink hover:bg-brand-ink hover:text-brand-on-ink text-xs font-black transition-colors inline-flex items-center"
                >
                  بوابة الخدمات
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredBookings.map((item: AppointmentRecord) => {
                const canCancel = item.status === 'pending' || item.status === 'confirmed';
                const isBusy = busyId === item.id;
                const waMsg = buildWhatsAppBookingMessage({
                  clinicName: settings.clinicName,
                  bookingRef: item.bookingRef,
                  patientName: item.patientName,
                  patientPhone: item.patientPhone,
                  serviceTitleAr: item.serviceTitleAr,
                  date: item.date,
                  timeSlot: item.timeSlot,
                  bookingSource: item.bookingSource,
                  consultationSummary: item.consultationSummary,
                  notes: item.notes
                });
                const waUrl = buildWhatsAppUrl(settings.whatsappNumber, waMsg);

                return (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 rounded-2xl bg-brand-ink text-brand-on-ink border border-brand-ink shadow-md flex flex-col lg:flex-row gap-4 justify-between"
                  >
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      {item.resultThumb && (
                        <button
                          type="button"
                          onClick={() =>
                            setZoomThumb({
                              src: item.resultThumb,
                              title: `${item.serviceTitleAr} (${item.bookingRef})`
                            })
                          }
                          className="group relative w-20 h-24 rounded-xl overflow-hidden border-2 border-brand-accent shrink-0 cursor-zoom-in"
                          title="تكبير صورة الموعد"
                        >
                          <img
                            src={item.resultThumb}
                            alt={item.serviceTitleAr}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 left-1 w-5 h-5 rounded bg-brand-ink/90 text-brand-on-ink group-hover:bg-brand-accent group-hover:text-brand-on-accent flex items-center justify-center transition-colors">
                            <ZoomIn className="w-3 h-3" />
                          </span>
                        </button>
                      )}

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <h3 className="text-base font-black text-brand-on-ink">
                            {item.serviceTitleAr}
                          </h3>
                          <span className="text-xs font-black text-brand-accent-on-dark tabular-nums">
                            {item.bookingRef}
                          </span>
                          <span className="text-xs text-brand-on-ink/60">·</span>
                          <span
                            className={`text-xs font-black ${
                              item.status === 'confirmed'
                                ? 'text-brand-accent-on-dark'
                                : 'text-brand-on-ink'
                            }`}
                          >
                            {APPOINTMENT_STATUS_LABELS_AR[item.status]}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-on-ink/85">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                            {item.date} — {TIME_SLOT_LABELS_AR[item.timeSlot]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            {item.bookingSource === 'in_clinic' ? (
                              <Building2 className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                            ) : (
                              <Smartphone className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                            )}
                            {BOOKING_SOURCE_LABELS_AR[item.bookingSource]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                            <Phone className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                            {item.patientPhone}
                          </span>
                        </div>

                        {item.consultationSummary && (
                          <p className="text-xs leading-relaxed text-brand-on-ink/90 whitespace-pre-line bg-brand-on-ink/10 rounded-xl p-2.5 border border-brand-on-ink/15">
                            {item.consultationSummary}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-row lg:flex-col justify-end gap-2 lg:w-48 shrink-0 border-t lg:border-t-0 lg:border-r border-brand-on-ink/15 pt-3 lg:pt-0 lg:pr-4">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 lg:flex-none min-h-[42px] px-3.5 py-2 rounded-xl bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" />
                        <span>مراسلة العيادة</span>
                      </a>

                      {canCancel && (
                        confirmCancelId === item.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleCancelBooking(item.id)}
                              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-brand-elevated text-brand-ink text-xs font-black cursor-pointer"
                            >
                              {isBusy ? 'جاري...' : 'تأكيد الإلغاء'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[40px] px-2.5 py-2 rounded-xl border border-brand-on-ink/30 text-brand-on-ink text-xs font-bold cursor-pointer"
                            >
                              تراجع
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(item.id)}
                            className="flex-1 lg:flex-none min-h-[40px] px-3.5 py-2 rounded-xl border border-brand-on-ink/35 text-brand-on-ink hover:bg-brand-on-ink/10 text-xs font-bold transition-colors cursor-pointer"
                          >
                            إلغاء الموعد
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANUALLY SAVED LOOKS GALLERY */}
      {activeTab === 'looks' && (
        <div>
          {loadingLooks ? (
            <div className="p-12 text-center text-sm font-bold text-brand-ink flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-brand-accent-text" />
              <span>جاري تحميل تجاربك المحفوظة...</span>
            </div>
          ) : looks.length === 0 ? (
            <div className="p-12 rounded-2xl border border-dashed border-brand-ink/35 text-center space-y-3 bg-brand-elevated/40">
              <Sparkles className="w-10 h-10 text-brand-ink/40 mx-auto" />
              <h2 className="text-base font-black text-brand-ink">سجل تجاربك فارغ حالياً</h2>
              <p className="text-xs text-brand-ink/75 max-w-md mx-auto">
                عندما تعجبك أي نتيجة محاكاة في التطبيق، اضغط على زر «حفظ في سجلي» أسفل الصورة لتُضاف هنا وتعود إليها في أي وقت.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Link
                  to="/filler-botox"
                  className="min-h-[42px] px-5 py-2.5 rounded-xl bg-brand-ink hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent border border-brand-ink text-xs font-black transition-colors inline-flex items-center"
                >
                  ابدأ محاكاة الفيلر والكنتور
                </Link>
                <Link
                  to="/services"
                  className="min-h-[42px] px-5 py-2.5 rounded-xl border border-brand-ink text-brand-ink hover:bg-brand-ink hover:text-brand-on-ink text-xs font-black transition-colors inline-flex items-center"
                >
                  استكشف جميع الخدمات
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {looks.map((look) => {
                const isBusy = busyId === look.id;
                return (
                  <div
                    key={look.id}
                    className="rounded-2xl bg-brand-ink text-brand-on-ink border border-brand-ink shadow-lg overflow-hidden flex flex-col"
                  >
                    {/* Visual Media */}
                    <button
                      type="button"
                      onClick={() => setCompareLook(look)}
                      className="group relative aspect-[4/3] w-full overflow-hidden bg-brand-ink cursor-pointer text-right"
                      title="فتح المقارنة التفاعلية قبل وبعد"
                    >
                      <img
                        src={look.resultThumb}
                        alt={look.serviceTitleAr}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-brand-ink/75 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-brand-ink/90 text-brand-on-ink group-hover:bg-brand-accent group-hover:text-brand-on-accent border border-brand-on-ink/30 text-[11px] font-black transition-colors">
                        <Columns2 className="w-3.5 h-3.5" />
                        <span>{look.beforeThumb ? 'مقارنة قبل / بعد' : 'معاينة مكبرة'}</span>
                      </span>
                    </button>

                    {/* Metadata & Actions */}
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-brand-on-ink/70 tabular-nums">
                          <span>{formatSavedDate(look.createdAt)}</span>
                        </div>
                        <h3 className="text-sm font-black text-brand-on-ink leading-snug">
                          {look.serviceTitleAr}
                        </h3>
                        {look.consultationSummary && (
                          <p className="text-xs leading-relaxed text-brand-on-ink/85 line-clamp-3 whitespace-pre-line">
                            {look.consultationSummary}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-brand-on-ink/15">
                        <button
                          type="button"
                          onClick={() =>
                            setBookingContext({
                              serviceType: look.serviceType,
                              serviceTitleAr: look.serviceTitleAr,
                              consultationSummary: look.consultationSummary,
                              resultImage: look.resultThumb,
                              initialPatientName: user.displayName || '',
                              downloadFileName: `saved-${look.serviceType}`
                            })
                          }
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <CalendarCheck2 className="w-4 h-4 shrink-0" />
                          <span>احجز موعداً بهذه النتيجة</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              downloadResultImage(look.resultThumb, `saved-${look.serviceType}`)
                            }
                            className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-brand-on-ink/30 text-brand-on-ink hover:bg-brand-on-ink/10 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                            <span>تحميل</span>
                          </button>

                          {confirmDeleteLookId === look.id ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteLook(look.id)}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-brand-elevated text-brand-ink text-xs font-black cursor-pointer"
                            >
                              {isBusy ? '...' : 'تأكيد الحذف'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLookId(look.id)}
                              aria-label="حذف النتيجة من سجلي"
                              className="w-10 h-9 rounded-xl border border-brand-on-ink/30 text-brand-on-ink/80 hover:bg-brand-accent hover:text-brand-on-accent hover:border-brand-accent flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Interactive Before / After Comparison Modal for Saved Look */}
      {compareLook && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setCompareLook(null)}
          className="fixed inset-0 z-[92] bg-brand-ink/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-brand-canvas text-brand-ink border-2 border-brand-ink shadow-2xl overflow-hidden my-auto"
          >
            <div className="flex items-center justify-between px-5 py-3.5 bg-brand-ink text-brand-on-ink">
              <div className="min-w-0">
                <h3 className="text-sm font-black truncate text-brand-on-ink">{compareLook.serviceTitleAr}</h3>
                <p className="text-[11px] text-brand-on-ink/75">
                  محفوظة بتاريخ {formatSavedDate(compareLook.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareLook(null)}
                aria-label="إغلاق المعاينة"
                className="w-9 h-9 rounded-xl bg-brand-on-ink/15 hover:bg-brand-accent text-brand-on-ink hover:text-brand-on-accent flex items-center justify-center cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="p-4 sm:p-5 max-h-[80vh] overflow-y-auto">
              <ImageComparisonSlider
                beforeImage={compareLook.beforeThumb || null}
                afterImage={compareLook.resultThumb}
                hideSaveButton
                disableLiveBlend
                downloadFileName={`saved-${compareLook.serviceType}`}
                bookingContext={{
                  serviceType: compareLook.serviceType,
                  serviceTitleAr: compareLook.serviceTitleAr,
                  consultationSummary: compareLook.consultationSummary,
                  initialPatientName: user.displayName || ''
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Direct Booking Modal from Saved Look Card */}
      {bookingContext && (
        <AppointmentBookingModal
          isOpen={Boolean(bookingContext)}
          onClose={() => setBookingContext(null)}
          context={bookingContext}
        />
      )}

      {/* Appointment Thumbnail Zoom Lightbox */}
      {zoomThumb && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomThumb(null)}
          className="fixed inset-0 z-[95] bg-brand-ink/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-brand-ink border-2 border-brand-accent overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-brand-on-ink/20">
              <span className="text-xs font-black text-brand-on-ink truncate">{zoomThumb.title}</span>
              <button
                type="button"
                onClick={() => setZoomThumb(null)}
                className="w-8 h-8 rounded-lg bg-brand-on-ink/15 text-brand-on-ink hover:bg-brand-accent hover:text-brand-on-accent flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex justify-center">
              <img
                src={zoomThumb.src}
                alt={zoomThumb.title}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
