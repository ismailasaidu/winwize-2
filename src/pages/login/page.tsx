import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  
  // Email verification modal
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);

  // Countdown timer effect
  useEffect(() => {
    if (resendCountdown > 0) {
      const timer = setTimeout(() => {
        setResendCountdown(resendCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCountdown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    console.log('🔐 LOGIN ATTEMPT STARTED');
    console.log('📧 Email:', email);

    try {
      // ⚡ ULTRA FAST: Direct Supabase auth call
      console.log('🔄 Calling Supabase auth...');
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      console.log('📊 Auth response:', { data, error: authError });

      if (authError) {
        console.error('❌ Auth error:', authError);
        // Handle email not verified
        if (authError.message.includes('Email not confirmed')) {
          console.log('📧 Email not verified, showing modal');
          setUnverifiedEmail(email);
          setShowVerificationModal(true);
          setError('');
          setIsLoading(false);
          return;
        }
        throw authError;
      }

      // ⚡ SUCCESS: Navigate immediately - no delays!
      if (data?.user) {
        console.log('✅ LOGIN SUCCESS! User:', data.user.email);
        console.log('🚀 FORCING IMMEDIATE REDIRECT...');
        
        // 🔥 TRIPLE REDIRECT APPROACH - ONE OF THESE WILL WORK!
        
        // Method 1: Immediate window.location
        window.location.href = '/';
        
        // Method 2: Force replace (in case href is blocked)
        setTimeout(() => {
          window.location.replace('/');
        }, 100);
        
        // Method 3: React Router as backup
        setTimeout(() => {
          navigate('/', { replace: true });
        }, 200);
        
        console.log('✅ All redirect methods triggered!');
        return;
      } else {
        console.error('❌ No user data returned');
        throw new Error('No user data returned');
      }
      
    } catch (err: any) {
      console.error('❌ Login error:', err);
      if (err.message?.includes('Invalid login credentials')) {
        setError('Invalid email or password');
      } else {
        setError(err.message || 'Failed to sign in. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (resendCountdown > 0) {
      return;
    }

    setIsResending(true);
    setResendSuccess(false);

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: unverifiedEmail,
        options: {
          emailRedirectTo: `https://winwize.ng/email-verified`,
        }
      });

      if (error) {
        if (error.message.includes('security purposes') || error.message.includes('seconds')) {
          const match = error.message.match(/(\d+)\s*seconds/);
          const waitTime = match ? parseInt(match[1]) : 60;
          setResendCountdown(waitTime);
          throw new Error(`Please wait ${waitTime} seconds before requesting another verification email.`);
        }
        throw error;
      }
      
      setResendSuccess(true);
      setResendCountdown(60);
      
      setTimeout(() => {
        setResendSuccess(false);
      }, 5000);
    } catch (error: any) {
      console.error('Resend error:', error);
      alert(error.message || 'Failed to resend verification email. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!resetEmail) {
      setError('Please enter your email address');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `https://winwize.ng/reset-password`,
      });

      if (error) throw error;

      setResetSuccess(true);
      setSuccessMessage('Password reset link sent! Check your email.');
    } catch (err: any) {
      console.error('Password reset error:', err);
      setError(err.message || 'Failed to send reset email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Email Verification Modal
  if (showVerificationModal) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex flex-col">
        {/* Navigation Bar */}
        <div className="bg-white shadow-sm border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => {
              setShowVerificationModal(false);
              setUnverifiedEmail('');
              setResendSuccess(false);
            }}
            className="flex items-center gap-2 text-gray-700 hover:text-blue-600 font-semibold transition-colors cursor-pointer"
          >
            <i className="ri-arrow-left-line text-xl"></i>
            <span>Back</span>
          </button>
          <h1 className="text-lg font-bold text-gray-900">Email Verification</h1>
          <div className="w-16"></div>
        </div>

        {/* Content */}
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full">
            <div className="bg-white rounded-3xl shadow-2xl p-8 border-2 border-orange-200">
              <div className="text-center mb-8">
                <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-mail-line text-4xl text-orange-600"></i>
                </div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Verify Your Email</h1>
                <p className="text-gray-600">
                  Please verify your email address to continue
                </p>
              </div>

              {resendSuccess && (
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-6">
                  <p className="text-green-700 text-sm font-semibold">
                    ✅ Verification email sent! Check your inbox and spam folder.
                  </p>
                </div>
              )}

              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 mb-6">
                <p className="text-blue-900 text-sm">
                  <strong>Email:</strong> {unverifiedEmail}
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={handleResendVerification}
                  disabled={isResending || resendCountdown > 0}
                  className={`w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-4 rounded-xl font-bold hover:shadow-xl transition-all disabled:opacity-50 cursor-pointer whitespace-nowrap ${
                    resendCountdown > 0 ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : ''
                  }`}
                >
                  {isResending ? (
                    <span className="flex items-center justify-center gap-2">
                      <i className="ri-loader-4-line animate-spin"></i>
                      Sending...
                    </span>
                  ) : resendCountdown > 0 ? (
                    <span className="flex items-center justify-center gap-2">
                      <i className="ri-time-line"></i>
                      Resend in {resendCountdown}s
                    </span>
                  ) : (
                    'Resend Verification Email'
                  )}
                </button>

                <button
                  onClick={() => {
                    setShowVerificationModal(false);
                    setUnverifiedEmail('');
                    setResendSuccess(false);
                    setResendCountdown(0);
                  }}
                  className="w-full bg-gray-200 text-gray-900 px-6 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all cursor-pointer whitespace-nowrap"
                >
                  Back to Login
                </button>
              </div>

              <div className="mt-6 text-center">
                <p className="text-sm text-gray-600">
                  Check your spam folder if you don't see the email
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (showForgotPassword) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex flex-col">
        {/* Navigation Bar */}
        <div className="bg-white shadow-sm border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <button
            onClick={() => {
              setShowForgotPassword(false);
              setError('');
              setResetSuccess(false);
            }}
            className="flex items-center gap-2 text-gray-700 hover:text-blue-600 font-semibold transition-colors cursor-pointer"
          >
            <i className="ri-arrow-left-line text-xl"></i>
            <span>Back</span>
          </button>
          <h1 className="text-lg font-bold text-gray-900">Reset Password</h1>
          <div className="w-16"></div>
        </div>

        {/* Content */}
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full">
            <div className="bg-white rounded-3xl shadow-2xl p-8 border-2 border-blue-200">
              <div className="text-center mb-8">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-lock-password-line text-4xl text-white"></i>
                </div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Reset Password</h1>
                <p className="text-gray-600">Enter your email to receive a password reset link</p>
              </div>

              {error && (
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
                  <p className="text-red-700 text-sm font-semibold">{error}</p>
                </div>
              )}

              {resetSuccess && (
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-6">
                  <div className="flex items-start gap-3">
                    <i className="ri-mail-check-line text-2xl text-green-600 mt-1"></i>
                    <div>
                      <p className="text-green-700 font-semibold mb-2">
                        ✅ Password reset link sent!
                      </p>
                      <p className="text-green-600 text-sm">
                        Check your email inbox for a password reset link. The link will expire in 1 hour.
                      </p>
                      <p className="text-green-600 text-sm mt-2">
                        Don't see it? Check your spam folder.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={(e) => { e.preventDefault(); handlePasswordReset(); }} className="space-y-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Email</label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                    placeholder="your@email.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  {isLoading ? (
                    <span className="flex items-center justify-center gap-2">
                      <i className="ri-loader-4-line animate-spin"></i>
                      Sending...
                    </span>
                  ) : (
                    'Send Reset Link'
                  )}
                </button>
              </form>

              <div className="mt-6 text-center">
                <button
                  onClick={() => {
                    setShowForgotPassword(false);
                    setError('');
                    setResetSuccess(false);
                  }}
                  className="text-blue-600 font-bold hover:underline cursor-pointer"
                >
                  ← Back to Sign In
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50 flex flex-col">
      {/* Navigation Bar */}
      <div className="bg-white shadow-sm border-b border-gray-200 px-4 py-3 flex items-center justify-between">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-gray-700 hover:text-blue-600 font-semibold transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-line text-xl"></i>
          <span className="hidden md:inline">Back</span>
        </button>
        <h1 className="text-lg font-bold text-gray-900">Sign In</h1>
        <Link to="/signup" className="text-blue-600 font-semibold hover:text-blue-700 transition-colors">
          Sign Up
        </Link>
      </div>

      {/* Content */}
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-3xl shadow-2xl p-8 border-2 border-blue-200">
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-user-line text-4xl text-white"></i>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Welcome Back</h1>
              <p className="text-gray-600">Sign in to continue playing</p>
            </div>

            {error && (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
                <p className="text-red-700 text-sm font-semibold">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                  placeholder="your@email.com"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors"
                  placeholder="••••••••"
                />
              </div>

              <div className="text-right">
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(true)}
                  className="text-blue-600 text-sm font-semibold hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line animate-spin"></i>
                    Signing in...
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-gray-600">
                Don't have an account?{' '}
                <Link to="/signup" className="text-blue-600 font-bold hover:underline">
                  Sign Up
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Email Verification Modal */}
      {showVerificationModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <div className="text-center">
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-mail-line text-3xl text-yellow-600"></i>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Verify Your Email
              </h3>
              <p className="text-gray-600 mb-6">
                We sent a verification link to <strong>{unverifiedEmail}</strong>. 
                Please check your inbox and click the link to verify your account.
              </p>

              {resendSuccess && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                  <p className="text-green-800 text-sm">
                    ✅ Verification email sent successfully! Check your inbox.
                  </p>
                </div>
              )}

              <button
                onClick={handleResendVerification}
                disabled={isResending || resendCountdown > 0}
                className={`w-full py-3 px-4 rounded-xl font-semibold transition-all mb-3 cursor-pointer whitespace-nowrap ${
                  resendCountdown > 0
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700'
                }`}
              >
                {isResending ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line animate-spin"></i>
                    Sending...
                  </span>
                ) : resendCountdown > 0 ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-time-line"></i>
                    Resend in {resendCountdown}s
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-mail-send-line"></i>
                    Resend Verification Email
                  </span>
                )}
              </button>

              <button
                onClick={() => {
                  setShowVerificationModal(false);
                  setResendSuccess(false);
                  setResendCountdown(0);
                }}
                className="w-full py-3 px-4 border-2 border-gray-300 rounded-xl font-semibold text-gray-700 hover:bg-gray-50 transition-all cursor-pointer whitespace-nowrap"
              >
                Close
              </button>

              <p className="text-sm text-gray-500 mt-4">
                💡 Tip: Check your spam folder if you don't see the email
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
