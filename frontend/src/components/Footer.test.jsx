import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Footer from './Footer';

const renderFooter = (initialPath = '/items') =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/" element={<div>Home Route<Footer /></div>} />
        <Route path="*" element={<Footer />} />
      </Routes>
    </MemoryRouter>
  );

describe('Footer account links', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows Sign in and Join Exchange when signed out', () => {
    renderFooter('/items');

    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Join Exchange' })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  it('shows Dashboard, Settings, and Sign out when signed in, and signs out cleanly', async () => {
    localStorage.setItem('token', 'tok-1');
    localStorage.setItem('userData', JSON.stringify({ _id: 'u1', username: 'clara_mends' }));
    const authEvents = [];
    window.addEventListener('auth-change', () => authEvents.push(true));

    const user = userEvent.setup();
    renderFooter('/items');

    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Join Exchange' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(localStorage.getItem('token')).toBeNull();
    expect(authEvents.length).toBeGreaterThan(0);
    expect(screen.getByText('Home Route')).toBeInTheDocument();
  });
});
