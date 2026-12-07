import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import api from '../api';
import SettingsPage from './SettingsPage';

vi.mock('../api', () => ({ default: { get: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const PROFILE = {
  _id: 'u1',
  username: 'clara_mends',
  firstName: 'Clara',
  lastName: 'Mendes',
  email: 'clara@example.com',
  points: 55,
  profile: { bio: 'Mostly denim and knits.', location: 'Koramangala, Bengaluru' }
};

/** Renders the page signed in, with a home route to land on after deleting. */
const renderPage = () => {
  localStorage.setItem('token', 'test-token');
  localStorage.setItem('userData', JSON.stringify(PROFILE));
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <Routes>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>
  );
};

describe('SettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    api.get.mockResolvedValue({ data: { success: true, data: PROFILE } });
  });

  it('fills the profile form and saves only the public profile fields', async () => {
    api.put.mockResolvedValue({ data: { success: true, data: { ...PROFILE, firstName: 'Clara Maria' } } });
    const user = userEvent.setup();
    renderPage();

    const firstName = await screen.findByLabelText('First name');
    expect(firstName).toHaveValue('Clara');
    expect(screen.getByLabelText('Area')).toHaveValue('Koramangala, Bengaluru');
    await user.clear(firstName);
    await user.type(firstName, 'Clara Maria');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/auth/profile', {
      firstName: 'Clara Maria',
      lastName: 'Mendes',
      username: 'clara_mends',
      profile: { bio: 'Mostly denim and knits.', location: 'Koramangala, Bengaluru' }
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('Profile saved');
    expect(JSON.parse(localStorage.getItem('userData')).firstName).toBe('Clara Maria');
  });

  it('shows the server field error when the username is taken', async () => {
    api.put.mockRejectedValue({ response: { data: { message: 'Username already taken' } } });
    const user = userEvent.setup();
    renderPage();

    await screen.findByLabelText('First name');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Username already taken');
  });

  it('refuses a new password that does not match its confirmation, without calling the server', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText('Current password'), 'Password1');
    await user.type(screen.getByLabelText('New password'), 'NewPass1');
    await user.type(screen.getByLabelText('Confirm new password'), 'NewPass2');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('The new passwords do not match');
    expect(api.put).not.toHaveBeenCalled();
  });

  it('changes the password and clears the fields', async () => {
    api.put.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();
    renderPage();

    await user.type(await screen.findByLabelText('Current password'), 'Password1');
    await user.type(screen.getByLabelText('New password'), 'NewPass1');
    await user.type(screen.getByLabelText('Confirm new password'), 'NewPass1');
    await user.click(screen.getByRole('button', { name: 'Update password' }));

    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/auth/change-password', {
      currentPassword: 'Password1', newPassword: 'NewPass1', confirmPassword: 'NewPass1'
    }));
    expect(await screen.findByText('Password updated')).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toHaveValue('');
  });

  it('deletes the account only after a second confirmation, then signs out', async () => {
    api.delete.mockResolvedValue({ data: { success: true } });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
    expect(api.delete).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Your password'), 'Password1');
    await user.click(screen.getByRole('button', { name: 'Yes, delete my account' }));

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/auth/account', { data: { password: 'Password1' } }));
    expect(await screen.findByText('Home page')).toBeInTheDocument();
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('tells a shared demo account why password and deletion are locked', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: { ...PROFILE, isDemo: true } } });
    renderPage();

    expect(await screen.findByText(/shared demo account/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Update password' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Delete my account' })).not.toBeInTheDocument();
  });

  it('keeps the member signed in and explains when open swaps block deletion', async () => {
    api.delete.mockRejectedValue({
      response: { status: 409, data: { message: 'Finish or cancel your open swaps before deleting your account.' } }
    });
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Delete my account' }));
    await user.type(screen.getByLabelText('Your password'), 'Password1');
    await user.click(screen.getByRole('button', { name: 'Yes, delete my account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Finish or cancel your open swaps');
    expect(localStorage.getItem('token')).toBe('test-token');
  });

  it('hides password and account deletion controls until the profile is loaded and assigns id/name/autocomplete', async () => {
    let resolveProfile;
    api.get.mockImplementation(
      () => new Promise((resolve) => { resolveProfile = resolve; })
    );

    const { container } = renderPage();

    expect(screen.getByRole('status')).toHaveTextContent(/Loading/i);
    expect(screen.queryByRole('button', { name: 'Update password' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete my account' })).not.toBeInTheDocument();

    resolveProfile({ data: { success: true, data: { ...PROFILE, isDemo: true } } });

    expect(await screen.findByText(/shared demo account/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update password' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Delete my account' })).not.toBeInTheDocument();

    const controls = [...container.querySelectorAll('input:not([type="hidden"]), textarea')];
    for (const control of controls) {
      expect(control.id).toBeTruthy();
      expect(control.getAttribute('name')).toBeTruthy();
    }
    expect(screen.getByLabelText('Current password')).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByLabelText('New password')).toHaveAttribute('autocomplete', 'new-password');
    expect(screen.getByLabelText('Confirm new password')).toHaveAttribute('autocomplete', 'new-password');
  });
});
