import { useEffect, useMemo, useState } from 'react';
import {
  ADMIN_EMAIL,
  type AppointmentRecord,
  type AppointmentStatus,
  type BookingSource,
  addCatalogItem,
  clearOffer,
  deleteAppointment,
  deleteCatalogItem,
  saveClinicSettings,
  saveOffer,
  updateAppointmentStatus,
  useAllAppointments,
  useAuth,
  useCatalogs,
  useClinicSettings,
  useOffers
} from '../services/firebase';
import {
  APPOINTMENT_STATUS_LABELS_AR,
  BOOKING_SOURCE_LABELS_AR,
  TIME_SLOT_LABELS_AR,
  buildAdminWhatsAppReplyUrl
} from '../utils/bookingWhatsApp';
import {
  Building2,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  X,
  ZoomIn
} from 'lucide-react';

const SERVICES_LIST = [
  { id: 'filler-botox', title: 'عيادة الفيلر والبوتوكس' },
  { id: 'hair-color', title: 'صبغات الشعر' },
  { id: 'makeup-transfer', title: 'المكياج الاحترافي' },
  { id: 'nail-art', title: 'تصميم الأظافر' },
  { id: 'bride-journey', title: 'جناح وتجهيز العروس' }
];

type AdminTab = 'bookings' | 'clinic_settings' | 'offers_catalog';

