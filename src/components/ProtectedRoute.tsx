import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authHelpers, supabase } from '../lib/supabase';
import Modal from './Modal';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireVerification?: boolean;
}

export default function ProtectedRoute({ children, requireVerification = true }: ProtectedRouteProps) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isVerified, setIsVerified] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const location = useLocation();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // ✅ Get fresh user data from Supabase
        const { data: { user }, error } = await supabase.auth.getUser();
        
        if (error || !user) {
          setIsAuthenticated(false);
          setIsVerified(false);
          setIsLoading(false);
          return;
        }

        setIsAuthenticated(true);
        setUserEmail(user.email || '');
        
        // ✅ Check verification status directly from auth user object
        const emailVerified = !!user.email_confirmed_at;
        
        console.log('🔍 Verification check:', {
          email: user.email,
          verified: emailVerified,
          confirmedAt: user.email_confirmed_at
        });
        
        setIsVerified(emailVerified);
        
        // ✅ If verified, update profile table
        if (emailVerified) {
          await authHelpers.updateProfileVerification(user.id);
        }
      } catch (error) {
        console.error('Auth check error:', error);
        setIsAuthenticated(false);
        setIsVerified(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="text-center">
          <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin"></i>
          <p className="text-gray-600 mt-4">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requireVerification && !isVerified) {
    return (
      <>
        <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
          <div className="w-full max-w-md">
            <div className="bg-white rounded-3xl shadow-xl p-8 md:p-10 border border-gray-100 text-center">
              <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="ri-mail-line text-4xl text-yellow-600"></i>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">Verify Your Email</h1>
              <p className="text-gray-600 mb-6">
                Please verify your email address to access this feature. Check your inbox for the verification link.
              </p>
              
              <button
                onClick={async () => {
                  setIsResending(true);
                  setResendMessage('');
                  try {
                    // ✅ First check if email is already verified
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user?.email_confirmed_at) {
                      setResendMessage('✅ Your email is already verified! Refreshing...');
                      setTimeout(() => {
                        window.location.reload();
                      }, 1000);
                      return;
                    }
                    
                    await authHelpers.resendVerificationEmail(userEmail);
                    setResendMessage('✅ Verification email sent! Check your inbox and spam folder.');
                    setShowSuccessModal(true);
                    
                    // ✅ Check verification status every 3 seconds
                    const checkInterval = setInterval(async () => {
                      const { data: { user: refreshedUser } } = await supabase.auth.getUser();
                      if (refreshedUser?.email_confirmed_at) {
                        clearInterval(checkInterval);
                        window.location.reload();
                      }
                    }, 3000);
                    
                    // ✅ Stop checking after 2 minutes
                    setTimeout(() => clearInterval(checkInterval), 120000);
                  } catch (error: any) {
                    console.error('Resend error:', error);
                    
                    // ✅ Handle "already verified" error gracefully
                    if (error.message?.includes('already verified')) {
                      setResendMessage('✅ Your email is already verified! Refreshing...');
                      setTimeout(() => {
                        window.location.reload();
                      }, 1000);
                    } else {
                      setResendMessage('❌ ' + (error.message || 'Failed to send email. Please try again.'));
                    }
                  } finally {
                    setIsResending(false);
                  }
                }}
                disabled={isResending}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 rounded-xl font-bold hover:shadow-xl transition-all whitespace-nowrap cursor-pointer mb-3"
              >
                {isResending ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line animate-spin"></i>
                    Sending...
                  </span>
                ) : (
                  'Resend Verification Email'
                )}
              </button>

              {resendMessage && (
                <p className={`text-sm mb-4 ${resendMessage.startsWith('✅') ? 'text-green-600' : 'text-red-600'}`}>
                  {resendMessage}
                </p>
              )}

              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 mt-4">
                <p className="text-sm text-blue-900">
                  <strong>💡 Tip:</strong> Check your spam folder if you don't see the email. It may take 2-3 minutes to arrive.
                </p>
              </div>
            </div>
          </div>
        </div>

        {showSuccessModal && (
          <Modal
            isOpen={showSuccessModal}
            onClose={() => setShowSuccessModal(false)}
            title="Email Sent!"
          >
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-mail-check-line text-3xl text-green-600"></i>
              </div>
              <p className="text-gray-700 mb-4">
                Verification email has been sent to your inbox. Please check your email and spam folder.
              </p>
              <button
                onClick={() => setShowSuccessModal(false)}
                className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                Got it!
              </button>
            </div>
          </Modal>
        )}
      </>
    );
  }

  return <>{children}</>;
}
