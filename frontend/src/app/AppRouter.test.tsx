import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import AppRouter from './AppRouter';

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 3,
      email: 'viewer@hiringdesk.dev',
      full_name: 'Dev Patel',
      role: 'viewer',
      permissions: {},
    },
    loading: false,
    login: vi.fn(),
    logout: vi.fn(),
    can: () => false,
  }),
}));

describe('route guards', () => {
  it('shows the 403 page to a viewer opening the audit log', () => {
    render(
      <MemoryRouter initialEntries={['/app/audit']}>
        <AppRouter />
      </MemoryRouter>,
    );
    expect(screen.getByText('Your role cannot open this page')).toBeInTheDocument();
  });

  it('shows the 404 page for an unknown route', () => {
    render(
      <MemoryRouter initialEntries={['/nope']}>
        <AppRouter />
      </MemoryRouter>,
    );
    expect(screen.getByText('This page is not on the desk')).toBeInTheDocument();
  });
});
