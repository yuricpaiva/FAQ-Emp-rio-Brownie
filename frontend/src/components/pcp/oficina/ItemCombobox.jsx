import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { formatUnitCost } from "../../../utils/workshopCost";
import { workshopError } from "../../../services/workshopService";

function ItemCombobox({
  label = "Adicionar item",
  placeholder = "Busque por código ou nome",
  search,
  onSelect,
  inputRef,
  autoFocus = false,
  disabled = false,
  emptyLabel = "item",
}) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [retry, setRetry] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setHasMore(false);
      setLoading(false);
      setError("");
      return undefined;
    }
    const current = requestId.current + 1;
    requestId.current = current;
    setLoading(true);
    setError("");
    const handle = setTimeout(async () => {
      try {
        const data = await search(term);
        if (requestId.current !== current) return;
        const items = data.items || [];
        setResults(items);
        setHasMore(Boolean(data.hasMore));
        setActiveIndex(items.length ? 0 : -1);
      } catch (requestError) {
        if (requestId.current !== current) return;
        setResults([]);
        setError(workshopError(requestError, "Não foi possível consultar os itens e custos do Everest agora."));
      } finally {
        if (requestId.current === current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [query, retry, search]);

  const choose = (item) => {
    onSelect(item);
    setQuery("");
    setResults([]);
    setOpen(false);
    setActiveIndex(-1);
  };

  const onKeyDown = (event) => {
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(results.length - 1, current + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(0, current - 1));
    } else if (event.key === "Enter" && results[activeIndex]) {
      event.preventDefault();
      choose(results[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  };

  const showList = open && query.trim().length >= 2;

  return (
    <div className="pcp-oficina__combo">
      <label htmlFor={inputId}>{label}</label>
      <div className="pcp-oficina__combo-input">
        <Search size={16} aria-hidden="true" />
        <input
          id={inputId}
          ref={inputRef}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${inputId}-list`}
          aria-activedescendant={showList && activeIndex >= 0 ? `${inputId}-opt-${activeIndex}` : undefined}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
          value={query}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            setOpen(true);
            if (value.trim().length >= 2) {
              setLoading(true);
              setError("");
            }
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      {showList ? (
        <div className="pcp-oficina__combo-list" id={`${inputId}-list`} role="listbox" aria-label={label}>
          {loading ? <p className="pcp-oficina__combo-status">Buscando...</p> : null}
          {error ? (
            <div className="pcp-oficina__combo-status">
              <p>{error}</p>
              <button type="button" onClick={() => setRetry((current) => current + 1)}>Tentar novamente</button>
            </div>
          ) : null}
          {!loading && !error && results.length === 0 ? (
            <p className="pcp-oficina__combo-status">Nenhum {emptyLabel} encontrado para "{query.trim()}".</p>
          ) : null}
          {results.map((item, index) => (
            <button
              id={`${inputId}-opt-${index}`}
              key={`${item.everestItemId}-${index}`}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              className={index === activeIndex ? "is-active" : ""}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(item)}
            >
              <span>
                <strong>{item.code}</strong>
                {item.description}
              </span>
              <small>{item.unit}{item.yieldQuantity ? ` · rende ${String(item.yieldQuantity).replace(".", ",")} ${item.yieldUnit || item.unit}` : ""}</small>
              <em>{formatUnitCost(item.unitCost)}</em>
              {item.packaging ? <b>Embalagem</b> : null}
              {item.hasRecipe ? <b>Ficha própria</b> : null}
            </button>
          ))}
          {hasMore ? <p className="pcp-oficina__combo-status">Continue digitando para refinar.</p> : null}
        </div>
      ) : null}
    </div>
  );
}

export default ItemCombobox;
