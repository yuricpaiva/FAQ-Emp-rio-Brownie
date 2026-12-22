import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  Factory,
  FileText,
  Home,
  LayoutDashboard,
  Menu,
  MessageSquareWarning,
  PackageCheck,
  Settings,
  ShoppingCart,
  Trophy,
  Wrench,
  X,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import { getCategoryIcon } from "../constants/categoryIcons";
import SystemNotification from "./SystemNotification";
import NotificationBell from "./NotificationBell";
import AccessibleDialog from "./AccessibleDialog";
import { getPurchaseAccess } from "../services/purchaseOrderService";
import { PROFILE_MENU, buildNavigation, nextOpenMenu, sectionForPath } from "../navigation/model";
import { useTabs } from "../context/TabsContext";
import { splitPath } from "../navigation/tabs";
import { MOBILE_WIDTH_QUERY, isMobileScreen, nextMobileLayout } from "../navigation/viewport";
import SystemSearch from "./SystemSearch";
const ICONS = {
  home: Home,
  "book-open": BookOpen,
  "calendar-range": CalendarRange,
  "calendar-days": CalendarDays,
  wrench: Wrench,
  factory: Factory,
  "clipboard-check": ClipboardCheck,
  "package-check": PackageCheck,
  "file-text": FileText,
  "shopping-cart": ShoppingCart,
  "message-square-warning": MessageSquareWarning,
  "calendar-check": CalendarCheck2,
  settings: Settings,
  "bar-chart": BarChart3,
  trophy: Trophy,
  "layout-dashboard": LayoutDashboard,
};

function ItemIcon({ icon }) {
  if (icon === "browninho") return <span className="topnav__browninho" aria-hidden="true" />;
  const Icon = ICONS[icon];
  if (Icon) return <Icon className="topnav__icon" size={15} aria-hidden="true" />;
  return <img src={getCategoryIcon(icon)} alt="" className="topnav__category-icon" />;
}

function TopNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const tabs = useTabs();
  const { user, logout, updateUser, endSession, hasRole } = useAuth();
  const currentPath = tabs?.enabled ? splitPath(tabs.activePath).pathname : location.pathname;
  const rootRef = useRef(null);
  const menuButtonRef = useRef(null);
  const sheetRef = useRef(null);
  const wasMobileOpen = useRef(false);
  const [isMobile, setIsMobile] = useState(() => isMobileScreen());
  const [openMenu, setOpenMenu] = useState(null);
  const [dismissBell, setDismissBell] = useState(0);
  const [categories, setCategories] = useState([]);
  const [poolEnabled, setPoolEnabled] = useState(false);
  const [powerBiAccess, setPowerBiAccess] = useState(false);
  const [formsAccess, setFormsAccess] = useState(false);
  const [purchasesAccess, setPurchasesAccess] = useState(false);
  const [sacAccess, setSacAccess] = useState(false);
  const [tableReservationsAccess, setTableReservationsAccess] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formPhoto, setFormPhoto] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => { setOpenMenu(null); }, [currentPath]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_WIDTH_QUERY);
    const syncMobile = () => {
      setIsMobile((current) => {
        const next = nextMobileLayout(current);
        if (next !== current) setOpenMenu(null);
        return next;
      });
    };
    mediaQuery.addEventListener("change", syncMobile);
    window.addEventListener("afterprint", syncMobile);
    return () => {
      mediaQuery.removeEventListener("change", syncMobile);
      window.removeEventListener("afterprint", syncMobile);
    };
  }, []);

  useEffect(() => {
    if (!isMobile) return undefined;
    if (openMenu === "mobile") sheetRef.current?.querySelector("a, button")?.focus();
    else if (wasMobileOpen.current) menuButtonRef.current?.focus();
    wasMobileOpen.current = openMenu === "mobile";
    return undefined;
  }, [isMobile, openMenu]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const closeOnOutsidePointer = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpenMenu(null);
    };
    const closeOnEscape = (event) => { if (event.key === "Escape") setOpenMenu(null); };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMenu]);

  useEffect(() => {
    const loadAccess = () => api.get("/knowledge/power-bi-config").then((res) => setPowerBiAccess(res.data.enabled && res.data.hasAccess)).catch(() => setPowerBiAccess(false));
    loadAccess();
    window.addEventListener("power-bi-settings-updated", loadAccess);
    return () => window.removeEventListener("power-bi-settings-updated", loadAccess);
  }, []);
  useEffect(() => {
    const loadAccess = () => api.get("/forms/access").then((res) => setFormsAccess(Boolean(res.data.hasAccess))).catch(() => setFormsAccess(false));
    loadAccess();
    window.addEventListener("forms-settings-updated", loadAccess);
    return () => window.removeEventListener("forms-settings-updated", loadAccess);
  }, []);
  useEffect(() => {
    const loadAccess = () => getPurchaseAccess().then((result) => setPurchasesAccess(Boolean(result.hasAccess))).catch(() => setPurchasesAccess(false));
    loadAccess();
    window.addEventListener("purchase-settings-updated", loadAccess);
    return () => window.removeEventListener("purchase-settings-updated", loadAccess);
  }, [user?.id, user?.role]);
  useEffect(() => {
    const loadAccess = () => api.get("/sac/access").then((response) => setSacAccess(Boolean(response.data.hasAccess))).catch(() => setSacAccess(false));
    loadAccess();
    window.addEventListener("sac-settings-updated", loadAccess);
    return () => window.removeEventListener("sac-settings-updated", loadAccess);
  }, [user?.id, user?.role]);
  useEffect(() => {
    const loadAccess = () => api.get("/table-reservations/access").then((response) => setTableReservationsAccess(Boolean(response.data.hasAccess))).catch(() => setTableReservationsAccess(false));
    loadAccess();
    window.addEventListener("table-reservations-settings-updated", loadAccess);
    return () => window.removeEventListener("table-reservations-settings-updated", loadAccess);
  }, [user?.id, user?.role]);
  useEffect(() => { if (user) { setFormName(user.name || ""); setFormEmail(user.email || ""); } }, [user]);
  useEffect(() => { api.get("/knowledge/categories").then((res) => setCategories(res.data)).catch(() => setCategories([])); }, []);
  useEffect(() => {
    api.get("/knowledge/pool-settings").then((res) => setPoolEnabled(res.data.poolEnabled)).catch(() => setPoolEnabled(false));
    const update = (event) => setPoolEnabled(Boolean(event.detail?.poolEnabled));
    window.addEventListener("pool-settings-updated", update);
    return () => window.removeEventListener("pool-settings-updated", update);
  }, []);

  const initials = useMemo(() => user?.name?.split(" ").filter(Boolean).map((word) => word[0]?.toUpperCase()).join("").slice(0, 2) || "US", [user]);
  const navigation = useMemo(() => buildNavigation({
    hasRole,
    categories,
    access: {
      powerBi: powerBiAccess,
      forms: formsAccess,
      purchases: purchasesAccess,
      sac: sacAccess,
      tableReservations: tableReservationsAccess,
      pool: poolEnabled,
    },
  }), [hasRole, categories, powerBiAccess, formsAccess, purchasesAccess, sacAccess, tableReservationsAccess, poolEnabled]);
  const currentSection = sectionForPath(currentPath);
  const closeMenus = () => setOpenMenu(null);
  const openDestination = (to, event) => {
    if (!tabs?.enabled) return;
    event.preventDefault();
    closeMenus();
    tabs.openModule(to);
  };
  const toggleMenu = (menuId) => {
    setDismissBell((value) => value + 1);
    setOpenMenu((current) => nextOpenMenu(current, menuId));
  };
  const openProfile = () => { closeMenus(); setMessage(""); setFormPassword(""); setFormPhoto(null); setShowProfile(true); };
  const closeProfile = useCallback(() => setShowProfile(false), []);
  const handleLogout = async () => { closeMenus(); await logout(); navigate("/login", { replace: true }); };
  const handleProfileSave = async (event) => {
    event.preventDefault();
    setMessage("");
    try {
      let photoUrl = user?.photoUrl || "";
      if (formPhoto) {
        const data = new FormData();
        data.append("file", formPhoto);
        const upload = await api.post("/admin/uploads", data, { headers: { "Content-Type": "multipart/form-data" } });
        photoUrl = upload.data.url;
      }
      const payload = { name: formName, email: formEmail, photoUrl };
      if (formPassword) payload.password = formPassword;
      const response = await api.put("/admin/users/me", payload);
      if (formPassword) { setShowProfile(false); endSession("Senha alterada. Entre novamente com sua nova senha."); return; }
      updateUser(response.data);
      setShowProfile(false);
    } catch (error) {
      setMessage(error.response?.data?.error || "Não foi possível atualizar o perfil. Tente novamente.");
    }
  };
  const onBellOpen = useCallback((open) => { if (open) setOpenMenu(null); }, []);

  const avatar = user?.photoUrl
    ? <img src={user.photoUrl} alt="" className="topnav__avatar" />
    : <span className="topnav__avatar topnav__avatar--fallback" aria-hidden="true">{initials}</span>;

  const renderItems = (items) => items.map((entry) => (
    tabs?.enabled ? (
      <a
        key={entry.id}
        href={entry.to}
        className={`topnav__option${currentPath === entry.to || currentPath.startsWith(`${entry.to}/`) ? " is-on" : ""}`}
        onClick={(event) => openDestination(entry.to, event)}
      >
        <ItemIcon icon={entry.icon} />
        <span>{entry.label}</span>
      </a>
    ) : (
      <NavLink key={entry.id} to={entry.to} className={({ isActive }) => `topnav__option${isActive ? " is-on" : ""}`} onClick={closeMenus}>
        <ItemIcon icon={entry.icon} />
        <span>{entry.label}</span>
      </NavLink>
    )
  ));

  return (
    <>
      <header ref={rootRef} className="topnav">
        <div className="topnav__bar">
          <Link to="/" className="topnav__brand" onClick={(event) => (tabs?.enabled ? openDestination("/", event) : closeMenus())}>
            <strong>FAQ</strong>
          </Link>
          <nav className="topnav__links" aria-label="Navegação principal">
            {navigation.primary.map((entry) => (
              tabs?.enabled ? (
                <a
                  key={entry.id}
                  href={entry.to}
                  className={`topnav__link${(entry.to === "/" ? currentPath === "/" : currentPath === entry.to || currentPath.startsWith(`${entry.to}/`)) ? " is-current" : ""}`}
                  onClick={(event) => openDestination(entry.to, event)}
                >
                  <span>{entry.label}</span>
                </a>
              ) : (
                <NavLink key={entry.id} to={entry.to} end={entry.to === "/"} className={({ isActive }) => `topnav__link${isActive ? " is-current" : ""}`} onClick={closeMenus}>
                  <span>{entry.label}</span>
                </NavLink>
              )
            ))}
            {navigation.groups.map((group) => {
              const open = openMenu === group.id;
              return (
                <div key={group.id} className="topnav__group">
                  <button
                    type="button"
                    className={`topnav__link${currentSection === group.id ? " is-current" : ""}`}
                    aria-expanded={open}
                    aria-controls={`${group.id}-menu`}
                    onClick={() => toggleMenu(group.id)}
                  >
                    <span>{group.label}</span>
                    <ChevronDown size={14} className={`topnav__chevron${open ? " is-open" : ""}`} aria-hidden="true" />
                  </button>
                  {open && !isMobile && (
                    <div id={`${group.id}-menu`} className="topnav__menu" role="menu">
                      {group.items.length ? renderItems(group.items) : group.id === "knowledge" && <span className="topnav__empty">Nenhuma categoria disponível</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
          <div className="topnav__tools">
            <SystemSearch
              navigation={navigation}
              hasRole={hasRole}
              access={{
                powerBi: powerBiAccess,
                forms: formsAccess,
                purchases: purchasesAccess,
                sac: sacAccess,
                tableReservations: tableReservationsAccess,
                pool: poolEnabled,
              }}
            />
            <NotificationBell onOpenChange={onBellOpen} dismissSignal={dismissBell} />
            <div className="topnav__account">
              <button type="button" className="topnav__account-button" aria-expanded={openMenu === "profile"} aria-haspopup="menu" aria-label={`Menu de ${user?.name || "usuário"}`} onClick={() => toggleMenu("profile")}>
                {avatar}
                <span className="topnav__identity">
                  <small>Bem-vindo</small>
                  <span className="topnav__name">{user?.name}</span>
                </span>
              </button>
              {openMenu === "profile" && (
                <div className="topnav__menu topnav__menu--account" role="menu">
                  {PROFILE_MENU.map((entry) => (
                    <button key={entry.id} type="button" className="topnav__option" role="menuitem" onClick={entry.id === "logout" ? handleLogout : openProfile}>
                      {entry.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              ref={menuButtonRef}
              type="button"
              className="topnav__menu-button"
              aria-expanded={openMenu === "mobile"}
              aria-controls="topnav-mobile"
              aria-label={openMenu === "mobile" ? "Fechar menu" : "Abrir menu"}
              onClick={() => toggleMenu("mobile")}
            >
              {openMenu === "mobile" ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {isMobile && openMenu === "mobile" && (
          <div ref={sheetRef} id="topnav-mobile" className="topnav__sheet">
            {navigation.primary.map((entry) => (
              <NavLink key={entry.id} to={entry.to} end={entry.to === "/"} className="topnav__option" onClick={closeMenus}>
                <ItemIcon icon={entry.icon} />
                <span>{entry.label}</span>
              </NavLink>
            ))}
            {navigation.groups.map((group) => (
              <section key={group.id}>
                <h2>{group.label}</h2>
                {group.items.length ? renderItems(group.items) : group.id === "knowledge" && <span className="topnav__empty">Nenhuma categoria disponível</span>}
              </section>
            ))}
          </div>
        )}
        {isMobile && openMenu === "mobile" && <button type="button" className="topnav__overlay" aria-label="Fechar menu" onClick={closeMenus} />}
      </header>
      {showProfile && (
        <AccessibleDialog labelId="profile-dialog-title" onClose={closeProfile}>
          <div className="modal-card__header">
            <h2 id="profile-dialog-title">Editar perfil</h2>
            <button type="button" onClick={closeProfile} aria-label="Fechar edição do perfil">×</button>
          </div>
          <form className="form-grid" onSubmit={handleProfileSave}>
            <label><span>Nome</span><input value={formName} onChange={(event) => setFormName(event.target.value)} maxLength={120} required /></label>
            <label><span>E-mail</span><input type="email" value={formEmail} onChange={(event) => setFormEmail(event.target.value)} required /></label>
            <label><span>Nova senha</span><input type="password" value={formPassword} onChange={(event) => setFormPassword(event.target.value)} placeholder="Deixe em branco para manter" autoComplete="new-password" /></label>
            <label><span>Foto do perfil</span><input type="file" accept="image/*" onChange={(event) => setFormPhoto(event.target.files?.[0] || null)} /></label>
            {message && <SystemNotification variant="error">{message}</SystemNotification>}
            <div className="form-actions">
              <button type="button" className="button button--ghost" onClick={closeProfile}>Cancelar</button>
              <button type="submit" className="button">Salvar perfil</button>
            </div>
          </form>
        </AccessibleDialog>
      )}
    </>
  );
}

export default TopNav;
