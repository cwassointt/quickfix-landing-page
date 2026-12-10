import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import ServicePage from "./pages/ServicePage";
import LegalPage from "./pages/LegalPage";
import ComponentesPage from "./pages/ComponentesPage";
import { legalDocs } from "./data/legal";
import { servicePages } from "./data/pages";
import { heads } from "./lib/seo";

// Recepción, Taller y Seguimiento no son para Google: se descargan al abrirlas, no en cada visita a la web.
// El HTML pregenerado de esas dos rutas trae solo el fondo; el navegador las dibuja al cargar su archivo.
const RecepcionPage = lazy(() => import("./pages/RecepcionPage"));
const TallerPage = lazy(() => import("./pages/TallerPage"));
const SeguimientoPage = lazy(() => import("./pages/SeguimientoPage"));
const MensajesPage = lazy(() => import("./pages/MensajesPage"));
const AgendaPage = lazy(() => import("./pages/AgendaPage"));
const Cargando = () => <div className="min-h-[100svh] bg-[#050505]" />;

/** Rutas de la web. El router lo pone main.tsx (navegador) o entry-server.tsx (HTML pregenerado). */
const App = () => {
  const { pathname } = useLocation();

  // Al navegar dentro de la app, el título sigue a la página (el HTML pregenerado ya lo trae).
  useEffect(() => {
    const head = heads.find((h) => h.path === pathname || h.path === `${pathname}/`);
    if (head) document.title = head.title;
  }, [pathname]);

  return (
    <Routes>
      <Route path="/" element={<Index />} />
      {servicePages.map((p) => (
        <Route key={p.slug} path={`/${p.slug}`} element={<ServicePage page={p} />} />
      ))}
      {legalDocs.map((d) => (
        <Route key={d.slug} path={`/${d.slug}`} element={<LegalPage doc={d} />} />
      ))}
      <Route path="/componentes" element={<ComponentesPage />} />
      <Route path="/recepcion" element={<Suspense fallback={<Cargando />}><RecepcionPage /></Suspense>} />
      <Route path="/taller" element={<Suspense fallback={<Cargando />}><TallerPage /></Suspense>} />
      <Route path="/seguimiento" element={<Suspense fallback={<Cargando />}><SeguimientoPage /></Suspense>} />
      <Route path="/mensajes" element={<Suspense fallback={<Cargando />}><MensajesPage /></Suspense>} />

      <Route path="/agenda" element={<Suspense fallback={<Cargando />}><AgendaPage /></Suspense>} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default App;
