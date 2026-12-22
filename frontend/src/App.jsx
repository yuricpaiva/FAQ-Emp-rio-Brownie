import { Suspense, lazy, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import FormsAccessRoute from "./components/FormsAccessRoute";
import PurchasesAccessRoute from "./components/PurchasesAccessRoute";
import SacAccessRoute from "./components/SacAccessRoute";
import TableReservationsAccessRoute from "./components/TableReservationsAccessRoute";
import PwaManager from "./components/PwaManager";
import TopNav from "./components/TopNav";
import { WorkspacePanes, WorkspaceTabBar } from "./components/WorkspaceTabs";
import { SystemNotificationProvider } from "./components/SystemNotification";
import { TabsProvider, useTabs } from "./context/TabsContext";
import { useAuth } from "./context/AuthContext";
import { PURCHASE_ALLOWED_ROLES } from "./constants/purchaseAccess";
import { isFullPagePath, isWidePagePath, splitPath } from "./navigation/tabs";
import { MOBILE_WIDTH_QUERY, isMobileScreen, nextMobileLayout } from "./navigation/viewport";

const Home = lazy(() => import("./pages/Home"));
const Category = lazy(() => import("./pages/Category"));
const Article = lazy(() => import("./pages/Article"));
const AiAssistant = lazy(() => import("./pages/AiAssistant"));
const PowerBI = lazy(() => import("./pages/PowerBI"));
const PcpEb = lazy(() => import("./pages/PcpEb"));
const PcpOrders = lazy(() => import("./pages/PcpOrders"));
const PcpWorkshop = lazy(() => import("./pages/PcpWorkshop"));
const PcpWorkshopEditor = lazy(() => import("./pages/PcpWorkshopEditor"));
const PcpWorkshopCompare = lazy(() => import("./pages/PcpWorkshopCompare"));
const ProductionPlanning = lazy(() => import("./pages/ProductionPlanning"));
const NewProductionPlanning = lazy(() => import("./pages/NewProductionPlanning"));
const StockCounts = lazy(() => import("./pages/StockCounts"));
const StockCountEntry = lazy(() => import("./pages/StockCountEntry"));
const Reservations = lazy(() => import("./pages/Reservations"));
const TableReservations = lazy(() => import("./pages/TableReservations"));
const Events = lazy(() => import("./pages/Events"));
const PurchaseOrders = lazy(() => import("./pages/PurchaseOrders"));
const PurchaseOrderForm = lazy(() => import("./pages/PurchaseOrderForm"));
const PurchaseOrderDetail = lazy(() => import("./pages/PurchaseOrderDetail"));
const PurchaseOrderReceipt = lazy(() => import("./pages/PurchaseOrderReceipt"));
const FormsModels = lazy(() => import("./pages/FormsModels"));
const FormModelEditor = lazy(() => import("./pages/FormModelEditor"));
const FormSubmissions = lazy(() => import("./pages/FormSubmissions"));
const FormSubmission = lazy(() => import("./pages/FormSubmission"));
const SacComplaints = lazy(() => import("./pages/SacComplaints"));
const SacComplaintForm = lazy(() => import("./pages/SacComplaintForm"));
const SacComplaintDetail = lazy(() => import("./pages/SacComplaintDetail"));
const SacMyStoreComplaints = lazy(() => import("./pages/SacMyStoreComplaints"));
const PoolRanking = lazy(() => import("./pages/PoolRanking"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminNewArticle = lazy(() => import("./pages/AdminNewArticle"));
const AdminEditArticle = lazy(() => import("./pages/AdminEditArticle"));
const AdminPool = lazy(() => import("./pages/AdminPool"));
const AdminSettings = lazy(() => import("./pages/AdminSettings"));
const NotFound = lazy(() => import("./pages/NotFound"));

function RouteLoader() {
  return (
    <div className="app-loader">
      <div className="app-loader__card">
        <span className="app-loader__dot" />
        <p>Carregando tela...</p>
      </div>
    </div>
  );
}

function AppRoutes({ includeLogin = true }) {
  return (
    <Suspense fallback={<RouteLoader />}>
      <Routes>
        {includeLogin && <Route path="/login" element={<AdminLogin />} />}
        {includeLogin && <Route path="/admin/login" element={<Navigate to="/login" replace />} />}
        <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="/categoria/:slug" element={<ProtectedRoute><Category /></ProtectedRoute>} />
        <Route path="/artigo/:slug" element={<ProtectedRoute><Article /></ProtectedRoute>} />
        <Route path="/assistente" element={<ProtectedRoute><AiAssistant /></ProtectedRoute>} />
        <Route path="/power-bi" element={<ProtectedRoute><PowerBI /></ProtectedRoute>} />
        <Route
          path="/pcp-eb"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><PcpEb /></ProtectedRoute>}
        />
        <Route
          path="/pcp-eb/ordens"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><PcpOrders /></ProtectedRoute>}
        />
        <Route
          path="/pcp-eb/oficina"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><PcpWorkshop /></ProtectedRoute>}
        />
        <Route
          path="/pcp-eb/oficina/nova"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><PcpWorkshopEditor /></ProtectedRoute>}
        />
        <Route
          path="/pcp-eb/oficina/comparar"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><PcpWorkshopCompare /></ProtectedRoute>}
        />
        <Route
          path="/pcp-eb/oficina/:id"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><PcpWorkshopEditor /></ProtectedRoute>}
        />
        <Route
          path="/planejamento-producao"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><ProductionPlanning /></ProtectedRoute>}
        />
        <Route
          path="/planejamento-producao/nova"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><NewProductionPlanning /></ProtectedRoute>}
        />
        <Route
          path="/planejamento-producao/:day/editar"
          element={<ProtectedRoute roles={["admin", "production_manager"]}><NewProductionPlanning /></ProtectedRoute>}
        />
        <Route
          path="/planejamento-producao/configuracoes"
          element={<ProtectedRoute roles={["admin"]}><Navigate to="/admin/configuracoes?tab=production" replace /></ProtectedRoute>}
        />
        <Route
          path="/contagem-estoque"
          element={<ProtectedRoute roles={["store", "admin", "production_manager"]}><StockCounts /></ProtectedRoute>}
        />
        <Route
          path="/contagem-estoque/:id"
          element={<ProtectedRoute roles={["store", "admin", "production_manager"]}><StockCountEntry /></ProtectedRoute>}
        />
        <Route path="/ranking-bolao" element={<ProtectedRoute><PoolRanking /></ProtectedRoute>} />
        <Route path="/reservas" element={<ProtectedRoute><Reservations /></ProtectedRoute>} />
        <Route path="/reservas-mesas" element={<ProtectedRoute><TableReservationsAccessRoute><TableReservations /></TableReservationsAccessRoute></ProtectedRoute>} />
        <Route path="/eventos" element={<ProtectedRoute><Events /></ProtectedRoute>} />
        <Route path="/compras/pedidos" element={<ProtectedRoute roles={PURCHASE_ALLOWED_ROLES}><PurchasesAccessRoute><PurchaseOrders /></PurchasesAccessRoute></ProtectedRoute>} />
        <Route path="/compras/pedidos/novo" element={<ProtectedRoute roles={PURCHASE_ALLOWED_ROLES}><PurchasesAccessRoute><PurchaseOrderForm /></PurchasesAccessRoute></ProtectedRoute>} />
        <Route path="/compras/pedidos/:id" element={<ProtectedRoute roles={PURCHASE_ALLOWED_ROLES}><PurchasesAccessRoute><PurchaseOrderDetail /></PurchasesAccessRoute></ProtectedRoute>} />
        <Route path="/compras/pedidos/:id/editar" element={<ProtectedRoute roles={PURCHASE_ALLOWED_ROLES}><PurchasesAccessRoute><PurchaseOrderForm /></PurchasesAccessRoute></ProtectedRoute>} />
        <Route path="/compras/pedidos/:id/conferencia" element={<ProtectedRoute roles={PURCHASE_ALLOWED_ROLES}><PurchasesAccessRoute><PurchaseOrderReceipt /></PurchasesAccessRoute></ProtectedRoute>} />
        <Route path="/forms/preenchimentos" element={<ProtectedRoute><FormsAccessRoute><FormSubmissions /></FormsAccessRoute></ProtectedRoute>} />
        <Route path="/forms/preenchimentos/:id" element={<ProtectedRoute><FormsAccessRoute><FormSubmission /></FormsAccessRoute></ProtectedRoute>} />
        <Route path="/forms/modelos" element={<ProtectedRoute roles={["admin"]}><FormsAccessRoute><FormsModels /></FormsAccessRoute></ProtectedRoute>} />
        <Route path="/forms/modelos/novo" element={<ProtectedRoute roles={["admin"]}><FormsAccessRoute><FormModelEditor /></FormsAccessRoute></ProtectedRoute>} />
        <Route path="/forms/modelos/:id/editar" element={<ProtectedRoute roles={["admin"]}><FormsAccessRoute><FormModelEditor /></FormsAccessRoute></ProtectedRoute>} />
        <Route path="/sac/reclamacoes" element={<ProtectedRoute><SacAccessRoute><SacComplaints /></SacAccessRoute></ProtectedRoute>} />
        <Route path="/sac/reclamacoes/nova" element={<ProtectedRoute><SacAccessRoute><SacComplaintForm /></SacAccessRoute></ProtectedRoute>} />
        <Route path="/sac/reclamacoes/:id" element={<ProtectedRoute><SacAccessRoute><SacComplaintDetail /></SacAccessRoute></ProtectedRoute>} />
        <Route path="/sac/reclamacoes/:id/editar" element={<ProtectedRoute><SacAccessRoute><SacComplaintForm /></SacAccessRoute></ProtectedRoute>} />
        <Route path="/sac/minha-loja" element={<ProtectedRoute roles={["store"]}><SacMyStoreComplaints /></ProtectedRoute>} />
        <Route path="/sac/minha-loja/:id" element={<ProtectedRoute roles={["store"]}><SacMyStoreComplaints /></ProtectedRoute>} />
        <Route
          path="/admin/dashboard"
          element={<ProtectedRoute roles={["creator", "admin"]}><AdminDashboard /></ProtectedRoute>}
        />
        <Route
          path="/admin/artigos/novo"
          element={<ProtectedRoute roles={["creator", "admin"]}><AdminNewArticle /></ProtectedRoute>}
        />
        <Route
          path="/admin/artigos/:id/editar"
          element={<ProtectedRoute roles={["creator", "admin"]}><AdminEditArticle /></ProtectedRoute>}
        />
        <Route
          path="/admin/bolao"
          element={<ProtectedRoute roles={["admin"]}><AdminPool /></ProtectedRoute>}
        />
        <Route
          path="/admin/configuracoes"
          element={<ProtectedRoute roles={["admin"]}><AdminSettings /></ProtectedRoute>}
        />
        <Route path="*" element={<ProtectedRoute><NotFound /></ProtectedRoute>} />
      </Routes>
    </Suspense>
  );
}

