import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import api from "../services/api";
import {
  HOME_TAB,
  articleSlugFromPath,
  knowledgeTab,
  moveTabToIndex,
  splitPath,
  tabFromPath,
} from "../navigation/tabs";

const TabsContext = createContext(null);

export function TabsProvider({ children }) {
  const [categories, setCategories] = useState([]);
  const [tabs, setTabs] = useState([{ ...HOME_TAB }]);
  const [activeId, setActiveId] = useState(HOME_TAB.id);
  const navigators = useRef({});
  const pendingPaths = useRef({});
  const articleTabs = useRef({});
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;

  useEffect(() => {
    api.get("/knowledge/categories").then((res) => setCategories(res.data || [])).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!categories.length) return;
    setTabs((current) => current.map((tab) => {
      if (!tab.id.startsWith("knowledge:")) return tab;
      const slug = tab.id.slice("knowledge:".length);
      const category = categories.find((item) => item.slug === slug);
      return category ? { ...tab, title: category.name } : tab;
    }));
  }, [categories]);

  const resolveTab = useCallback(async (pathname) => {
    const articleSlug = articleSlugFromPath(pathname);
    if (articleSlug) {
      if (articleTabs.current[articleSlug]) return articleTabs.current[articleSlug];
      try {
        const response = await api.get(`/knowledge/articles/${articleSlug}`);
        const slug = response.data?.categorySlug;
        if (!slug) return null;
        const tab = knowledgeTab(slug, response.data.category);
        articleTabs.current[articleSlug] = tab;
        return tab;
      } catch {
        return null;
      }
    }
    return tabFromPath(pathname, categories);
  }, [categories]);

  const registerNavigator = useCallback((tabId, navigate) => {
    navigators.current[tabId] = navigate;
    const pending = pendingPaths.current[tabId];
    if (pending) {
      delete pendingPaths.current[tabId];
      navigate(pending);
    }
    return () => {
      if (navigators.current[tabId] === navigate) delete navigators.current[tabId];
    };
  }, []);

  const openResolved = useCallback((resolved, href, { navigateExisting = true } = {}) => {
    const existing = tabsRef.current.find((tab) => tab.id === resolved.id);
    setTabs((current) => {
      const currentExisting = current.find((tab) => tab.id === resolved.id);
      if (currentExisting) {
        if (!navigateExisting) return current;
        return current.map((tab) => (
          tab.id === resolved.id ? { ...tab, title: resolved.title || tab.title, path: href } : tab
        ));
      }
      return [...current, { id: resolved.id, title: resolved.title, home: resolved.home, path: href }];
    });
    setActiveId(resolved.id);
    if (existing && !navigateExisting) return true;
    if (navigators.current[resolved.id]) navigators.current[resolved.id](href);
    else pendingPaths.current[resolved.id] = href;
    return true;
  }, []);

  const openPath = useCallback(async (to) => {
    const { pathname, href } = splitPath(to);
    const resolved = await resolveTab(pathname);
    if (!resolved) return false;
    return openResolved(resolved, href, { navigateExisting: true });
  }, [openResolved, resolveTab]);

  const openModule = useCallback(async (to) => {
    const { pathname, href } = splitPath(to);
    const resolved = await resolveTab(pathname);
    if (!resolved) return false;
    return openResolved(resolved, href, { navigateExisting: false });
  }, [openResolved, resolveTab]);

  const activateTab = useCallback((tabId) => {
    setActiveId(tabId);
  }, []);

  const closeTab = useCallback((tabId) => {
    setTabs((current) => {
      const next = current.filter((tab) => tab.id !== tabId);
      const remaining = next.length ? next : [{ ...HOME_TAB }];
      setActiveId((currentActive) => {
        if (currentActive !== tabId && remaining.some((tab) => tab.id === currentActive)) return currentActive;
        return remaining.at(-1)?.id || HOME_TAB.id;
      });
      return remaining;
    });
    delete navigators.current[tabId];
    delete pendingPaths.current[tabId];
  }, []);

  const moveTab = useCallback((tabId, toIndex) => {
    setTabs((current) => moveTabToIndex(current, tabId, toIndex));
  }, []);

  const updateTabPath = useCallback((tabId, path, title) => {
    setTabs((current) => current.map((tab) => (
      tab.id === tabId ? { ...tab, path, title: title || tab.title } : tab
    )));
  }, []);

  const activeTab = tabs.find((tab) => tab.id === activeId) || tabs[0] || HOME_TAB;

  const value = useMemo(() => ({
    enabled: true,
    tabs,
    activeId,
    activePath: activeTab.path || "/",
    categories,
    openPath,
    openModule,
    activateTab,
    closeTab,
    moveTab,
    registerNavigator,
    updateTabPath,
    resolveTab,
  }), [tabs, activeId, activeTab.path, categories, openPath, openModule, activateTab, closeTab, moveTab, registerNavigator, updateTabPath, resolveTab]);

  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
}

export function useTabs() {
  return useContext(TabsContext);
}
