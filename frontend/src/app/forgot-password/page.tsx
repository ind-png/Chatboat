import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';

export default function ForgotPasswordPage() {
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

          <div className="text-center mb-6">
            <h1 className="text-2xl font-black tracking-tight text-white">Forgot Password?</h1>
            <p className="text-sm text-slate-300 mt-3">
              Contact IT or your company administrator to reset your password from the Admin Portal. No email or verification code will be sent.
            </p>
          </div>

          <div className="text-center pt-4 border-t border-slate-800 text-xs text-slate-400">
            Remembered your password?{' '}
            <Link href="/login" className="text-cyan-400 hover:text-cyan-300 font-bold transition-colors underline-offset-4 hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
