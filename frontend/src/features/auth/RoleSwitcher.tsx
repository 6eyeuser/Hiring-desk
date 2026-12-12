import { useRef, type KeyboardEvent } from 'react';

import { ROLES, type Role } from './demoAccounts';

type Props = { value: Role | null; onSelect: (role: Role) => void };

export function RoleSwitcher({ value, onSelect }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent, i: number) => {
    let next = i;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % ROLES.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i + ROLES.length - 1) % ROLES.length;
    else return;
    event.preventDefault();
    onSelect(ROLES[next].key);
    refs.current[next]?.focus();
  };

  return (
    <div className="roles" role="radiogroup" aria-label="Demo account">
      {ROLES.map((role, i) => {
        const checked = value === role.key;
        return (
          <button
            key={role.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked || (value === null && i === 0) ? 0 : -1}
            className="role"
            onClick={() => onSelect(role.key)}
            onKeyDown={(event) => onKeyDown(event, i)}
          >
            <span className="role__index">{role.index}</span>
            <span className="role__label">{role.label}</span>
          </button>
        );
      })}
    </div>
  );
}
