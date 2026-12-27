import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Lock, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

interface LoginPageProps {
  onSignedIn?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSignedIn }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onSignedIn?.();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to complete sign-in. Please try again.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in window was closed before completing authentication.');
      } else if (msg.includes('popup-blocked')) {
        setError('Browser blocked the sign-in popup. Allow popups for this site and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-[1040px] bg-white border border-[#E2E8F0] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Architectural Illustration & System Context */}
        <div className="lg:col-span-7 bg-[#F1F5F9] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#E2E8F0]">
          <div className="aspect-[16/10] w-full overflow-hidden bg-[#E2E8F0]">
            <img
              src="/src/assets/images/hrv_home_ventilation_cutaway_1798406003510.jpg"
              alt="Whole-home HRV balanced ventilation system cutaway"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 lg:p-8 space-y-2">
            <div className="text-xs font-mono text-[#0F766E]">
              Whole-Home Air Safety &amp; Ventilation Control
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              AirSafe Home
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed max-w-lg">
              Sign in to manage your rooms, connect ESP32-S3 air-quality sensor nodes (MQTT TLS,
              USB Serial, or simulation), tune CO₂ and humidity hysteresis thresholds, and access
              complete wiring, firmware, and safety documentation.
            </p>
          </div>
        </div>

        {/* Right: Sign-In Form Card */}
        <div className="lg:col-span-5 p-6 lg:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#475569]">
              <Lock className="w-3.5 h-3.5 text-[#0F766E]" />
              Operator Authentication
            </div>
            <h2 className="text-xl font-semibold text-[#0F172A]">Sign in to your workspace</h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Your room layouts, connected sensor settings, thresholds, and maintenance logs are
              private to your account.
            </p>
          </div>

          <div className="space-y-4">
            {error && (
              <div
                role="alert"
                className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5 leading-relaxed"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              {loading ? 'Signing in…' : 'Continue with Google'}
            </button>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] space-y-2 text-[11px] text-[#64748B] leading-relaxed">
            <div className="inline-flex items-center gap-1.5 font-medium text-[#0F172A]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
              Local-First Life Safety Reminder
            </div>
            <p>
              This web console manages configuration and live telemetry views. Certified smoke, CO,
              and gas alarms must remain hardwired and independent of Wi-Fi or cloud sign-in.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
