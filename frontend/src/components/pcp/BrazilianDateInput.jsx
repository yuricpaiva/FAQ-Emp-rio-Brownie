import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";

export function isoToBrazilian(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

export function maskBrazilianDate(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function brazilianToIso(value) {
  const match = String(value || "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return "";
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return "";
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return "";
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function BrazilianDateInput({ value, onChange, min, "aria-label": ariaLabel }) {
  const pickerRef = useRef(null);
  const [display, setDisplay] = useState(() => isoToBrazilian(value));

  useEffect(() => {
    setDisplay(isoToBrazilian(value));
  }, [value]);

  const openPicker = () => {
    const input = pickerRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") input.showPicker();
    else input.click();
  };

  return (
    <div className="pcp-bi__date">
      <input
        type="text"
        inputMode="numeric"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        aria-label={ariaLabel}
        value={display}
        onChange={(event) => {
          const masked = maskBrazilianDate(event.target.value);
          setDisplay(masked);
          if (masked.length < 10) {
            if (!masked) onChange("");
            return;
          }
          const iso = brazilianToIso(masked);
          if (iso) onChange(iso);
        }}
        onBlur={() => {
          if (!display) {
            onChange("");
            return;
          }
          const iso = brazilianToIso(display);
          if (iso) {
            onChange(iso);
            setDisplay(isoToBrazilian(iso));
            return;
          }
          setDisplay(isoToBrazilian(value));
        }}
      />
      <button type="button" className="pcp-bi__date-trigger" onClick={openPicker} aria-label="Abrir calendário">
        <CalendarDays size={13} aria-hidden="true" />
      </button>
      <input
        ref={pickerRef}
        className="pcp-bi__date-picker"
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value || ""}
        min={min || undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export default BrazilianDateInput;
