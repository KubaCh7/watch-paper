import { useId, type ReactNode } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  mono?: boolean;
  disabled?: boolean;
}

export function Slider({ label, value, min, max, step, onChange, format, mono, disabled }: SliderProps) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="field" data-disabled={disabled || undefined}>
      <div className="field-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className={mono ? 'num mono' : 'num'}>
          {format ? format(value) : value}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean; title?: string }[];
  onChange: (v: T) => void;
  hideLabel?: boolean;
}

export function Segmented<T extends string | number>({ label, value, options, onChange, hideLabel }: SegmentedProps<T>) {
  const id = useId();
  const idx = options.findIndex((o) => o.value === value);
  const move = (dir: number) => {
    for (let i = 1; i <= options.length; i++) {
      const o = options[(idx + dir * i + options.length) % options.length];
      if (!o.disabled) return onChange(o.value);
    }
  };
  return (
    <div className="field">
      {!hideLabel && (
        <div className="field-head">
          <span id={id}>{label}</span>
        </div>
      )}
      <div
        className="segmented"
        role="radiogroup"
        aria-labelledby={hideLabel ? undefined : id}
        aria-label={hideLabel ? label : undefined}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
        }}
      >
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            tabIndex={o.value === value ? 0 : -1}
            disabled={o.disabled}
            title={o.title}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Switch({ label, checked, onChange, ariaLabel }: { label: string; checked: boolean; onChange: (v: boolean) => void; ariaLabel?: string }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} aria-label={ariaLabel} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}

export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function IconButton({ label, onClick, disabled, children, pressed }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; pressed?: boolean }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled} aria-pressed={pressed}>
      {children}
    </button>
  );
}

const HEX_RE = /^#?[0-9a-f]{6}$/i;

/** Colour well plus an editable hex field. */
export function ColorField({ label, value, onChange, children }: { label: string; value: string; onChange: (hex: string) => void; children?: ReactNode }) {
  const id = useId();
  return (
    <div className="color-field">
      <label className="color-label" htmlFor={id}>{label}</label>
      <div className="color-input">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`${label} colour`} />
        <input
          id={id}
          key={value}
          className="hex mono"
          defaultValue={value.toUpperCase()}
          spellCheck={false}
          maxLength={7}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (HEX_RE.test(v)) onChange((v.startsWith('#') ? v : `#${v}`).toLowerCase());
            else e.target.value = value.toUpperCase();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
      </div>
      {children}
    </div>
  );
}
