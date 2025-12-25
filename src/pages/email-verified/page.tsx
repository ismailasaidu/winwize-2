import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function EmailVerifiedPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [countdown, setCountdown] = useState(5);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const verifyEmail = async () => {
      try {
        console.log('🔄 Starting email verification process...');
        console.log('📍 Current URL:', window.location.href);
        console.log('📍 Hash:', window.location.hash);
        console.log('📍 Search:', window.location.search);
        
        // ✅ FIX: Check both hash and query parameters
        let accessToken = '';
        let refreshToken = '';
        let type = '';

        // Try hash parameters first (Supabase default)
        if (window.location.hash) {
          const hashParams = new URLSearchParams(window.location.hash.substring(1));
          accessToken = hashParams.get('access_token') || '';
          refreshToken = hashParams.get('refresh_token') || '';
          type = hashParams.get('type') || '';
          console.log('📧 Found hash parameters');
        }

        // Try query parameters as fallback
        if (!accessToken && window.location.search) {
          const queryParams = new URLSearchParams(window.location.search);
          accessToken = queryParams.get('access_token') || '';
          refreshToken = queryParams.get('refresh_token') || '';
          type = queryParams.get('type') || '';
          console.log('📧 Found query parameters');
        }

        console.log('📧 Verification type:', type);
        console.log('🔑 Has access token:', !!accessToken);
        console.log('🔑 Has refresh token:', !!refreshToken);

        if (!accessToken) {
          console.error('❌ No access token found in URL');
          setErrorMessage('Invalid verification link. No access token found.');
          setStatus('error');
          return;
        }

        // ✅ Accept both 'signup' and 'email' types
        if (type !== 'signup' && type !== 'email' && type !== 'magiclink') {
          console.error('❌ Invalid verification type:', type);
          setErrorMessage(`Invalid verification type: ${type || 'none'}`);
          setStatus('error');
          return;
        }

        console.log('✅ Valid verification link detected');

        // Set the session with the tokens from the URL
        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken || '',
        });

        if (sessionError) {
          console.error('❌ Session error:', sessionError);
          setErrorMessage(`Failed to verify email: ${sessionError.message}`);
          setStatus('error');
          return;
        }

        console.log('✅ Session set successfully');

        // Get the current user
        const { data: { user }, error: userError } = await supabase.auth.getUser();

        if (userError || !user) {
          console.error('❌ User error:', userError);
          setErrorMessage('Failed to get user information');
          setStatus('error');
          return;
        }

        console.log('✅ User verified:', user.email);
        console.log('✅ Email confirmed at:', user.email_confirmed_at);

        // ✅ FIX: Check if profile exists, create if it doesn't
        const { data: existingProfile } = await supabase
          .from('profiles')
          .select('id, email_verified')
          .eq('id', user.id)
          .single();

        if (!existingProfile) {
          console.log('📝 Creating new profile...');
          
          // Generate unique referral code
          const referralCode = `WIN${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
          
          // Create the profile
          const { error: createError } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              email: user.email,
              username: user.email?.split('@')[0] || 'user',
              full_name: user.user_metadata?.full_name || '',
              phone_number: user.user_metadata?.phone_number || '',
              wallet_balance: 5000, // Welcome bonus
              email_verified: true,
              referral_code: referralCode,
              referred_by: user.user_metadata?.referred_by || null,
              referral_count: 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            });

          if (createError) {
            console.error('❌ Profile creation error:', createError);
            setErrorMessage('Failed to create your profile. Please contact support.');
            setStatus('error');
            return;
          }

          console.log('✅ Profile created successfully');
        } else {
          console.log('📝 Updating existing profile...');
          
          // Update existing profile
          const { error: updateError } = await supabase
            .from('profiles')
            .update({ 
              email_verified: true,
              updated_at: new Date().toISOString()
            })
            .eq('id', user.id);

          if (updateError) {
            console.error('⚠️ Profile update error:', updateError);
          } else {
            console.log('✅ Profile updated successfully');
          }
        }

        // Success!
        console.log('🎉 Email verification complete!');
        setStatus('success');
        
        // Start countdown to dashboard
        const timer = setInterval(() => {
          setCountdown((prev) => {
            if (prev <= 1) {
              clearInterval(timer);
              navigate('/dashboard');
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
        
        return () => clearInterval(timer);

      } catch (error: any) {
        console.error('❌ Verification error:', error);
        setErrorMessage(error.message || 'An unexpected error occurred');
        setStatus('error');
      }
    };

    verifyEmail();
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
      <div className="w-full max-w-md px-4">
        <div className="bg-white rounded-3xl shadow-xl p-8 md:p-10 border border-gray-100 text-center">
          {status === 'verifying' && (
            <>
              <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="ri-loader-4-line text-4xl text-blue-600 animate-spin"></i>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">Verifying Your Email</h1>
              <p className="text-gray-600">Please wait while we verify your email address...</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="ri-checkbox-circle-fill text-4xl text-green-600"></i>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">Email Verified!</h1>
              <p className="text-gray-600 mb-6">
                Your email has been successfully verified. Welcome to Winwize!
              </p>
              
              <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-2xl p-6 mb-6">
                <div className="text-white text-lg font-semibold mb-2">Welcome Bonus Credited!</div>
                <div className="text-white text-4xl font-bold">₦5,000</div>
                <div className="text-white/90 text-sm mt-2">Start playing and win real cash!</div>
              </div>

              <p className="text-gray-600 mb-6">
                Redirecting to your dashboard in <span className="font-bold text-teal-600">{countdown}</span> seconds...
              </p>

              <Link 
                to="/dashboard"
                className="inline-block bg-gradient-to-r from-teal-500 to-teal-600 text-white px-8 py-4 rounded-xl font-bold hover:shadow-xl transition-all whitespace-nowrap cursor-pointer"
              >
                Go to Dashboard Now
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="ri-error-warning-fill text-4xl text-red-600"></i>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">Verification Failed</h1>
              <p className="text-gray-600 mb-2">
                {errorMessage || 'We couldn\'t verify your email. The link may have expired or is invalid.'}
              </p>
              <p className="text-sm text-gray-500 mb-6">
                Please request a new verification email or contact support if the problem persists.
              </p>

              <div className="space-y-3">
                <Link 
                  to="/login"
                  className="block w-full bg-gradient-to-r from-teal-500 to-teal-600 text-white px-6 py-4 rounded-xl font-bold hover:shadow-xl transition-all whitespace-nowrap cursor-pointer"
                >
                  Back to Login
                </Link>
                
                <Link 
                  to="/signup"
                  className="block w-full bg-gray-200 text-gray-900 px-6 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all whitespace-nowrap cursor-pointer"
                >
                  Create New Account
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Help Section */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Need help? <Link to="/contact" className="text-teal-600 font-semibold hover:underline cursor-pointer">Contact Support</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
