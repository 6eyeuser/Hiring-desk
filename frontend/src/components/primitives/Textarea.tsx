import { forwardRef } from 'react';
import type { TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ label, error, id, className = '', ...rest }, ref) {
    const textareaId = id ?? rest.name ?? label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="field">
        {label ? <label htmlFor={textareaId}>{label}</label> : null}
        <textarea
          ref={ref}
          id={textareaId}
          className={`textarea ${className}`}
          aria-invalid={Boolean(error)}
          {...rest}
        />
        {error ? <span className="input-error">{error}</span> : null}
      </div>
    );
  },
);
