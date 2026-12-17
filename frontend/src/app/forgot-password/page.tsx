"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const data: { detail?: string; message?: string } = await response.json();
      if (!response.ok) {
        setErrorMsg(data.detail || 'Unable to send a password reset code. Please try again.');
        return;
      }
      setEmail(cleanEmail);
      setStep('reset');
      setSuccessMsg(data.message || 'If an account exists for that email, a reset code has been sent.');
    } catch {
      setErrorMsg('Unable to reach the account service. Try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!/^\d{6}$/.test(otp)) {
      setErrorMsg('Enter the 6-digit code sent to your email.');
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      setErrorMsg('Password must be between 8 and 128 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp,
          new_password: newPassword,
        }),
      });
      const data: { detail?: string; message?: string } = await response.json();
      if (!response.ok) {
        setErrorMsg(data.detail || 'Unable to reset your password. Request a new code and try again.');
        return;
      }

      setStep('done');
      setSuccessMsg(data.message || 'Password updated successfully. You can now sign in.');
      setOtp('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setErrorMsg('Unable to reach the account service. Try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = step === 'request' ? handleResetPassword : handleUpdatePassword;

  return (
    <div className="company-background-page login-page-theme min-h-screen bg-transparent text-black flex items-center justify-center p-4 py-8 font-sans relative overflow-y-auto">
      <BrandLogo className="fixed right-3 top-3 z-50 sm:right-6 sm:top-5" />
      <div className="relative z-10 w-full max-w-md">
        <div className="w-full rounded-3xl border border-slate-800/90 bg-slate-900/80 p-8 shadow-[0_0_50px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-slate-950 border border-cyan-400/50 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.3)]">
              <svg className="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
            </div>
          </div>

          <div className="text-center mb-6 relative">
            <h1 className="text-2xl font-black tracking-tight text-white">Reset Password</h1>
            <p className="text-xs text-slate-400 mt-1.5 font-medium">Enter your registered email to reset password.</p>
          </div>

          {/* Error Message Alert */}
          {errorMsg && (
            <div
              role="alert"
              className="login-notification mb-4 rounded-xl p-3 text-center text-xs font-bold"
              style={{ backgroundColor: '#fef2f2', border: '1px solid #fca5a5' }}
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="login-notification mb-4 rounded-xl p-3 text-center text-xs font-bold"
              style={{ backgroundColor: '#f0fdf4', border: '1px solid #86efac' }}
            >
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* EMAIL ADDRESS */}
            <div>
              <label className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">EMAIL ADDRESS</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <input 
                  type="email" 
                  required 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)} 
                  readOnly={step !== 'request'}
                  className="w-full pl-11 pr-4 py-3 bg-slate-950/60 border border-slate-700/80 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/40 transition-all font-medium hover:border-cyan-500/50" 
                />
              </div>
            </div>

            {step === 'reset' && (
              <>
                <div>
                  <label htmlFor="reset-otp" className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">EMAIL VERIFICATION CODE</label>
                  <input
                    id="reset-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-4 py-3 bg-slate-950/60 border border-slate-700/80 rounded-xl text-center text-lg tracking-[0.5em] text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/40"
                  />
                </div>
                <div>
                  <label htmlFor="new-password" className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">NEW PASSWORD</label>
                  <input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-950/60 border border-slate-700/80 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/40"
                  />
                </div>
                <div>
                  <label htmlFor="confirm-password" className="block text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-1.5">CONFIRM NEW PASSWORD</label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={128}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-950/60 border border-slate-700/80 rounded-xl text-sm text-slate-100 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/40"
                  />
                </div>
              </>
            )}

            {step !== 'done' && (
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl shadow-[0_0_30px_rgba(6,182,212,0.5)] hover:shadow-[0_0_40px_rgba(6,182,212,0.8)] transition-all text-sm !mt-6 active:scale-[0.98]"
              >
                {loading
                  ? 'Processing...'
                  : step === 'request'
                    ? 'Send Reset Code'
                    : 'Update Password'}
              </button>
            )}
          </form>

          {step === 'reset' && (
            <button
              type="button"
              onClick={() => { setStep('request'); setOtp(''); setErrorMsg(''); setSuccessMsg(''); }}
              className="w-full mt-3 text-xs font-bold text-cyan-400 hover:text-cyan-300"
            >
              Use a different email or request a new code
            </button>
          )}

          <div className="text-center mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400">
            Remembered your password? <Link href="/login" className="text-cyan-400 hover:text-cyan-300 font-bold transition-colors underline-offset-4 hover:underline">Sign In</Link>
          </div>
        </div>
      </div>
    </div>
  );
}