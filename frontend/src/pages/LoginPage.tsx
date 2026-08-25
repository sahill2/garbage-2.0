import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../types/types';
import { 
  Recycle, 
  MapPin, 
  Truck, 
  ShieldAlert, 
  Sparkles, 
  Lock, 
  Mail, 
  User as UserIcon, 
  Phone, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle,
  Eye,
  EyeOff,
  Zap,
  ShieldCheck
} from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, register, verifyEmail, resendOtp, loginAsDemo, isLoading, error: authError, clearError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Selected role tab for login context
  const [activeRole, setActiveRole] = useState<UserRole>('CITIZEN');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // OTP Verification States
  const [showOtpVerification, setShowOtpVerification] = useState(false);
  const [otpEmail, setOtpEmail] = useState('');
  const [otpValues, setOtpValues] = useState<string[]>(Array(6).fill(''));
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isSubmittingOtp, setIsSubmittingOtp] = useState(false);

  const rolePresets: Record<UserRole, {
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    defaultEmail: string;
    badgeColor: string;
    accentGlow: string;
    gradient: string;
    redirectPath: string;
    features: string[];
  }> = {
    CITIZEN: {
      title: 'Citizen Portal',
      subtitle: 'Report waste issues, track complaints & view resolution timelines',
      icon: <MapPin className="w-5 h-5 text-emerald-400" />,
      defaultEmail: 'citizen1@gmail.com',
      badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
      accentGlow: 'shadow-emerald-500/20 border-emerald-500/40',
      gradient: 'from-emerald-500 via-teal-400 to-emerald-600',
      redirectPath: '/citizen',
      features: [
        'Geo-tagged waste complaint reporting with AI category classification',
        'Real-time status tracking from PENDING to RESOLVED',
        'Community waste reports feed & priority scoring'
      ]
    },
    DRIVER: {
      title: 'Fleet Driver Console',
      subtitle: 'View turn-by-turn collection routes & update bin status',
      icon: <Truck className="w-5 h-5 text-cyan-400" />,
      defaultEmail: 'driver1@ecoroute.gov.in',
      badgeColor: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
      accentGlow: 'shadow-cyan-500/20 border-cyan-500/40',
      gradient: 'from-cyan-500 via-teal-400 to-blue-600',
      redirectPath: '/driver',
      features: [
        'Turn-by-turn VRP optimized collection route navigation',
        'Real-time truck capacity & collection load telemetry',
        'One-tap bin clearance verification'
      ]
    },
    ADMIN: {
      title: 'Municipal Command Center',
      subtitle: 'Central operations, ML hotspot predictions & fleet dispatch',
      icon: <ShieldAlert className="w-5 h-5 text-amber-400" />,
      defaultEmail: 'admin@ecoroute.gov.in',
      badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
      accentGlow: 'shadow-amber-500/20 border-amber-500/40',
      gradient: 'from-amber-500 via-orange-400 to-yellow-500',
      redirectPath: '/admin',
      features: [
        '24-Hour Random Forest waste overflow prediction model',
        'Google OR-Tools automated VRP fleet optimization',
        'Feasible vehicle dispatch recommender with override'
      ]
    }
  };

  const currentPreset = rolePresets[activeRole];

  // Handle Tab Switch
  const handleRoleTabChange = (role: UserRole) => {
    setActiveRole(role);
    setEmail(rolePresets[role].defaultEmail);
    setLocalError(null);
    clearError();
    setSuccessMsg(null);
    setShowOtpVerification(false);
  };

  // One-Click Demo Login
  const handleQuickDemoLogin = async (role: UserRole) => {
    setLocalError(null);
    clearError();
    try {
      await loginAsDemo(role);
      setSuccessMsg(`Authenticated as ${rolePresets[role].title}! Redirecting...`);
      setTimeout(() => {
        navigate(rolePresets[role].redirectPath);
      }, 500);
    } catch (err: any) {
      setLocalError(err.message || 'Demo authentication failed');
    }
  };

  // Resend cooldown timer effect
  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Handle individual OTP input changes
  const handleOtpChange = (index: number, val: string) => {
    const cleanVal = val.replace(/[^0-9]/g, '').slice(-1);
    const newOtpValues = [...otpValues];
    newOtpValues[index] = cleanVal;
    setOtpValues(newOtpValues);

    // Auto-advance cursor to next field if value entered
    if (cleanVal && index < 5) {
      const nextInput = document.getElementById(`otp-input-${index + 1}`) as HTMLInputElement | null;
      nextInput?.focus();
    }
  };

  // Handle backspace key navigation
  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!otpValues[index] && index > 0) {
        const newOtpValues = [...otpValues];
        newOtpValues[index - 1] = '';
        setOtpValues(newOtpValues);
        const prevInput = document.getElementById(`otp-input-${index - 1}`) as HTMLInputElement | null;
        prevInput?.focus();
      } else {
        const newOtpValues = [...otpValues];
        newOtpValues[index] = '';
        setOtpValues(newOtpValues);
      }
    }
  };

  // Handle complete 6-digit OTP paste
  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pastedData)) {
      const digits = pastedData.split('');
      setOtpValues(digits);
      // Focus on the last input
      const lastInput = document.getElementById('otp-input-5') as HTMLInputElement | null;
      lastInput?.focus();
    }
  };

  // Submit OTP Verification
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
    setSuccessMsg(null);

    const otpCode = otpValues.join('');
    if (otpCode.length !== 6) {
      setLocalError('Please enter all 6 digits of the verification code.');
      return;
    }

    setIsSubmittingOtp(true);
    try {
      await verifyEmail(otpEmail, otpCode);
      setSuccessMsg('✓ Email verified successfully! Redirecting...');
      setTimeout(() => {
        navigate(currentPreset.redirectPath);
      }, 1000);
    } catch (err: any) {
      setLocalError(err.message || 'OTP verification failed.');
    } finally {
      setIsSubmittingOtp(false);
    }
  };

  // Resend OTP handler
  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setLocalError(null);
    clearError();
    setSuccessMsg(null);

    try {
      await resendOtp(otpEmail);
      setSuccessMsg('A new verification code has been sent to your email.');
      setOtpValues(Array(6).fill(''));
      setResendCooldown(30);
      const firstInput = document.getElementById('otp-input-0') as HTMLInputElement | null;
      firstInput?.focus();
    } catch (err: any) {
      setLocalError(err.message || 'Failed to resend verification code.');
    }
  };

  // Obfuscate email for visual safety (e.g. s****@gmail.com)
  const getObfuscatedEmail = (emailStr: string) => {
    const parts = emailStr.split('@');
    if (parts.length !== 2) return emailStr;
    const namePart = parts[0];
    const domainPart = parts[1];
    if (namePart.length <= 2) {
      return `${namePart}****@${domainPart}`;
    }
    return `${namePart[0]}****${namePart[namePart.length - 1]}@${domainPart}`;
  };

  // Form Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearError();
    setSuccessMsg(null);

    const loginEmail = email.trim() || currentPreset.defaultEmail;

    try {
      if (isRegisterMode) {
        if (!name.trim()) {
          setLocalError('Please enter your full name');
          return;
        }
        const res = await register({
          name: name.trim(),
          email: loginEmail,
          password: password || 'password123',
          role: activeRole,
          phone: phone.trim()
        });

        if (res && res.otpRequired) {
          setOtpEmail(loginEmail);
          setShowOtpVerification(true);
          setSuccessMsg('A 6-digit verification code has been sent to your email.');
          setResendCooldown(30);
          return;
        }
        setSuccessMsg(`Account created! Redirecting to ${currentPreset.title}...`);
      } else {
        await login(loginEmail, password || 'password123');
        setSuccessMsg(`Welcome back! Redirecting to ${currentPreset.title}...`);
      }

      setTimeout(() => {
        navigate(currentPreset.redirectPath);
      }, 500);
    } catch (err: any) {
      setLocalError(err.message || 'Authentication failed. Please check your credentials.');
    }
  };

  const activeError = localError || authError;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      
      {/* Background Decorative Blur Orbs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-emerald-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-[400px] h-[400px] bg-teal-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-4xl mx-auto w-full space-y-8 relative z-10">
        
        {/* Header Branding */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full text-xs font-extrabold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-lg shadow-emerald-500/10">
            <Recycle className="w-4 h-4" />
            <span>ECOROUTE AI — SMART MUNICIPAL PLATFORM</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white font-heading">
            Portal Access & Authentication
          </h2>
          <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
            Select your portal below to log in or use instant one-click demo credentials.
          </p>
        </div>

        {/* Multi-Role Portal Tab Selector */}
        <div className="grid grid-cols-3 gap-2 sm:gap-4 p-1.5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl max-w-2xl mx-auto">
          {(['CITIZEN', 'DRIVER', 'ADMIN'] as UserRole[]).map((r) => {
            const preset = rolePresets[r];
            const isSelected = activeRole === r;
            return (
              <button
                key={r}
                onClick={() => handleRoleTabChange(r)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-2 py-3 px-3 rounded-xl font-bold text-xs sm:text-sm transition-all ${
                  isSelected 
                    ? `bg-slate-800 text-white border border-slate-700 shadow-lg ${preset.accentGlow}`
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                {preset.icon}
                <span className="truncate">{r === 'CITIZEN' ? 'Citizen' : r === 'DRIVER' ? 'Fleet Driver' : 'Municipal Admin'}</span>
              </button>
            );
          })}
        </div>

        {/* Main Card Container */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-2xl">
          
          {/* Left Portal Information Banner */}
          <div className="md:col-span-5 flex flex-col justify-between space-y-6 border-b md:border-b-0 md:border-r border-slate-800/80 pb-6 md:pb-0 md:pr-8">
            <div className="space-y-4">
              <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold border ${currentPreset.badgeColor}`}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{currentPreset.title}</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-tight font-heading">
                {currentPreset.title}
              </h3>

              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {currentPreset.subtitle}
              </p>

              {/* Feature Checklist */}
              <div className="space-y-2.5 pt-2">
                {currentPreset.features.map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick 1-Click Demo Login Box */}
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                <span className="flex items-center gap-1.5 text-amber-400 font-bold">
                  <Zap className="w-3.5 h-3.5" /> Demo Instant Access
                </span>
                <span className="text-[10px] text-slate-500">Real API token auth</span>
              </div>

              <button
                type="button"
                onClick={() => handleQuickDemoLogin(activeRole)}
                disabled={isLoading}
                className={`w-full py-2.5 px-4 rounded-xl font-extrabold text-xs text-slate-950 bg-gradient-to-r ${currentPreset.gradient} hover:opacity-95 shadow-lg transition-all flex items-center justify-center gap-2`}
              >
                <span>1-Click Demo Login ({activeRole})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Credentials Form */}
          <div className="md:col-span-7 space-y-6 flex flex-col justify-center">
            
            {showOtpVerification ? (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h4 className="text-xl font-extrabold text-white font-heading">
                    Verify Your Email
                  </h4>
                  <p className="text-xs text-slate-400">
                    OTP sent to:{' '}
                    <span className="text-emerald-400 font-semibold">
                      {getObfuscatedEmail(otpEmail)}
                    </span>
                  </p>
                </div>

                {/* Alert Messages */}
                {activeError && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{activeError}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <form onSubmit={handleOtpSubmit} className="space-y-6">
                  {/* 6 Digit Input Fields */}
                  <div className="flex justify-center gap-2 sm:gap-3" onPaste={handleOtpPaste}>
                    {otpValues.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`otp-input-${idx}`}
                        type="text"
                        maxLength={1}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        autoFocus={idx === 0}
                        className="w-10 h-12 sm:w-12 sm:h-14 text-center text-lg sm:text-xl font-bold bg-slate-950/90 border border-slate-800 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 text-white outline-none transition-all"
                      />
                    ))}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmittingOtp || otpValues.some(v => v === '')}
                    className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all"
                  >
                    {isSubmittingOtp ? (
                      <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
                    ) : (
                      <span>Verify Email</span>
                    )}
                  </button>

                  {/* Resend and Countdown */}
                  <div className="text-center space-y-3">
                    <p className="text-xs text-slate-400">
                      Didn't receive the code?
                    </p>
                    {resendCooldown > 0 ? (
                      <p className="text-xs text-slate-500 font-semibold">
                        Resend available in 00:{resendCooldown.toString().padStart(2, '0')}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors underline"
                      >
                        Resend OTP
                      </button>
                    )}
                  </div>
                </form>

                {/* Back to register link */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowOtpVerification(false);
                      setLocalError(null);
                      clearError();
                      setSuccessMsg(null);
                    }}
                    className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
                  >
                    &larr; Back to Registration
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-bold text-white">
                    {isRegisterMode ? `Create ${currentPreset.title} Account` : `Sign In with Credentials`}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setIsRegisterMode(!isRegisterMode);
                      setLocalError(null);
                      clearError();
                      setSuccessMsg(null);
                    }}
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 underline"
                  >
                    {isRegisterMode ? 'Already registered? Sign In' : 'New user? Register Account'}
                  </button>
                </div>

                {/* Alert Messages */}
                {activeError && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{activeError}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                  
                  {/* Name field in Register Mode */}
                  {isRegisterMode && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-300">Full Name</label>
                      <div className="relative">
                        <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          type="text"
                          required={isRegisterMode}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="e.g. Aarav Patel"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                        />
                      </div>
                    </div>
                  )}

                  {/* Email field */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={currentPreset.defaultEmail}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Phone field in Register Mode */}
                  {isRegisterMode && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-300">Phone Number (Optional)</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98123 45678"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                        />
                      </div>
                    </div>
                  )}

                  {/* Password field */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-200"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-[10px] text-slate-500">Preset demo password: <code className="text-emerald-400">password123</code></p>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 px-4 rounded-xl font-bold text-xs sm:text-sm text-slate-950 bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 hover:opacity-95 shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all"
                  >
                    {isLoading ? (
                      <span className="inline-block animate-spin rounded-full h-4 w-4 border-2 border-slate-950 border-t-transparent" />
                    ) : (
                      <>
                        <span>{isRegisterMode ? `Register as ${activeRole}` : `Sign In to ${currentPreset.title}`}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                </form>
              </>
            )}

          </div>

        </div>

        {/* Footer Note */}
        <div className="text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>EcoRoute AI &bull; Smart Waste Management &bull; JWT Authentication & RBAC</span>
        </div>

      </div>
    </div>
  );
};