function contentClasses(pathname) {
  const isFullPage = isFullPagePath(pathname);
  const isWidePage = isWidePagePath(pathname);
  return {
    contentClassName: [
      "app-shell__content",
      isFullPage ? "app-shell__content--full" : "",
      isWidePage ? "app-shell__content--wide" : "",
    ].filter(Boolean).join(" "),
    innerClassName: [
      "app-shell__inner",
      isFullPage ? "app-shell__inner--full" : "",
      isWidePage ? "app-shell__inner--wide" : "",
    ].filter(Boolean).join(" "),
  };
}

const routerFuture = { v7_startTransition: true, v7_relativeSplatPath: true };

function DesktopWorkspace() {
  const { user, loading } = useAuth();
  const { activePath } = useTabs();
  const pathname = splitPath(activePath).pathname;
  const { contentClassName, innerClassName } = contentClasses(pathname);

  useEffect(() => {
    if (window.location.pathname !== "/") window.history.replaceState({}, "", "/");
  }, []);

  useEffect(() => {
    if (!loading && !user) window.location.replace("/login");
  }, [loading, user]);

  if (loading || !user) {
    return (
      <div className="app-loader">
        <div className="app-loader__card">
          <span className="app-loader__dot" />
          <p>Carregando sua base interna...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell app-shell--tabs">
      <BrowserRouter future={routerFuture}>
        <TopNav />
        <PwaManager />
      </BrowserRouter>
      <WorkspaceTabBar />
      <main className={contentClassName}>
        <div className={innerClassName}>
          <WorkspacePanes renderRoutes={() => <AppRoutes includeLogin={false} />} />
        </div>
      </main>
    </div>
  );
}

function MobileShell() {
  const location = useLocation();
  const { contentClassName, innerClassName } = contentClasses(location.pathname);

  return (
    <div className="app-shell">
      <TopNav />
      <main className={contentClassName}>
        <div className={innerClassName}>
          <AppRoutes />
        </div>
      </main>
      <PwaManager />
    </div>
  );
}

function App() {
  const { user, loading } = useAuth();
  const [isMobile, setIsMobile] = useState(() => isMobileScreen());

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_WIDTH_QUERY);
    const syncMobile = () => setIsMobile((current) => nextMobileLayout(current));
    mediaQuery.addEventListener("change", syncMobile);
    window.addEventListener("afterprint", syncMobile);
    return () => {
      mediaQuery.removeEventListener("change", syncMobile);
      window.removeEventListener("afterprint", syncMobile);
    };
  }, []);

  let content;
  if (loading) {
    content = (
      <div className="app-loader">
        <div className="app-loader__card">
          <span className="app-loader__dot" />
          <p>Carregando sua base interna...</p>
        </div>
      </div>
    );
  } else if (!user) {
    content = (
      <BrowserRouter future={routerFuture}>
        <AppRoutes />
        <PwaManager />
      </BrowserRouter>
    );
  } else if (isMobile) {
    content = (
      <BrowserRouter future={routerFuture}>
        <MobileShell />
      </BrowserRouter>
    );
  } else {
    content = (
      <TabsProvider>
        <DesktopWorkspace />
      </TabsProvider>
    );
  }

  return <SystemNotificationProvider>{content}</SystemNotificationProvider>;
}

export default App;
