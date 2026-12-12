import { forwardRef } from 'react';
import type { InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, id, className = '', ...rest },
  ref,
) {
  const inputId = id ?? rest.name ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="field">
      {label ? <label htmlFor={inputId}>{label}</label> : null}
      <input
        ref={ref}
        id={inputId}
        className={`input ${className}`}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      {error ? <span className="input-error">{error}</span> : null}
    </div>
  );
});
