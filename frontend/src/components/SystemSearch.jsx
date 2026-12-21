import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import AccessibleDialog from "./AccessibleDialog";
import { useTabs } from "../context/TabsContext";
import { buildSearchCatalog, filterSearchCatalog, groupSearchResults } from "../navigation/systemSearch";

function SystemSearch({ navigation, hasRole, access }) {
  const navigate = useNavigate();
  const tabs = useTabs();
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [articles, setArticles] = useState([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [articleError, setArticleError] = useState("");

  const catalog = useMemo(
    () => buildSearchCatalog({ navigation, hasRole, access }),
    [navigation, hasRole, access],
  );
  const catalogHits = useMemo(() => filterSearchCatalog(catalog, query), [catalog, query]);
  const articleHits = useMemo(() => articles.map((article) => ({
    id: `article:${article.id}`,
    kind: "article",
    label: article.title,
    hint: article.category,
    excerpt: article.excerpt,
    to: article.to,
  })), [articles]);
  const results = useMemo(() => {
    if (!query.trim()) return catalogHits.filter((item) => item.kind !== "feature").slice(0, 12);
    return [...catalogHits, ...articleHits];
  }, [articleHits, catalogHits, query]);
  const groups = useMemo(() => groupSearchResults(results), [results]);
  const flatResults = useMemo(() => groups.flatMap((group) => group.items), [groups]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setArticles([]);
    setArticleError("");
    setActiveIndex(0);
  }, []);

  const openSearch = useCallback(() => {
    setOpen(true);
    setActiveIndex(0);
  }, []);

  const goTo = useCallback((item) => {
    if (!item) return;
    close();
    if (tabs?.enabled) {
      if (item.kind === "article") tabs.openPath(item.to);
      else tabs.openModule(item.to);
      return;
    }
    navigate(item.to);
  }, [close, navigate, tabs]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const timeout = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, articles]);

  useEffect(() => {
    if (!open) return undefined;
    const trimmed = query.trim();
    setArticles([]);
    if (!trimmed) {
      setLoadingArticles(false);
      setArticleError("");
      return undefined;
    }
    let active = true;
    setLoadingArticles(true);
    const timeout = window.setTimeout(async () => {
      try {
        const response = await api.get("/knowledge/search", { params: { q: trimmed } });
        if (active) {
          setArticles(response.data.articles || []);
          setArticleError("");
        }
      } catch {
        if (active) {
          setArticles([]);
          setArticleError("Não foi possível buscar os artigos agora.");
        }
      } finally {
        if (active) setLoadingArticles(false);
      }
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [open, query]);

  const onInputKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(flatResults.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      goTo(flatResults[activeIndex]);
    }
  };

  return (
    <>
      <button
        type="button"
        className="topnav__search-button"
        aria-label="Pesquisar no sistema"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={openSearch}
      >
        <Search size={18} aria-hidden="true" />
      </button>
      {open && (
        <AccessibleDialog
          labelId="system-search-title"
          backdropClassName="system-search-backdrop"
          className="system-search"
          onClose={close}
        >
          <div className="system-search__header">
            <h2 id="system-search-title">Pesquisar no sistema</h2>
            <label className="system-search__field">
              <Search size={18} aria-hidden="true" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onInputKeyDown}
                placeholder="Módulos, funções, artigos..."
                aria-controls="system-search-results"
                aria-autocomplete="list"
                autoComplete="off"
              />
            </label>
            <button type="button" className="system-search__close" onClick={close} aria-label="Fechar pesquisa">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <p className="system-search__status" aria-live="polite">
            {query.trim()
              ? loadingArticles
                ? "Buscando artigos..."
                : `${flatResults.length} resultado${flatResults.length === 1 ? "" : "s"}`
              : "Digite para buscar em módulos, funcionalidades e artigos."}
          </p>
          {articleError && <p className="system-search__error">{articleError}</p>}
          <div id="system-search-results" className="system-search__results" role="listbox" aria-label="Resultados da pesquisa">
            {flatResults.length ? groups.map((group) => (
              <section key={group.id} className="system-search__group">
                <h3>{group.label}</h3>
                {group.items.map((item) => {
                  const index = flatResults.findIndex((entry) => entry.id === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={index === activeIndex}
                      className={`system-search__item${index === activeIndex ? " is-active" : ""}`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => goTo(item)}
                    >
                      <strong>{item.label}</strong>
                      <span>{item.excerpt || item.hint}</span>
                    </button>
                  );
                })}
              </section>
            )) : !loadingArticles ? (
              <p className="system-search__empty">
                {query.trim() ? `Nada encontrado para “${query.trim()}”.` : "Nenhum módulo disponível para o seu perfil."}
              </p>
            ) : null}
          </div>
        </AccessibleDialog>
      )}
    </>
  );
}

export default SystemSearch;
