import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { clearAuthSession, updateStoredUser } from '../utils/authStorage';
import '../styles/SettingsPage.css';

const EMPTY_PROFILE = { firstName: '', lastName: '', username: '', location: '', bio: '' };
const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };
const PASSWORD_RULE = 'At least 6 characters, with one upper-case letter, one lower-case letter and one number.';

/**
 * Reads the most useful message out of a failed API call.
 * @param {object} error axios error
 * @param {string} fallback text when the server said nothing usable
 * @returns {string} message for the member
 */
const messageFrom = (error, fallback) =>
  error.response?.data?.errors?.[0]?.message || error.response?.data?.message || fallback;

/**
 * Two initials for the avatar circle, e.g. "CM" for Clara Mendes.
 * @param {object} form the profile form values
 * @returns {string} up to two upper-case letters
 */
const initialsOf = (form) =>
  `${form.firstName.charAt(0)}${form.lastName.charAt(0)}`.toUpperCase() || form.username.slice(0, 2).toUpperCase();

/**
 * /settings - the signed-in member's public profile, password and account.
 */
const SettingsPage = () => {
  const navigate = useNavigate();
  const [profileForm, setProfileForm] = useState(EMPTY_PROFILE);
  const [isProfileLoaded, setIsProfileLoaded] = useState(false);
  // Shared demo accounts have a public password; the server locks these changes.
  const [isDemoAccount, setIsDemoAccount] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ text: '', isError: false });
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordMessage, setPasswordMessage] = useState({ text: '', isError: false });
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let isActive = true;
    api.get('/auth/profile')
      .then((res) => {
        if (!isActive) return;
        const user = res.data?.data || {};
        setProfileForm({
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          username: user.username || '',
          location: user.profile?.location || '',
          bio: user.profile?.bio || ''
        });
        setIsDemoAccount(Boolean(user.isDemo));
        setIsProfileLoaded(true);
      })
      .catch((error) => {
        if (isActive) setProfileMessage({ text: messageFrom(error, 'We could not load your profile.'), isError: true });
      });
    return () => { isActive = false; };
  }, []);

  /** Updates one profile field as the member types. */
  const handleProfileChange = (event) => {
    setProfileForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  };

  /** Updates one password field as the member types. */
  const handlePasswordChange = (event) => {
    setPasswords((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  };

  /** Saves the public profile. The server ignores any field outside this list. */
  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setIsSavingProfile(true);
    setProfileMessage({ text: '', isError: false });
    try {
      const res = await api.put('/auth/profile', {
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        username: profileForm.username.trim(),
        profile: { bio: profileForm.bio.trim(), location: profileForm.location.trim() }
      });
      // The header shows the stored name and username, so keep it in step.
      updateStoredUser(res.data?.data);
      setProfileMessage({ text: 'Profile saved', isError: false });
    } catch (error) {
      setProfileMessage({ text: messageFrom(error, 'We could not save your profile. Please try again.'), isError: true });
    } finally {
      setIsSavingProfile(false);
    }
  };

  /** Changes the password after checking the two new entries match. */
  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordMessage({ text: 'The new passwords do not match.', isError: true });
      return;
    }
    setIsSavingPassword(true);
    setPasswordMessage({ text: '', isError: false });
    try {
      await api.put('/auth/change-password', passwords);
      setPasswords(EMPTY_PASSWORDS);
      setPasswordMessage({ text: 'Password updated', isError: false });
    } catch (error) {
      setPasswordMessage({ text: messageFrom(error, 'We could not change your password. Please try again.'), isError: true });
    } finally {
      setIsSavingPassword(false);
    }
  };

  /** Deletes the account (second step, with the password), then signs out. */
  const handleDeleteSubmit = async (event) => {
    event.preventDefault();
    setIsDeleting(true);
    setDeleteError('');
    try {
      await api.delete('/auth/account', { data: { password: deletePassword } });
      clearAuthSession();
      navigate('/', { replace: true });
    } catch (error) {
      setDeleteError(messageFrom(error, 'We could not delete your account. Please try again.'));
      setIsDeleting(false);
    }
  };

  /** Closes the confirmation without deleting anything. */
  const handleKeepAccount = () => {
    setIsConfirmingDelete(false);
    setDeletePassword('');
    setDeleteError('');
  };

  return (
    <div className="settings-page">
      <div className="shell-inner">
        <nav className="settings-breadcrumb" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link to="/dashboard">Dashboard</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Settings</span>
        </nav>
        <h1 className="settings-title">Settings</h1>
        <p className="settings-subtitle">Your public profile, password and account.</p>
        {isDemoAccount && (
          <p className="settings-demo-note">
            This is a shared demo account. Anyone can sign in with it, so its username, password and
            account cannot be changed. <Link to="/register">Create your own account</Link> to try those.
          </p>
        )}

        <div className="settings-layout">
          <nav className="settings-sections" aria-label="Settings sections">
            <a href="#settings-profile">Profile</a>
            <a href="#settings-password">Password</a>
            <a href="#settings-delete" className="settings-sections-danger">Delete account</a>
          </nav>

          <div className="settings-panels">
            {!isProfileLoaded ? (
              <div className="settings-card">
                {profileMessage.isError ? (
                  <p role="alert" className="settings-error">{profileMessage.text}</p>
                ) : (
                  <p role="status" aria-busy="true" className="settings-subtitle">
                    Loading your account settings...
                  </p>
                )}
              </div>
            ) : (
              <>
            <section id="settings-profile" className="settings-card" aria-labelledby="settings-profile-title">
              <h2 id="settings-profile-title" className="settings-eyebrow">Public profile</h2>
              <div className="settings-avatar" aria-hidden="true">{initialsOf(profileForm)}</div>

              <form onSubmit={handleProfileSubmit} noValidate>
                <div className="settings-grid">
                  <label htmlFor="settings-first-name" className="settings-field">
                    <span className="settings-label">First name</span>
                    <input id="settings-first-name" name="firstName" autoComplete="given-name" value={profileForm.firstName} onChange={handleProfileChange} maxLength={50} disabled={!isProfileLoaded} />
                  </label>
                  <label htmlFor="settings-last-name" className="settings-field">
                    <span className="settings-label">Last name</span>
                    <input id="settings-last-name" name="lastName" autoComplete="family-name" value={profileForm.lastName} onChange={handleProfileChange} maxLength={50} disabled={!isProfileLoaded} />
                  </label>
                  <div className="settings-field">
                    {/* Help text stays outside the label so the field's name is just "Username". */}
                    <label htmlFor="settings-username" className="settings-field">
                      <span className="settings-label">Username</span>
                      <input id="settings-username" name="username" autoComplete="username" value={profileForm.username} onChange={handleProfileChange} maxLength={30} disabled={!isProfileLoaded || isDemoAccount} aria-describedby="settings-username-help" />
                    </label>
                    <span id="settings-username-help" className="settings-help">Shown on your listings and ratings.</span>
                  </div>
                  <label htmlFor="settings-location" className="settings-field">
                    <span className="settings-label">Area</span>
                    <input id="settings-location" name="location" autoComplete="address-level2" value={profileForm.location} onChange={handleProfileChange} maxLength={100} disabled={!isProfileLoaded} />
                  </label>
                </div>
                <label htmlFor="settings-bio" className="settings-field">
                  <span className="settings-label">Bio (optional)</span>
                  <textarea id="settings-bio" name="bio" autoComplete="off" rows={3} value={profileForm.bio} onChange={handleProfileChange} maxLength={500} disabled={!isProfileLoaded} />
                </label>

                <div className="settings-actions">
                  {profileMessage.text && (
                    <p role={profileMessage.isError ? 'alert' : 'status'} className={profileMessage.isError ? 'settings-error' : 'settings-success'}>
                      {profileMessage.text}
                    </p>
                  )}
                  <button type="submit" className="settings-button settings-button-ink" disabled={!isProfileLoaded || isSavingProfile}>
                    {isSavingProfile ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </section>

            <section id="settings-password" className="settings-card" aria-labelledby="settings-password-title">
              <h2 id="settings-password-title" className="settings-eyebrow">Change password</h2>
              <form onSubmit={handlePasswordSubmit} noValidate>
                <input id="settings-password-username" type="text" name="username" autoComplete="username" value={profileForm.username} readOnly hidden aria-hidden="true" tabIndex={-1} />
                <div className="settings-grid">
                  <label htmlFor="settings-current-password" className="settings-field">
                    <span className="settings-label">Current password</span>
                    <input id="settings-current-password" type="password" name="currentPassword" autoComplete="current-password" value={passwords.currentPassword} onChange={handlePasswordChange} required />
                  </label>
                  <span aria-hidden="true" />
                  <label htmlFor="settings-new-password" className="settings-field">
                    <span className="settings-label">New password</span>
                    <input id="settings-new-password" type="password" name="newPassword" autoComplete="new-password" value={passwords.newPassword} onChange={handlePasswordChange} aria-describedby="settings-password-help" required />
                  </label>
                  <label htmlFor="settings-confirm-password" className="settings-field">
                    <span className="settings-label">Confirm new password</span>
                    <input id="settings-confirm-password" type="password" name="confirmPassword" autoComplete="new-password" value={passwords.confirmPassword} onChange={handlePasswordChange} required />
                  </label>
                </div>
                <p id="settings-password-help" className="settings-help">{PASSWORD_RULE}</p>

                <div className="settings-actions">
                  {passwordMessage.text && (
                    <p role={passwordMessage.isError ? 'alert' : 'status'} className={passwordMessage.isError ? 'settings-error' : 'settings-success'}>
                      {passwordMessage.text}
                    </p>
                  )}
                  <button type="submit" className="settings-button settings-button-ink" disabled={isSavingPassword || isDemoAccount}>
                    {isSavingPassword ? 'Updating...' : 'Update password'}
                  </button>
                </div>
              </form>
            </section>

            <section id="settings-delete" className="settings-card settings-card-danger" aria-labelledby="settings-delete-title">
              <h2 id="settings-delete-title" className="settings-eyebrow">Delete account</h2>
              <p className="settings-danger-text">
                Removes your listings and profile. Swaps in progress must be finished or cancelled first. This cannot be undone.
              </p>

              {isDemoAccount ? null : !isConfirmingDelete ? (
                <button type="button" className="settings-button settings-button-danger" onClick={() => setIsConfirmingDelete(true)}>
                  Delete my account
                </button>
              ) : (
                <form className="settings-delete-confirm" onSubmit={handleDeleteSubmit}>
                  <input id="settings-delete-username" type="text" name="username" autoComplete="username" value={profileForm.username} readOnly hidden aria-hidden="true" tabIndex={-1} />
                  <label htmlFor="settings-delete-password" className="settings-field">
                    <span className="settings-label">Your password</span>
                    <input id="settings-delete-password" name="deletePassword" type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} required />
                  </label>
                  {deleteError && <p role="alert" className="settings-error">{deleteError}</p>}
                  <div className="settings-actions">
                    <button type="button" className="settings-button settings-button-outline" onClick={handleKeepAccount} disabled={isDeleting}>
                      Keep my account
                    </button>
                    <button type="submit" className="settings-button settings-button-danger-solid" disabled={!deletePassword || isDeleting}>
                      {isDeleting ? 'Deleting...' : 'Yes, delete my account'}
                    </button>
                  </div>
                </form>
              )}
            </section>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
