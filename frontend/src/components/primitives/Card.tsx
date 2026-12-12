import type { HTMLAttributes, MouseEvent } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  raised?: boolean;
  tint?: boolean;
}

export function Card({ raised, tint, className = '', children, ...rest }: CardProps) {
  function handleMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`);
  }

  return (
    <div
      className={`surface ${raised ? 'surface--raised' : ''} ${tint ? 'surface--accent' : ''} ${className}`}
      onMouseMove={handleMove}
      {...rest}
    >
      {children}
    </div>
  );
}
