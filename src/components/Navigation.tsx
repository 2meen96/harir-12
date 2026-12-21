import { Link, useLocation, useNavigate } from 'react-router-dom';
import { User } from 'firebase/auth';
import { loginWithGoogle, logout } from '../services/firebase';
import {
  Menu,
  X,
  User as UserIcon,
  ChevronLeft,
  Syringe,
  Sparkles,
  Palette,
  Eye,
  Wand2,
  Shield,
  Paintbrush
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { APP_THEMES, AppThemeId, useTheme } from '../context/ThemeContext';

interface NavItem {
  path: string;
  label: string;
  matchPrefixes?: string[];
}

const PRIMARY_NAV_ITEMS: NavItem[] = [
  { path: '/', label: 'الرئيسية' },
  { path: '/services', label: 'بوابة الخدمات', matchPrefixes: ['/services', '/try-on'] },
  { path: '/filler-botox', label: 'عيادة الفيلر والبوتوكس', matchPrefixes: ['/filler-botox', '/medical-aesthetics'] },
  { path: '/bride', label: 'جناح العروس' },
  { path: '/auto-makeover', label: 'التجميل التلقائي' },
  { path: '/chat', label: 'المستشار الذكي' }
];

const QUICK_STUDIO_LINKS = [
  { id: 'hair-color', label: 'صبغات الشعر', icon: Palette },
  { id: 'makeup-transfer', label: 'المكياج الاحترافي', icon: Sparkles },
  { id: 'nail-art', label: 'تصميم الأظافر', icon: Wand2 },
  { id: 'lenses', label: 'عدسات العيون', icon: Eye }
];

const THEME_IDS: AppThemeId[] = ['sage-burgundy', 'orchid-violet'];

function ThemeSwatches({ themeId }: { themeId: AppThemeId }) {
  const { swatches } = APP_THEMES[themeId];
  return (
    <span className="inline-flex items-center -space-x-1 space-x-reverse" aria-hidden="true">
      <span
        className="w-3 h-3 rounded-full border border-brand-ink/50"
        style={{ backgroundColor: swatches.canvas }}
      />
      <span
        className="w-3 h-3 rounded-full border border-brand-ink/50"
        style={{ backgroundColor: swatches.ink }}
      />
      <span
        className="w-3 h-3 rounded-full border border-brand-ink/50"
        style={{ backgroundColor: swatches.accent }}
      />
    </span>
  );
}

export default function Navigation({ user }: { user: User | null }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme, toggleTheme } = useTheme();

  // Close mobile menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const isNavItemActive = (item: NavItem) => {
    if (item.path === '/') {
      return location.pathname === '/';
    }
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((prefix) => location.pathname.startsWith(prefix));
    }
    return location.pathname.startsWith(item.path);
  };

  const activeStudioServiceId = (location.state as { serviceId?: string } | null)?.serviceId;
  const showStudioQuickBar =
    location.pathname.startsWith('/try-on') ||
    location.pathname.startsWith('/services') ||
    location.pathname.startsWith('/medical-aesthetics');

  const otherThemeId: AppThemeId = theme === 'sage-burgundy' ? 'orchid-violet' : 'sage-burgundy';

  return (
    <header className="w-full sticky top-0 z-50 bg-brand-canvas/95 backdrop-blur-xl border-b border-brand-ink/20 transition-colors duration-300 print:hidden">
      {/* Primary 3-Zone Top Bar */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-18 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="font-serif text-2xl sm:text-[28px] font-black tracking-tight text-brand-ink hover:opacity-80 transition-opacity whitespace-nowrap shrink-0"
        >
          AESTHETICA
        </Link>

        {/* Zone 2: Unified Navigation Links with Animated Active Indicator */}
        <nav
          dir="rtl"
          aria-label="التنقل الرئيسي"
          className="hidden xl:flex items-center gap-1 p-1 rounded-full bg-brand-ink/10 border border-brand-ink/20"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative px-3.5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-brand-on-ink'
                    : 'text-brand-ink/85 hover:text-brand-ink'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavIndicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-brand-ink shadow-sm -z-10"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}

          {user?.email === 'alwashameen96@gmail.com' && (
            <Link
              to="/admin"
              className={`relative px-3.5 py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                location.pathname.startsWith('/admin')
                  ? 'text-brand-on-ink'
                  : 'text-brand-accent-text hover:opacity-80'
              }`}
            >
              {location.pathname.startsWith('/admin') && (
                <motion.span
                  layoutId="activeNavIndicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-brand-ink shadow-sm -z-10"
                />
              )}
              <span className="relative z-10">الإدارة</span>
            </Link>
          )}
        </nav>

        {/* Zone 3: Theme Switcher + Auth CTA */}
        <div className="hidden md:flex items-center gap-2.5 shrink-0" dir="rtl">
          {/* Dual Theme Segmented Switcher */}
          <div
            role="group"
            aria-label="اختيار مظهر الألوان"
            className="flex items-center p-1 rounded-full bg-brand-ink/10 border border-brand-ink/20"
          >
            {THEME_IDS.map((id) => {
              const isSelected = theme === id;
              const def = APP_THEMES[id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  title={def.descriptionAr}
                  aria-pressed={isSelected}
                  className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-brand-ink text-brand-on-ink shadow-xs'
                      : 'text-brand-ink/80 hover:text-brand-ink'
                  }`}
                >
                  <ThemeSwatches themeId={id} />
                  <span>{def.shortNameAr}</span>
                </button>
              );
            })}
          </div>

          {user ? (
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/my-account"
                className={`px-3.5 py-2 rounded-full text-xs font-black flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 border ${
                  location.pathname.startsWith('/my-account')
                    ? 'bg-brand-accent text-brand-on-accent border-brand-ink'
                    : 'bg-brand-ink text-brand-on-ink border-brand-ink hover:bg-brand-accent hover:text-brand-on-accent'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>حسابي</span>
              </Link>
              <button
                type="button"
                onClick={logout}
                className="lux-button px-4 py-2 text-xs whitespace-nowrap shrink-0"
              >
                تسجيل خروج
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={loginWithGoogle}
              className="lux-button-solid px-5 py-2 text-xs flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>تسجيل الدخول</span>
            </button>
          )}
        </div>

        {/* Mobile Quick Theme Toggle + Menu Trigger */}
        <div className="flex items-center gap-2 xl:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`التبديل إلى ثيم ${APP_THEMES[otherThemeId].nameAr}`}
            title={`التبديل إلى ثيم ${APP_THEMES[otherThemeId].nameAr}`}
            className="md:hidden h-9 px-2.5 rounded-full border border-brand-ink/30 bg-brand-ink/10 flex items-center gap-1.5 text-brand-ink text-[11px] font-bold cursor-pointer"
          >
            <ThemeSwatches themeId={theme} />
            <span>{APP_THEMES[theme].shortNameAr}</span>
          </button>

          <button
            type="button"
            className="w-10 h-10 rounded-full border border-brand-ink/30 bg-brand-ink/10 flex items-center justify-center text-brand-ink cursor-pointer"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="القائمة"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Contextual Quick Studio Switcher Bar (Appears in Services / TryOn / Medical hubs) */}
      {showStudioQuickBar && (
        <div
          dir="rtl"
          className="border-t border-brand-ink/15 bg-brand-ink/5 backdrop-blur-md"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-2 flex items-center justify-between gap-4 overflow-x-auto">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-ink/80 whitespace-nowrap shrink-0">
              <span>التنقل السريع بين الاستوديوهات:</span>
              <ChevronLeft className="w-3.5 h-3.5 text-brand-accent-text" />
            </div>

            <div className="flex items-center gap-1.5">
              {QUICK_STUDIO_LINKS.map((studio) => {
                const Icon = studio.icon;
                const isSelected =
                  location.pathname === '/try-on' && activeStudioServiceId === studio.id;
                return (
                  <button
                    key={studio.id}
                    type="button"
                    onClick={() => navigate('/try-on', { state: { serviceId: studio.id } })}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-brand-accent text-brand-on-accent border border-brand-ink shadow-xs'
                        : 'bg-brand-ink/10 text-brand-ink hover:border-brand-ink border border-transparent'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{studio.label}</span>
                  </button>
                );
              })}

              <Link
                to="/filler-botox"
                className="px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 bg-brand-ink text-brand-on-ink border border-brand-ink hover:bg-brand-accent hover:text-brand-on-accent transition-all whitespace-nowrap shrink-0"
              >
                <Syringe className="w-3.5 h-3.5" />
                <span>عيادة الفيلر والبوتوكس</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Mobile / Tablet Navigation Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            dir="rtl"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="xl:hidden border-b border-brand-ink/20 bg-brand-canvas px-6 py-5 space-y-4 shadow-xl"
          >
            {/* Theme Selector Card inside Drawer */}
            <div className="p-3 rounded-2xl bg-brand-ink/10 border border-brand-ink/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-brand-ink">
                <Paintbrush className="w-3.5 h-3.5" />
                <span>مظهر ألوان التطبيق</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {THEME_IDS.map((id) => {
                  const isSelected = theme === id;
                  const def = APP_THEMES[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setTheme(id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-brand-ink text-brand-on-ink border-brand-ink shadow-xs'
                          : 'bg-brand-canvas text-brand-ink border-brand-ink/25'
                      }`}
                    >
                      <span>{def.nameAr}</span>
                      <ThemeSwatches themeId={id} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const active = isNavItemActive(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMenuOpen(false)}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                      active
                        ? 'bg-brand-ink text-brand-on-ink'
                        : 'bg-brand-ink/10 text-brand-ink'
                    }`}
                  >
                    <span>{item.label}</span>
                    <ChevronLeft className="w-4 h-4 opacity-70" />
                  </Link>
                );
              })}
              {user && (
                <Link
                  to="/my-account"
                  onClick={() => setMenuOpen(false)}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors ${
                    location.pathname.startsWith('/my-account')
                      ? 'bg-brand-accent text-brand-on-accent border border-brand-ink'
                      : 'bg-brand-ink text-brand-on-ink'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <UserIcon className="w-4 h-4" />
                    حسابي وسجل تجاربي ومواعيدي
                  </span>
                  <ChevronLeft className="w-4 h-4" />
                </Link>
              )}
              {user?.email === 'alwashameen96@gmail.com' && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between bg-brand-accent text-brand-on-accent border border-brand-ink"
                >
                  <span className="flex items-center gap-2">
                    <Shield className="w-4 h-4" />
                    لوحة الإدارة
                  </span>
                  <ChevronLeft className="w-4 h-4" />
                </Link>
              )}
            </div>

            <div className="pt-3 border-t border-brand-ink/20 flex items-center justify-between gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                  }}
                  className="lux-button w-full text-center"
                >
                  تسجيل الخروج ({user.displayName || user.email})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    loginWithGoogle();
                    setMenuOpen(false);
                  }}
                  className="lux-button-solid w-full text-center"
                >
                  تسجيل الدخول بحساب Google
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
