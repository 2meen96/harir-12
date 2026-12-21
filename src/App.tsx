import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import Navigation from './components/Navigation';
import Welcome from './pages/Welcome';
import { useAuth } from './services/firebase';
import { ThemeProvider } from './context/ThemeContext';
import { ImageModelProvider } from './context/ImageModelContext';

// Route-level code splitting so mobile visitors never download heavy studios (Filler, 3D, MediaPipe) upfront
const ServiceSelection = lazy(() => import('./pages/ServiceSelection'));
const ServiceCatalog = lazy(() => import('./pages/ServiceCatalog'));
const TryOn = lazy(() => import('./pages/TryOn'));
const Chat = lazy(() => import('./pages/Chat'));
const BrideFlow = lazy(() => import('./pages/BrideFlow'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const MedicalAesthetics = lazy(() => import('./pages/MedicalAesthetics'));
const AutoMakeover = lazy(() => import('./pages/AutoMakeover'));
const FillerBotoxSimulation = lazy(() => import('./pages/FillerBotoxSimulation'));
const MyAccount = lazy(() => import('./pages/MyAccount'));

function RouteLoadingFallback() {
  return (
    <div dir="rtl" className="flex-1 min-h-[55vh] w-full flex flex-col items-center justify-center bg-brand-canvas gap-3 px-4">
      <div className="w-8 h-8 rounded-full border-2 border-brand-ink border-t-brand-accent animate-spin" />
      <p className="text-xs font-bold text-brand-ink/80">جاري تجهيز الاستوديو...</p>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="flex-1 flex flex-col"
      >
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes location={location}>
            <Route path="/" element={<Welcome />} />
            <Route path="/services" element={<ServiceSelection />} />
            <Route path="/medical-aesthetics" element={<MedicalAesthetics />} />
            <Route path="/filler-botox" element={<FillerBotoxSimulation />} />
            <Route path="/services/:id" element={<ServiceCatalog />} />
            <Route path="/try-on" element={<TryOn />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/bride" element={<BrideFlow />} />
            <Route path="/auto-makeover" element={<AutoMakeover />} />
            <Route path="/my-account" element={<MyAccount />} />
            <Route path="/admin" element={<AdminPanel />} />
          </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <ThemeProvider>
        <div className="h-screen w-full flex flex-col items-center justify-center bg-brand-canvas gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-brand-ink border-t-brand-accent animate-spin" />
          <p className="micro-label text-brand-ink">AESTHETICA</p>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <ImageModelProvider>
        <Router>
          <div className="min-h-screen overflow-x-hidden bg-brand-canvas text-brand-ink font-sans antialiased flex flex-col transition-colors duration-300">
            <Navigation user={user} />
            <main className="flex-1 flex flex-col">
              <AnimatedRoutes />
            </main>
            <footer
              dir="rtl"
              className="border-t border-brand-ink/20 bg-brand-elevated/70 py-6 px-6 lg:px-12 print:hidden transition-colors duration-300"
            >
              <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-brand-ink/80">
                <div className="flex items-center gap-3">
                  <span className="font-serif text-base font-bold text-brand-ink">
                    AESTHETICA
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>منصة الاستشارات التجميلية والسريرية الذكية</span>
                </div>
                <div className="flex flex-wrap items-center gap-5 font-semibold">
                  <Link to="/services" className="hover:text-brand-ink transition-colors underline-offset-4 hover:underline">
                    بوابة الخدمات
                  </Link>
                  <Link to="/filler-botox" className="hover:text-brand-ink transition-colors underline-offset-4 hover:underline">
                    عيادة الفيلر والبوتوكس
                  </Link>
                  <Link to="/bride" className="hover:text-brand-ink transition-colors underline-offset-4 hover:underline">
                    جناح العروس
                  </Link>
                  <Link to="/auto-makeover" className="hover:text-brand-ink transition-colors underline-offset-4 hover:underline">
                    التجميل التلقائي
                  </Link>
                  <Link to="/chat" className="hover:text-brand-ink transition-colors underline-offset-4 hover:underline">
                    المستشار الذكي
                  </Link>
                  <Link to="/my-account" className="hover:text-brand-ink transition-colors underline-offset-4 hover:underline">
                    حسابي ومواعيدي
                  </Link>
                </div>
              </div>
            </footer>
          </div>
        </Router>
      </ImageModelProvider>
    </ThemeProvider>
  );
}