export default function AdminPanel() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const isAdmin = Boolean(user && user.email === ADMIN_EMAIL);

  const { appointments, loading: loadingAppointments } = useAllAppointments(isAdmin);
  const { settings } = useClinicSettings();

  if (loading) {
    return (
      <div dir="rtl" className="flex-1 flex items-center justify-center p-12 text-brand-ink font-bold">
        جاري التحقق من صلاحيات الإدارة...
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div dir="rtl" className="flex-1 flex flex-col items-center justify-center min-h-[500px] px-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-brand-ink text-brand-accent-on-dark flex items-center justify-center mb-4">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-black text-brand-ink mb-2">الدخول مقتصر على إدارة العيادة</h2>
        <p className="text-sm text-brand-ink/75 max-w-md">
          يرجى تسجيل الدخول بحساب المشرف المعتمد لإدارة حجوزات المراجعين وإعدادات واتساب والخدمات.
        </p>
      </div>
    );
  }

  const pendingCount = appointments.filter((a) => a.status === 'pending').length;

  return (
    <div dir="rtl" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-brand-ink/20 pb-5">
        <div>
          <p className="text-xs font-bold text-brand-accent-text mb-1">لوحة إدارة العيادة والمواعيد</p>
          <h1 className="text-2xl sm:text-3xl font-black text-brand-ink tracking-tight">
            {settings.clinicName}
          </h1>
          <p className="text-xs text-brand-ink/75 mt-1">
            متابعة طلبات الحجز الفورية، التواصل مع المراجعين عبر واتساب، وضبط رقم العيادة والعروض.
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-brand-ink/10 border border-brand-ink/20">
          <button
            type="button"
            onClick={() => setActiveTab('bookings')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'bookings'
                ? 'bg-brand-ink text-brand-on-ink'
                : 'text-brand-ink hover:bg-brand-ink/10'
            }`}
          >
            <CalendarCheck2 className="w-4 h-4" />
            <span>طلبات الحجز ({appointments.length})</span>
            {pendingCount > 0 && (
              <span
                className={`font-black tabular-nums ${
                  activeTab === 'bookings' ? 'text-brand-accent-on-dark' : 'text-brand-accent-text'
                }`}
              >
                · {pendingCount} جديد
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('clinic_settings')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'clinic_settings'
                ? 'bg-brand-ink text-brand-on-ink'
                : 'text-brand-ink hover:bg-brand-ink/10'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>إعدادات العيادة وواتساب</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('offers_catalog')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-black flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'offers_catalog'
                ? 'bg-brand-ink text-brand-on-ink'
                : 'text-brand-ink hover:bg-brand-ink/10'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>العروض والكتالوجات</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'bookings' && (
        <BookingsInbox
          appointments={appointments}
          loading={loadingAppointments}
          clinicName={settings.clinicName}
          hasWhatsAppConfigured={Boolean(settings.whatsappNumber?.trim())}
          onOpenSettings={() => setActiveTab('clinic_settings')}
        />
      )}

      {activeTab === 'clinic_settings' && <ClinicSettingsManager />}

      {activeTab === 'offers_catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <OffersManager />
          <CatalogManager />
        </div>
      )}
    </div>
  );
}

function BookingsInbox({
  appointments,
  loading,
  clinicName,
  hasWhatsAppConfigured,
  onOpenSettings
}: {
  appointments: AppointmentRecord[];
  loading: boolean;
  clinicName: string;
  hasWhatsAppConfigured: boolean;
  onOpenSettings: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | BookingSource>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [zoomThumb, setZoomThumb] = useState<{ src: string; title: string } | null>(null);

  const stats = useMemo(() => {
    return {
      total: appointments.length,
      pending: appointments.filter((a) => a.status === 'pending').length,
      confirmed: appointments.filter((a) => a.status === 'confirmed').length,
      completed: appointments.filter((a) => a.status === 'completed').length
    };
  }, [appointments]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && item.bookingSource !== sourceFilter) return false;
      if (q) {
        const hay = `${item.patientName} ${item.patientPhone} ${item.bookingRef} ${item.serviceTitleAr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [appointments, statusFilter, sourceFilter, searchQuery]);

  const handleStatusChange = async (id: string, nextStatus: AppointmentStatus) => {
    setUpdatingId(id);
    try {
      await updateAppointmentStatus(id, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setUpdatingId(id);
    try {
      await deleteAppointment(id);
      setConfirmDeleteId(null);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Gentle Reminder if Clinic WhatsApp Number Not Yet Set */}
      {!hasWhatsAppConfigured && (
        <div className="p-4 rounded-xl bg-brand-ink text-brand-on-ink border-2 border-brand-accent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-xs sm:text-sm font-black text-brand-accent-on-dark">
              لم يتم ضبط رقم واتساب العيادة بعد
            </h3>
            <p className="text-xs text-brand-on-ink/90">
              أضف رقم واتساب المركز الرسمي (مع رمز الدولة) حتى تُفتح محادثة الزبائن مباشرة على رقم الاستقبال.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black shrink-0 cursor-pointer transition-colors"
          >
            ضبط رقم الواتساب الآن
          </button>
        </div>
      )}

      {/* Clean KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'إجمالي الطلبات', value: stats.total },
          { label: 'طلبات جديدة بانتظار التأكيد', value: stats.pending, highlight: true },
          { label: 'مواعيد مؤكدة', value: stats.confirmed },
          { label: 'جلسات مكتملة', value: stats.completed }
        ].map((metric) => (
          <div
            key={metric.label}
            className={`p-4 rounded-xl border ${
              metric.highlight
                ? 'bg-brand-ink text-brand-on-ink border-brand-accent'
                : 'bg-brand-elevated text-brand-ink border-brand-ink/25'
            }`}
          >
            <div className={`text-xs font-bold ${metric.highlight ? 'text-brand-on-ink/80' : 'text-brand-ink/75'}`}>
              {metric.label}
            </div>
            <div className={`text-2xl font-black mt-1 tabular-nums ${metric.highlight ? 'text-brand-accent-on-dark' : 'text-brand-ink'}`}>
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3.5 rounded-xl bg-brand-ink/5 border border-brand-ink/20">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'pending', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-brand-ink text-brand-on-ink'
                  : 'bg-brand-elevated text-brand-ink border border-brand-ink/25 hover:border-brand-ink'
              }`}
            >
              {st === 'all' ? 'الكل' : APPOINTMENT_STATUS_LABELS_AR[st]}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-brand-ink/10 border border-brand-ink/20">
            {(['all', 'mobile', 'in_clinic'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                  sourceFilter === src
                    ? 'bg-brand-accent text-brand-on-accent border border-brand-ink/30'
                    : 'text-brand-ink/80 hover:text-brand-ink'
                }`}
              >
                {src === 'all' ? 'كل القنوات' : src === 'mobile' ? 'موبايل' : 'داخل العيادة'}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-brand-ink/60 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم، الهاتف، أو رقم الطلب..."
              className="w-full sm:w-64 min-h-[38px] pr-9 pl-3 py-1.5 rounded-lg bg-brand-elevated text-brand-ink placeholder:text-brand-ink/55 text-xs font-bold border border-brand-ink/30 focus:border-brand-ink focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Appointments List */}
      {loading ? (
        <div className="p-12 text-center text-sm font-bold text-brand-ink flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-brand-accent-text" />
          <span>جاري تحميل طلبات الحجز...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-xl border border-dashed border-brand-ink/35 text-center space-y-2 bg-brand-elevated/40">
          <CalendarCheck2 className="w-9 h-9 text-brand-ink/40 mx-auto" />
          <h3 className="text-base font-black text-brand-ink">لا توجد طلبات حجز مطابقة حالياً</h3>
          <p className="text-xs text-brand-ink/70">
            ستظهر هنا فوراً جميع حجوزات الزبائن واستشارات العيادة مع صور نتائج المحاكاة.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((item) => {
            const isBusy = updatingId === item.id;
            const waReplyUrl = buildAdminWhatsAppReplyUrl(item, clinicName);
            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 rounded-xl bg-brand-ink text-brand-on-ink border border-brand-ink shadow-md flex flex-col lg:flex-row gap-4 justify-between"
              >
                {/* Right Side: Thumbnail + Client & Consultation Details */}
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  {item.resultThumb && (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomThumb({
                          src: item.resultThumb,
                          title: `${item.patientName} — ${item.serviceTitleAr}`
                        })
                      }
                      className="group relative w-20 h-24 rounded-xl overflow-hidden border-2 border-brand-accent shrink-0 cursor-zoom-in bg-brand-ink"
                      title="تكبير صورة نتيجة المحاكاة"
                    >
                      <img
                        src={item.resultThumb}
                        alt={`نتيجة ${item.patientName}`}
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
                        {item.patientName}
                      </h3>
                      <span className="text-xs font-black text-brand-accent-on-dark tabular-nums">
                        {item.bookingRef}
                      </span>
                      <span className="text-xs text-brand-on-ink/70">·</span>
                      <span className="text-xs font-bold text-brand-on-ink">
                        {APPOINTMENT_STATUS_LABELS_AR[item.status]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-on-ink/85">
                      <span className="inline-flex items-center gap-1 tabular-nums" dir="ltr">
                        <Phone className="w-3.5 h-3.5 text-brand-accent-on-dark" />
                        {item.patientPhone}
                      </span>
                      <span aria-hidden="true">·</span>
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
                    </div>

                    <div className="text-xs font-black text-brand-accent-on-dark">
                      {item.serviceTitleAr}
                    </div>

                    {item.consultationSummary && (
                      <p className="text-xs leading-relaxed text-brand-on-ink/90 whitespace-pre-line bg-brand-on-ink/10 rounded-lg p-2.5 border border-brand-on-ink/15">
                        {item.consultationSummary}
                      </p>
                    )}

                    {item.notes && (
                      <p className="text-xs text-brand-on-ink/80">
                        <span className="font-bold text-brand-accent-on-dark">ملاحظة المراجع: </span>
                        {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Left Side: Status Actions & Direct WhatsApp Reply */}
                <div className="flex flex-col justify-between gap-2.5 lg:w-56 shrink-0 border-t lg:border-t-0 lg:border-r border-brand-on-ink/15 pt-3 lg:pt-0 lg:pr-4">
                  <div className="grid grid-cols-3 lg:grid-cols-1 gap-1.5">
                    {(['confirmed', 'completed', 'cancelled'] as AppointmentStatus[]).map((st) => {
                      const active = item.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={isBusy || active}
                          onClick={() => handleStatusChange(item.id, st)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-black transition-colors cursor-pointer disabled:cursor-default ${
                            active
                              ? 'bg-brand-accent text-brand-on-accent'
                              : 'bg-brand-on-ink/15 text-brand-on-ink hover:bg-brand-elevated hover:text-brand-ink'
                          }`}
                        >
                          {st === 'confirmed'
                            ? 'تأكيد الموعد'
                            : st === 'completed'
                            ? 'تمت الجلسة'
                            : 'إلغاء الطلب'}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={waReplyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>واتساب الزبون</span>
                    </a>

                    {confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item.id)}
                        className="min-h-[40px] px-3 py-2 rounded-lg bg-brand-elevated text-brand-ink text-xs font-black cursor-pointer"
                      >
                        تأكيد الحذف
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        aria-label="حذف الطلب"
                        className="w-10 h-10 rounded-lg border border-brand-on-ink/30 text-brand-on-ink/80 hover:bg-brand-accent hover:text-brand-on-accent hover:border-brand-accent flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Result Thumbnail Zoom Lightbox */}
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

function ClinicSettingsManager() {
  const { settings } = useClinicSettings();
  const [clinicName, setClinicName] = useState(settings.clinicName);
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber);
  const [clinicAddress, setClinicAddress] = useState(settings.clinicAddress);
  const [workingHours, setWorkingHours] = useState(settings.workingHours);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setClinicName(settings.clinicName);
    setWhatsappNumber(settings.whatsappNumber);
    setClinicAddress(settings.clinicAddress);
    setWorkingHours(settings.workingHours);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);
    try {
      await saveClinicSettings({
        clinicName,
        whatsappNumber,
        clinicAddress,
        workingHours
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      console.error('Error saving clinic settings:', err);
      setErrorMsg('تعذر حفظ إعدادات العيادة، يرجى التأكد من الاتصال والمحاولة مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="max-w-2xl p-6 rounded-2xl bg-brand-ink text-brand-on-ink border-2 border-brand-ink shadow-lg space-y-4"
    >
      <div>
        <h2 className="text-lg font-black text-brand-on-ink">إعدادات واتساب ومعلومات العيادة</h2>
        <p className="text-xs text-brand-on-ink/75 mt-1">
          الرقم المسجّل هنا سيُستخدم تلقائياً في جميع أزرار «احجز موعداً وأرسل عبر واتساب» لدى الزبائن.
        </p>
      </div>

      <div className="space-y-3.5">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-brand-on-ink">اسم المركز / العيادة</label>
          <input
            type="text"
            required
            maxLength={150}
            value={clinicName}
            onChange={(e) => setClinicName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-elevated text-brand-ink text-xs font-bold border-2 border-transparent focus:border-brand-accent focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-brand-on-ink">
            رقم واتساب العيادة (مع رمز الدولة، بدون مسافات — مثال: 9647701234567)
          </label>
          <input
            type="tel"
            dir="ltr"
            maxLength={32}
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder="9647701234567"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-elevated text-brand-ink placeholder:text-brand-ink/50 text-xs font-bold text-right border-2 border-transparent focus:border-brand-accent focus:outline-none tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-brand-on-ink">عنوان العيادة</label>
          <input
            type="text"
            maxLength={300}
            value={clinicAddress}
            onChange={(e) => setClinicAddress(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-elevated text-brand-ink text-xs font-bold border-2 border-transparent focus:border-brand-accent focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-brand-on-ink">ساعات الدوام</label>
          <input
            type="text"
            maxLength={150}
            value={workingHours}
            onChange={(e) => setWorkingHours(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-elevated text-brand-ink text-xs font-bold border-2 border-transparent focus:border-brand-accent focus:outline-none"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-brand-accent/20 border border-brand-accent text-xs font-bold text-brand-on-ink">
          {errorMsg}
        </div>
      )}

      {savedNotice && (
        <div className="p-3 rounded-xl bg-brand-elevated text-brand-ink text-xs font-black flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-brand-accent-text" />
          <span>تم حفظ إعدادات العيادة وواتساب وتعميمها على التطبيق بنجاح.</span>
        </div>
      )}

      <button
        type="submit"
        disabled={saving}
        className="min-h-[46px] px-6 py-2.5 rounded-xl bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
        <span>حفظ الإعدادات</span>
      </button>
    </form>
  );
}

function OffersManager() {
  const offers = useOffers();
  const [savedServiceId, setSavedServiceId] = useState<string | null>(null);

  const handleUpdateOffer = async (serviceId: string, value: string) => {
    if (value.trim() === '') {
      await clearOffer(serviceId);
    } else {
      await saveOffer(serviceId, value);
    }
    setSavedServiceId(serviceId);
    setTimeout(() => setSavedServiceId(null), 2000);
  };

  return (
    <div className="p-6 rounded-2xl bg-brand-ink text-brand-on-ink border border-brand-ink shadow-lg space-y-5">
      <h3 className="flex items-center gap-2 text-lg font-black text-brand-on-ink">
        <Tag className="w-5 h-5 text-brand-accent-on-dark" />
        <span>العروض الترويجية للخدمات</span>
      </h3>

      <div className="space-y-4">
        {SERVICES_LIST.map((service) => (
          <div key={service.id} className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-brand-on-ink">{service.title}</span>
              {savedServiceId === service.id && (
                <span className="text-brand-accent-on-dark">تم الحفظ</span>
              )}
            </div>
            <input
              type="text"
              defaultValue={offers[service.id] || ''}
              onBlur={(e) => handleUpdateOffer(service.id, e.target.value)}
              placeholder="مثال: خصم 20% هذا الأسبوع (اتركه فارغاً لإلغاء العرض)"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-brand-elevated text-brand-ink placeholder:text-brand-ink/50 text-xs font-bold border-2 border-transparent focus:border-brand-accent focus:outline-none"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function CatalogManager() {
  const [selectedService, setSelectedService] = useState<string>(SERVICES_LIST[0].id);
  const catalogs = useCatalogs(selectedService);
  const [newTitle, setNewTitle] = useState('');
  const [newImgUrl, setNewImgUrl] = useState('');
  const [adding, setAdding] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!newTitle.trim() || !newImgUrl.trim()) return;
    setAdding(true);
    setFeedbackMsg(null);
    try {
      await addCatalogItem(selectedService, newTitle.trim(), newImgUrl.trim());
      setNewTitle('');
      setNewImgUrl('');
      setFeedbackMsg('تمت إضافة النموذج إلى الكتالوج بنجاح.');
      setTimeout(() => setFeedbackMsg(null), 2500);
    } catch (e) {
      console.error('Error adding catalog item', e);
      setFeedbackMsg('تعذرت إضافة النموذج حالياً.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-brand-ink text-brand-on-ink border border-brand-ink shadow-lg space-y-5">
      <h3 className="flex items-center gap-2 text-lg font-black text-brand-on-ink">
        <Sparkles className="w-5 h-5 text-brand-accent-on-dark" />
        <span>إدارة الكتالوجات التفاعلية</span>
      </h3>

      <select
        value={selectedService}
        onChange={(e) => setSelectedService(e.target.value)}
        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-brand-elevated text-brand-ink text-xs font-black border-2 border-transparent focus:border-brand-accent focus:outline-none cursor-pointer"
      >
        {SERVICES_LIST.map((service) => (
          <option key={service.id} value={service.id}>
            كتالوج {service.title}
          </option>
        ))}
      </select>

      <div className="p-4 rounded-xl bg-brand-on-ink/10 border border-brand-on-ink/20 space-y-3">
        <span className="text-xs font-bold text-brand-accent-on-dark block">إضافة نموذج جديد</span>
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="اسم النموذج (مثال: أشقر بلاتيني ناعم)"
          className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-brand-elevated text-brand-ink placeholder:text-brand-ink/50 text-xs font-bold focus:outline-none"
        />
        <input
          type="url"
          dir="ltr"
          value={newImgUrl}
          onChange={(e) => setNewImgUrl(e.target.value)}
          placeholder="https://..."
          className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-brand-elevated text-brand-ink placeholder:text-brand-ink/50 text-xs font-bold text-right focus:outline-none"
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={adding || !newTitle.trim() || !newImgUrl.trim()}
          className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-brand-accent hover:bg-brand-elevated text-brand-on-accent text-xs font-black flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>{adding ? 'جاري الإضافة...' : 'إضافة إلى الكتالوج'}</span>
        </button>
        {feedbackMsg && (
          <p className="text-xs font-bold text-brand-on-ink">{feedbackMsg}</p>
        )}
      </div>

      <div className="space-y-2.5 max-h-[320px] overflow-y-auto">
        {catalogs.length === 0 ? (
          <p className="text-xs text-brand-on-ink/70 text-center py-6">
            لا توجد نماذج مضافة في هذا الكتالوج حالياً.
          </p>
        ) : (
          catalogs.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-brand-on-ink/10 border border-brand-on-ink/15"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-lg object-cover border border-brand-on-ink/30 shrink-0"
                />
                <span className="text-xs font-bold text-brand-on-ink truncate">{item.title}</span>
              </div>
              <button
                type="button"
                onClick={() => deleteCatalogItem(item.id)}
                aria-label={`حذف ${item.title}`}
                className="w-9 h-9 rounded-lg text-brand-on-ink/80 hover:bg-brand-accent hover:text-brand-on-accent flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
