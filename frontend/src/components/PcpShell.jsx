import { NavLink, useLocation } from "react-router-dom";
import { ClipboardList, Factory, Hammer, LayoutDashboard, Plus } from "lucide-react";

const MODULE_NAV = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard, to: "/pcp-eb", end: true },
  { id: "ordens", label: "Ordens", Icon: ClipboardList, to: "/pcp-eb/ordens", end: false },
  { id: "oficina", label: "Oficina", Icon: Hammer, to: "/pcp-eb/oficina", end: false },
];

function PcpShell({ contextLabel = "" }) {
  const location = useLocation();

  return (
    <header className="pcp-shell" aria-label="Menu do PCP EB">
      <div className="pcp-shell__bar">
        <div className="pcp-shell__brand">
          <Factory size={18} aria-hidden="true" />
          <div>
            <strong>PCP EB</strong>
            {contextLabel ? <span>{contextLabel}</span> : null}
          </div>
        </div>

        <nav className="pcp-shell__nav" aria-label="Navegação do PCP EB">
          {MODULE_NAV.map(({ id, label, Icon, to, end }) => {
            if (!to) {
              return (
                <span key={id} className="pcp-shell__nav-item" aria-disabled="true">
                  <Icon size={15} aria-hidden="true" />
                  {label}
                </span>
              );
            }

            const active = end
              ? location.pathname === to
              : location.pathname === to || location.pathname.startsWith(`${to}/`);

            return (
              <NavLink
                key={id}
                to={to}
                end={end}
                className={`pcp-shell__nav-item${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={15} aria-hidden="true" />
                {label}
              </NavLink>
            );
          })}
        </nav>

        <span className="pcp-shell__cta" aria-disabled="true">
          <Plus size={16} aria-hidden="true" />
          Nova produção
        </span>
      </div>
    </header>
  );
}

export default PcpShell;
