// components/dashboard/PasswordChangeGuard.jsx
'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import * as Icons from 'lucide-react';

export default function PasswordChangeGuard({ children }) {
  const { data: session, update } = useSession();
  const [showPasswordChangeModal, setShowPasswordChangeModal] = useState(false);
  const [passwordFormData, setPasswordFormData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const needsPasswordChange = session?.user?.needsPasswordChange;

  // Show password change modal only when dashboard first loads
  useEffect(() => {
    if (needsPasswordChange && session) {
      setShowPasswordChangeModal(true);
      setPasswordFormData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    }
  }, [needsPasswordChange, session]);

  const showMessage = (type, title, text, duration = 5000) => {
    setMessage({ type, title, text });
    if (duration) {
      setTimeout(() => setMessage(null), duration);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordError('');

    if (!passwordFormData.newPassword || !passwordFormData.confirmPassword) {
      setPasswordError('Please fill in all fields');
      return;
    }

    if (passwordFormData.newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters long');
      return;
    }

    if (passwordFormData.newPassword !== passwordFormData.confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    setPasswordLoading(true);
    try {
      const response = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          newPassword: passwordFormData.newPassword,
          isFirstLogin: true,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to change password');
      }

      showMessage(
        'success',
        'Password Changed',
        'Your password has been updated successfully.'
      );

      // Update session to remove needsPasswordChange
      await update({ needsPasswordChange: false });

      // Close modal after short delay
      setTimeout(() => {
        setShowPasswordChangeModal(false);
      }, 1500);
    } catch (error) {
      setPasswordError(error.message || 'Failed to change password');
    } finally {
      setPasswordLoading(false);
    }
  };

  // Message Alert Component
  const MessageAlert = ({ message: msg, onClose }) => {
    if (!msg) return null;

    const config = {
      success: {
        bg: 'bg-green-50',
        border: 'border-green-200',
        text: 'text-green-800',
        icon: Icons.CheckCircle,
        iconColor: 'text-green-500',
        headerBg: 'bg-green-100',
      },
      error: {
        bg: 'bg-red-50',
        border: 'border-red-200',
        text: 'text-red-800',
        icon: Icons.AlertCircle,
        iconColor: 'text-red-500',
        headerBg: 'bg-red-100',
      },
    };

    const {
      bg,
      border,
      text,
      icon: IconComponent,
      iconColor,
      headerBg,
    } = config[msg.type] || config.error;

    return (
      <div className="fixed top-4 right-4 z-[70] max-w-md w-full animate-slide-in">
        <div
          className={`${bg} ${border} border rounded-xl shadow-2xl overflow-hidden`}
        >
          <div
            className={`${headerBg} px-4 py-3 flex items-center justify-between`}
          >
            <div className="flex items-center gap-2">
              <IconComponent size={20} className={iconColor} />
              <span className={`font-semibold text-sm ${text}`}>
                {msg.title}
              </span>
            </div>
            <button onClick={onClose} className={`${text} hover:opacity-70`}>
              <Icons.X size={18} />
            </button>
          </div>
          <div className="px-4 py-3">
            <p className={`text-sm ${text}`}>{msg.text}</p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <MessageAlert message={message} onClose={() => setMessage(null)} />

      {/* Password Change Modal - Only on first dashboard load */}
      {showPasswordChangeModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                  <Icons.Key size={24} className="text-orange-600" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-800">
                    Change Password
                  </h3>
                  <p className="text-sm text-gray-500">
                    First-time login requires a password change
                  </p>
                </div>
              </div>

              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-sm text-blue-700">
                    <Icons.Info size={16} className="inline mr-1" />
                    Since this is your first login, please set a new password.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    New Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordFormData.newPassword}
                    onChange={(e) =>
                      setPasswordFormData({
                        ...passwordFormData,
                        newPassword: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="Enter new password (min 8 characters)"
                    minLength={8}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Confirm New Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordFormData.confirmPassword}
                    onChange={(e) =>
                      setPasswordFormData({
                        ...passwordFormData,
                        confirmPassword: e.target.value,
                      })
                    }
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                    placeholder="Confirm new password"
                  />
                </div>

                {/* Password Strength Indicator */}
                {passwordFormData.newPassword && (
                  <div className="space-y-2">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((level) => {
                        let strength = 0;
                        if (passwordFormData.newPassword.length >= 8)
                          strength++;
                        if (/[A-Z]/.test(passwordFormData.newPassword))
                          strength++;
                        if (/[0-9]/.test(passwordFormData.newPassword))
                          strength++;
                        if (/[^A-Za-z0-9]/.test(passwordFormData.newPassword))
                          strength++;

                        return (
                          <div
                            key={level}
                            className={`h-1 flex-1 rounded-full ${
                              level <= strength
                                ? strength <= 2
                                  ? 'bg-red-500'
                                  : strength === 3
                                  ? 'bg-yellow-500'
                                  : 'bg-green-500'
                                : 'bg-gray-200'
                            }`}
                          />
                        );
                      })}
                    </div>
                    <p className="text-xs text-gray-500">
                      Password must be at least 8 characters with a mix of
                      letters, numbers, and symbols
                    </p>
                  </div>
                )}

                {passwordError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
                    <Icons.AlertCircle
                      size={16}
                      className="text-red-500 flex-shrink-0"
                    />
                    <p className="text-sm text-red-700">{passwordError}</p>
                  </div>
                )}

                <div className="flex justify-end pt-4 border-t border-gray-100">
                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="px-6 py-2 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-lg hover:from-orange-600 hover:to-red-600 transition-all duration-200 text-sm shadow-lg shadow-orange-500/20 disabled:opacity-50 flex items-center gap-2"
                  >
                    {passwordLoading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Changing...
                      </>
                    ) : (
                      <>
                        <Icons.Save size={18} />
                        Change Password
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Render children (dashboard content) */}
      {children}
    </>
  );
}
