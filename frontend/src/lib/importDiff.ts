export function display(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

export function changed(raw: unknown, cleaned: unknown) {
  return display(raw) !== display(cleaned);
}
