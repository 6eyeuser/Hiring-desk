import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import LoginPage from './LoginPage';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from './demoAccounts';

const login = vi.fn<(email: string, password: string) => Promise<void>>();

vi.mock('./AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false, login, logout: vi.fn(), can: () => false }),
}));

function renderPage(path = '/login') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/app" element={<div>APP HOME</div>} />
        <Route path="/app/*" element={<div>APP DEEP PAGE</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  login.mockReset();
  login.mockResolvedValue(undefined);
  // Reduced motion makes the fill animation instant, which keeps the test
  // deterministic while exercising the same code path.
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
});

describe('login page', () => {
  it('fills the credentials for each role and marks it checked', async () => {
    const user = userEvent.setup();
    renderPage();

    for (const [label, role] of [
      ['Admin', 'admin'],
      ['Recruiter', 'recruiter'],
      ['Viewer', 'viewer'],
    ] as const) {
      await user.click(screen.getByRole('radio', { name: new RegExp(label) }));
      expect(screen.getByLabelText('Email')).toHaveValue(DEMO_ACCOUNTS[role].email);
      expect(screen.getByLabelText('Password')).toHaveValue(DEMO_PASSWORD);
      expect(screen.getByRole('radio', { name: new RegExp(label) })).toHaveAttribute('aria-checked', 'true');
    }
  });

  it('replaces the values when another role is chosen', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.click(screen.getByRole('radio', { name: /Viewer/ }));

    expect(screen.getByLabelText('Email')).toHaveValue(DEMO_ACCOUNTS.viewer.email);
    expect(screen.getByRole('radio', { name: /Admin/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('shows the caption for the selected role', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('radio', { name: /Recruiter/ }));
    expect(screen.getByText(/Manage jobs, candidates, imports/)).toBeInTheDocument();
  });

  it('clears the selection when a field is edited', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.type(screen.getByLabelText('Email'), '!');

    expect(screen.getByRole('radio', { name: /Admin/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('moves the selection with the arrow keys', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.keyboard('{ArrowRight}');

    expect(screen.getByRole('radio', { name: /Recruiter/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText('Email')).toHaveValue(DEMO_ACCOUNTS.recruiter.email);
  });

  it('logs in and lands on /app', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.click(screen.getByRole('button', { name: /Log in/ }));

    await waitFor(() => expect(screen.getByText('APP HOME')).toBeInTheDocument());
    expect(login).toHaveBeenCalledWith(DEMO_ACCOUNTS.admin.email, DEMO_PASSWORD);
  });

  it('honours an in-app next path', async () => {
    const user = userEvent.setup();
    renderPage('/login?next=%2Fapp%2Fcandidates');

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.click(screen.getByRole('button', { name: /Log in/ }));

    await waitFor(() => expect(screen.getByText('APP DEEP PAGE')).toBeInTheDocument());
  });

  it('ignores a next path that leaves the app', async () => {
    const user = userEvent.setup();
    renderPage('/login?next=https%3A%2F%2Fevil.example');

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.click(screen.getByRole('button', { name: /Log in/ }));

    await waitFor(() => expect(screen.getByText('APP HOME')).toBeInTheDocument());
  });

  it('shows the friendly error and re-enables the form when login fails', async () => {
    login.mockRejectedValueOnce(new Error('That email and password do not match.'));
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('radio', { name: /Admin/ }));
    await user.click(screen.getByRole('button', { name: /Log in/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password do not match.');
    expect(screen.getByRole('button', { name: /Log in/ })).toBeEnabled();
  });

  it('renders no glass effects and no audit link', () => {
    const { container } = renderPage();
    expect(container.innerHTML).not.toMatch(/glass|backdrop-filter/i);
    expect(container.innerHTML).not.toMatch(/audit/i);
  });

  it('hides the role buttons when demo logins are off', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_SHOW_DEMO_LOGINS', 'false');
    const { default: FreshLoginPage } = await import('./LoginPage');

    render(
      <MemoryRouter initialEntries={['/login']}>
        <FreshLoginPage />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.queryByText(/Choose a role above/)).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
});
