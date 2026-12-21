import { useEffect, useRef, useState } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { useTabs } from "../context/TabsContext";
import { articleSlugFromPath, tabFromPath, tabInsertIndex } from "../navigation/tabs";

function TabLocationBridge({ tabId }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { registerNavigator, resolveTab, openPath, updateTabPath } = useTabs();
  const previousPath = useRef(`${location.pathname}${location.search}`);

  useEffect(() => registerNavigator(tabId, navigate), [tabId, navigate, registerNavigator]);

  useEffect(() => {
    let cancelled = false;
    const href = `${location.pathname}${location.search}`;
    (async () => {
      const resolved = await resolveTab(location.pathname);
      if (cancelled) return;
      if (resolved && resolved.id !== tabId) {
        await openPath(href);
        navigate(previousPath.current, { replace: true });
        return;
      }
      previousPath.current = href;
      updateTabPath(tabId, href, resolved?.title);
    })();
    return () => {
      cancelled = true;
    };
  }, [location.pathname, location.search, tabId, navigate, resolveTab, openPath, updateTabPath]);

  return null;
}

function TabPane({ tab, active, children }) {
  const { categories, openPath } = useTabs();

  const onClickCapture = (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    if (articleSlugFromPath(url.pathname)) {
      event.preventDefault();
      event.stopPropagation();
      openPath(`${url.pathname}${url.search}`);
      return;
    }
    const resolved = tabFromPath(url.pathname, categories);
    if (!resolved || resolved.id === tab.id) return;
    event.preventDefault();
    event.stopPropagation();
    openPath(`${url.pathname}${url.search}`);
  };

  return (
    <div
      className={`workspace-pane${active ? " is-active" : ""}`}
      hidden={!active}
      onClickCapture={onClickCapture}
    >
      <MemoryRouter initialEntries={[tab.path || tab.home || "/"]}>
        <TabLocationBridge tabId={tab.id} />
        {children}
      </MemoryRouter>
    </div>
  );
}

function tabRectsFromDom() {
  return [...document.querySelectorAll("[data-tab-id]")].map((node) => {
    const rect = node.getBoundingClientRect();
    return { id: node.getAttribute("data-tab-id"), left: rect.left, width: rect.width };
  });
}

export function WorkspaceTabBar() {
  const { tabs, activeId, activateTab, closeTab, moveTab } = useTabs();
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [draggingId, setDraggingId] = useState(null);

  const endDrag = () => {
    dragRef.current = null;
    setDraggingId(null);
  };

  useEffect(() => {
    const onPointerMove = (event) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const distance = Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY);
      if (!drag.moved && distance < 6) return;
      drag.moved = true;
      suppressClickRef.current = true;
      setDraggingId(drag.tabId);
      moveTab(drag.tabId, tabInsertIndex(tabRectsFromDom(), drag.tabId, event.clientX));
    };

    const onPointerUp = (event) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const tabId = drag.tabId;
      endDrag();
      activateTab(tabId);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [activateTab, moveTab]);

  const onPointerDown = (event, tabId) => {
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(".workspace-tabs__close")) return;
    suppressClickRef.current = false;
    dragRef.current = {
      tabId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or already-released pointers still drag through the window listeners.
    }
  };

  const onTabClick = (tabId) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    activateTab(tabId);
  };

  return (
    <div className={`workspace-tabs${draggingId ? " is-dragging" : ""}`} role="tablist" aria-label="Módulos abertos">
      {tabs.map((tab) => {
        const selected = tab.id === activeId;
        return (
          <div
            key={tab.id}
            data-tab-id={tab.id}
            className={`workspace-tabs__tab${selected ? " is-active" : ""}${draggingId === tab.id ? " is-dragging" : ""}`}
            onPointerDown={(event) => onPointerDown(event, tab.id)}
          >
            <button
              type="button"
              role="tab"
              aria-selected={selected}
              className="workspace-tabs__button"
              onClick={() => onTabClick(tab.id)}
            >
              {tab.title}
            </button>
            <button
              type="button"
              className="workspace-tabs__close"
              aria-label={`Fechar ${tab.title}`}
              onClick={() => closeTab(tab.id)}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function WorkspacePanes({ renderRoutes }) {
  const { tabs, activeId } = useTabs();
  return (
    <div className="workspace-panes">
      {tabs.map((tab) => (
        <TabPane key={tab.id} tab={tab} active={tab.id === activeId}>
          {renderRoutes(tab)}
        </TabPane>
      ))}
    </div>
  );
}

