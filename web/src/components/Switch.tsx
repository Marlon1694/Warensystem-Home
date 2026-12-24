/** Schalter mit Beschriftung; die ganze Zeile ist antippbar. */
export function Switch({ checked, onChange, label, hint, disabled = false }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="switch">
      <span className="list__body">
        <span className="switch__label">{label}</span>
        {hint ? <span className="small secondary">{hint}</span> : null}
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch__track" aria-hidden="true" />
    </label>
  );
}
