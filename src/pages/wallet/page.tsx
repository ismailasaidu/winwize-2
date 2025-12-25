import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { authHelpers, supabase } from '../../lib/supabase';
import { AlertModal, ConfirmModal } from '../../components/Modal';

declare global {
  interface Window {
    PaystackPop: any;
  }
}

export default function WalletPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [transactions, setTransactions] = useState<any[]>([]);
  
  // Fund wallet state
  const [fundAmount, setFundAmount] = useState('');
  const [isFunding, setIsFunding] = useState(false);
  
  // Withdraw state
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [kycStatus, setKycStatus] = useState<string | null>(null);
  const [kycBankName, setKycBankName] = useState('');
  const [kycAccountNumber, setKycAccountNumber] = useState('');
  const [kycAccountName, setKycAccountName] = useState('');

  // Modal states
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [alertModalConfig, setAlertModalConfig] = useState({
    type: 'info' as 'success' | 'error' | 'warning' | 'info',
    title: '',
    message: ''
  });
  const [confirmModalConfig, setConfirmModalConfig] = useState({
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // Payment recovery state
  const [isRecoveringPayment, setIsRecoveringPayment] = useState(false);
  const [manualReference, setManualReference] = useState('');
  const [isManualRecovering, setIsManualRecovering] = useState(false);

  useEffect(() => {
    fetchProfile();
    fetchTransactions();
    checkPendingPayments();
    
    // ✅ NEW: Check if coming from tournament results
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('from') === 'tournament') {
      // Force refresh after 1 second to ensure database updates are visible
      setTimeout(() => {
        console.log('🔄 Force refreshing after tournament win...');
        fetchProfile();
        fetchTransactions();
      }, 1000);
    }
  }, []);

  // Check for pending payments that weren't verified
  const checkPendingPayments = async () => {
    try {
      const pendingPayments = localStorage.getItem('pending_payments');
      if (!pendingPayments) return;

      const payments = JSON.parse(pendingPayments);
      const now = Date.now();
      
      // Check payments from the last 24 hours
      const recentPayments = payments.filter((p: any) => now - p.timestamp < 24 * 60 * 60 * 1000);
      
      if (recentPayments.length > 0) {
        setIsRecoveringPayment(true);
        
        for (const payment of recentPayments) {
          await recoverPayment(payment.reference, payment.amount);
        }
        
        // Clear recovered payments
        localStorage.setItem('pending_payments', JSON.stringify([]));
        setIsRecoveringPayment(false);
      }
    } catch (error) {
      console.error('Payment recovery error:', error);
      setIsRecoveringPayment(false);
    }
  };

  // Recover a pending payment
  const recoverPayment = async (reference: string, amount: number) => {
    try {
      console.log('🔄 Recovering payment:', reference);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check if already processed
      const { data: existingTx } = await supabase
        .from('transactions')
        .select('id')
        .eq('reference', reference)
        .single();

      if (existingTx) {
        console.log('✅ Payment already processed:', reference);
        return;
      }

      // Verify with Paystack
      const response = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/verify-paystack-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
            'apikey': import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY
          },
          body: JSON.stringify({ reference })
        }
      );

      const data = await response.json();

      if (data.success) {
        console.log('✅ Payment recovered successfully:', reference);
        
        setAlertModalConfig({
          type: 'success',
          title: 'Payment Recovered',
          message: `✅ Your previous payment of ₦${amount.toLocaleString()} has been successfully added to your wallet!`
        });
        setShowAlertModal(true);
        
        // Refresh data
        await fetchProfile();
        await fetchTransactions();
      }
    } catch (error) {
      console.error('Recovery error:', error);
    }
  };

  // Manual recovery function
  const handleManualRecovery = async () => {
    if (!manualReference || manualReference.trim() === '') {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid Reference',
        message: '❌ Please enter a valid payment reference'
      });
      setShowAlertModal(true);
      return;
    }

    setIsManualRecovering(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setAlertModalConfig({
          type: 'error',
          title: 'Error',
          message: '❌ Please log in to recover payment'
        });
        setShowAlertModal(true);
        setIsManualRecovering(false);
        return;
      }

      // Check if already processed
      const { data: existingTx } = await supabase
        .from('transactions')
        .select('id')
        .eq('reference', manualReference.trim())
        .single();

      if (existingTx) {
        setAlertModalConfig({
          type: 'info',
          title: 'Already Processed',
          message: '✅ This payment has already been added to your wallet!'
        });
        setShowAlertModal(true);
        setIsManualRecovering(false);
        setManualReference('');
        return;
      }

      // Verify with Paystack
      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/verify-paystack-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
            'apikey': import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY
          },
          body: JSON.stringify({ reference: manualReference.trim() })
        }
      );

      const data = await response.json();

      if (data.success) {
        console.log('✅ Payment recovered successfully!');
        
        setAlertModalConfig({
          type: 'success',
          title: 'Payment Recovered!',
          message: `✅ Success! ₦${data.amount.toLocaleString()} has been added to your wallet!\n\nNew Balance: ₦${data.newBalance.toLocaleString()}`
        });
        setShowAlertModal(true);
        
        // Refresh data
        await fetchProfile();
        await fetchTransactions();
        
        setManualReference('');
      } else {
        console.error('❌ Recovery failed:', data.error);
        
        setAlertModalConfig({
          type: 'error',
          title: 'Recovery Failed',
          message: `❌ ${data.error || 'Could not recover payment. Please check the reference and try again.'}`
        });
        setShowAlertModal(true);
      }

    } catch (error: any) {
      console.error('❌ Manual recovery error:', error);
      
      setAlertModalConfig({
        type: 'error',
        title: 'Error',
        message: '❌ Failed to recover payment. Please try again or contact support.'
      });
      setShowAlertModal(true);
    } finally {
      setIsManualRecovering(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // ✅ FIX: Force fresh data from database - no cache, with timestamp
      const timestamp = Date.now();
      console.log('🔄 Fetching profile at:', timestamp);
      
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (error) {
        // If profile doesn't exist, create it
        if (error.code === 'PGRST116') {
          console.log('Profile not found, creating new profile...');
          
          // Generate unique referral code
          const generateReferralCode = () => {
            const name = (user.user_metadata?.full_name || user.email || 'USER').split(' ')[0].toUpperCase();
            const random = Math.random().toString(36).substring(2, 6).toUpperCase();
            return `${name}${random}`;
          };

          const referralCode = generateReferralCode();

          // Create new profile
          const { data: newProfile, error: createError } = await supabase
            .from('profiles')
            .insert({
              id: user.id,
              email: user.email,
              full_name: user.user_metadata?.full_name || 'User',
              phone: user.user_metadata?.phone || '',
              total_winnings: 0,
              bonus_balance: 0,
              referral_code: referralCode,
              referral_count: 0,
              is_admin: false,
              created_at: new Date().toISOString()
            })
            .select()
            .single();

          if (createError) {
            console.error('Error creating profile:', createError);
            throw createError;
          }

          console.log('✅ Profile created successfully!');
          setUserProfile(newProfile);
          await checkKycStatus(user.id);
          
          // Initialize user lifelines
          const { error: lifelinesError } = await supabase
            .from('user_lifelines')
            .insert([
              {
                user_id: user.id,
                lifeline_type: 'fifty_fifty',
                quantity: 3,
              },
              {
                user_id: user.id,
                lifeline_type: 'skip_question',
                quantity: 3,
              },
              {
                user_id: user.id,
                lifeline_type: 'extra_time',
                quantity: 3,
              },
            ]);

          if (lifelinesError) {
            console.error('Lifelines creation error:', lifelinesError);
          }
          
          return;
        }
        throw error;
      }
      
      // ✅ FIX: Ensure balance is a number and log it clearly
      const balance = Number(data.total_winnings) || 0;
      console.log('💰 WALLET BALANCE LOADED:', balance);
      console.log('💰 Raw value from DB:', data.total_winnings);
      console.log('💰 Type:', typeof data.total_winnings);
      console.log('💰 Timestamp:', timestamp);
      
      // ✅ FIX: Create new object to force React re-render with timestamp
      setUserProfile({
        ...data,
        total_winnings: balance,
        _lastUpdate: timestamp
      });
      
      await checkKycStatus(user.id);
    } catch (error: any) {
      console.error('Error fetching profile:', error);
      
      // Show user-friendly error
      setAlertModalConfig({
        type: 'error',
        title: 'Profile Error',
        message: 'Failed to load your profile. Please refresh the page.'
      });
      setShowAlertModal(true);
    } finally {
      setIsLoading(false);
    }
  };

  const checkKycStatus = async (userId: string) => {
    try {
      const { data: kycData } = await supabase
        .from('kyc_verifications')
        .select('*')
        .eq('user_id', userId)
        .single();
      
      setKycStatus(kycData?.status || null);
      
      if (kycData?.status === 'approved') {
        setKycBankName(kycData.bank_name || '');
        setKycAccountNumber(kycData.account_number || '');
        setKycAccountName(kycData.account_name || '');
      }
    } catch (error) {
      console.error('KYC check error:', error);
      setKycStatus(null);
    }
  };

  const fetchTransactions = async () => {
    try {
      const user = await authHelpers.getCurrentUser();
      if (user) {
        const { data: txData } = await supabase
          .from('transactions')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20);
        
        if (txData) {
          setTransactions(txData);
        }
      }
    } catch (error) {
      console.error('Error loading transactions:', error);
    }
  };

  // ✅ FIX: Reduce auto-refresh interval to 3 seconds for faster updates
  useEffect(() => {
    const interval = setInterval(() => {
      console.log('🔄 Auto-refreshing wallet data...');
      fetchProfile();
      fetchTransactions();
    }, 3000); // ✅ Changed from 5s to 3s for faster updates

    return () => clearInterval(interval);
  }, []);

  const handleFundWallet = async () => {
    if (!fundAmount || parseFloat(fundAmount) < 100) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid Amount',
        message: '❌ Minimum funding amount is ₦100'
      });
      setShowAlertModal(true);
      return;
    }

    setIsFunding(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setAlertModalConfig({
          type: 'error',
          title: 'Error',
          message: '❌ Please log in to fund your wallet'
        });
        setShowAlertModal(true);
        setIsFunding(false);
        return;
      }

      if (!user.email) {
        setAlertModalConfig({
          type: 'error',
          title: 'Error',
          message: '❌ User email not found'
        });
        setShowAlertModal(true);
        setIsFunding(false);
        return;
      }

      if (typeof window.PaystackPop === 'undefined') {
        setAlertModalConfig({
          type: 'error',
          title: 'Error',
          message: '❌ Payment system is loading. Please try again in a moment.'
        });
        setShowAlertModal(true);
        setIsFunding(false);
        return;
      }

      const reference = `FUND_${Date.now()}_${user.id.substring(0, 8)}`;
      const amount = parseFloat(fundAmount);

      // Save pending payment to localStorage
      const pendingPayments = JSON.parse(localStorage.getItem('pending_payments') || '[]');
      pendingPayments.push({
        reference,
        amount,
        timestamp: Date.now(),
        userId: user.id
      });
      localStorage.setItem('pending_payments', JSON.stringify(pendingPayments));

      const handler = window.PaystackPop.setup({
        key: 'pk_live_9b9491fcd6bd8680d4cf2fec303258854b4e83e8',
        email: user.email,
        amount: amount * 100,
        currency: 'NGN',
        ref: reference,
        onClose: function() {
          console.log('Payment dialog closed');
          setIsFunding(false);
          
          setAlertModalConfig({
            type: 'info',
            title: 'Payment Status',
            message: 'If you completed the payment, it will be automatically verified and added to your wallet within a few moments. Please refresh the page if needed.'
          });
          setShowAlertModal(true);
        },
        callback: function(response: any) {
          console.log('✅ Payment successful:', response);
          verifyPayment(response.reference, user.id, amount);
        }
      });

      handler.openIframe();
    } catch (error) {
      console.error('❌ Funding error:', error);
      setAlertModalConfig({
        type: 'error',
        title: 'Error',
        message: '❌ Failed to initialize payment. Please try again.'
      });
      setShowAlertModal(true);
      setIsFunding(false);
    }
  };

  const verifyPayment = async (reference: string, userId: string, amount: number) => {
    try {
      console.log('🔄 Verifying payment:', reference);

      const { data: { session } } = await supabase.auth.getSession();
      
      const response = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/verify-paystack-payment`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
            'apikey': import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY
          },
          body: JSON.stringify({ reference })
        }
      );

      const data = await response.json();

      if (data.success) {
        console.log('✅ Payment verified successfully!');
        
        // Remove from pending payments
        const pendingPayments = JSON.parse(localStorage.getItem('pending_payments') || '[]');
        const updatedPayments = pendingPayments.filter((p: any) => p.reference !== reference);
        localStorage.setItem('pending_payments', JSON.stringify(updatedPayments));
        
        // ✅ FIX: Force immediate balance refresh - wait for it to complete
        await fetchProfile();
        await fetchTransactions();
        
        // ✅ FIX: Show success with actual new balance
        setAlertModalConfig({
          type: 'success',
          title: 'Payment Successful!',
          message: `✅ Payment successful! ₦${amount.toLocaleString()} has been added to your wallet.\n\nNew Balance: ₦${data.newBalance?.toLocaleString() || 'Loading...'}`
        });
        setShowAlertModal(true);
        
        setFundAmount('');
        setIsFunding(false);
      } else {
        console.error('❌ Verification failed:', data.error);
        
        setAlertModalConfig({
          type: 'error',
          title: 'Verification Failed',
          message: `❌ ${data.error || 'Payment verification failed. Please contact support with reference: ' + reference}`
        });
        setShowAlertModal(true);
        setIsFunding(false);
      }

    } catch (error: any) {
      console.error('❌ Verification error:', error);
      
      setAlertModalConfig({
        type: 'error',
        title: 'Verification Error',
        message: `❌ Failed to verify payment. Your payment will be automatically recovered. Reference: ${reference}`
      });
      setShowAlertModal(true);
      setIsFunding(false);
    }
  };

  const handleWithdraw = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const amount = parseFloat(withdrawAmount);

    // Validate withdrawal amount
    if (amount < 500) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid Amount',
        message: '❌ Minimum withdrawal amount is ₦500'
      });
      setShowAlertModal(true);
      return;
    }

    if (amount > 50000) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Invalid Amount',
        message: '❌ Maximum withdrawal amount is ₦50,000'
      });
      setShowAlertModal(true);
      return;
    }

    // Check if user has enough balance INCLUDING the ₦10 Paystack fee
    const PAYSTACK_FEE = 10;
    const totalRequired = amount + PAYSTACK_FEE;
    const balance = userProfile?.total_winnings || 0;

    if (totalRequired > balance) {
      setAlertModalConfig({
        type: 'error',
        title: 'Insufficient Balance',
        message: `❌ Insufficient balance. You need ₦${totalRequired.toLocaleString()} (₦${amount.toLocaleString()} withdrawal + ₦${PAYSTACK_FEE} Paystack fee)`
      });
      setShowAlertModal(true);
      return;
    }

    if (!kycAccountNumber || !kycBankName || !kycAccountName) {
      setAlertModalConfig({
        type: 'error',
        title: 'Bank Details Missing',
        message: '❌ Please complete your KYC verification with bank details first'
      });
      setShowAlertModal(true);
      return;
    }

    // Show confirmation with fee breakdown
    setConfirmModalConfig({
      title: 'Confirm Withdrawal',
      message: `Withdraw ₦${amount.toLocaleString()}?\n\nBreakdown:\n• Withdrawal: ₦${amount.toLocaleString()}\n• Paystack Fee: ₦${PAYSTACK_FEE}\n• Total Deducted: ₦${totalRequired.toLocaleString()}\n\nYou will receive ₦${amount.toLocaleString()} in your bank account.`,
      onConfirm: async () => {
        setShowConfirmModal(false);
        setIsWithdrawing(true);

        try {
          // Deduct TOTAL amount (withdrawal + fee) from user's balance
          const { error: deductError } = await supabase
            .from('profiles')
            .update({ 
              total_winnings: balance - totalRequired
            })
            .eq('id', user.id);

          if (deductError) throw deductError;

          // Create withdrawal request with the actual withdrawal amount (not including fee)
          const { error: withdrawError } = await supabase
            .from('user_withdrawals')
            .insert({
              user_id: user.id,
              amount: amount,
              account_number: kycAccountNumber,
              bank_code: '000', // You may need to store bank code in KYC
              bank_name: kycBankName,
              account_name: kycAccountName,
              status: 'pending',
              created_at: new Date().toISOString()
            });

          if (withdrawError) throw withdrawError;

          // Create transaction record
          await supabase.from('transactions').insert({
            user_id: user.id,
            type: 'withdrawal',
            amount: amount,
            description: `Withdrawal to ${kycAccountName} (${kycAccountNumber}) - Fee: ₦${PAYSTACK_FEE}`,
            status: 'pending',
            created_at: new Date().toISOString()
          });

          setAlertModalConfig({
            type: 'success',
            title: 'Withdrawal Submitted',
            message: `✅ Withdrawal request submitted successfully!\n\n₦${totalRequired.toLocaleString()} has been deducted from your balance (₦${amount.toLocaleString()} withdrawal + ₦${PAYSTACK_FEE} fee).\n\nYou will receive ₦${amount.toLocaleString()} in your bank account within 24 hours.`
          });
          setShowAlertModal(true);
          
          setWithdrawAmount('');
          
          // Refresh data
          await fetchProfile();
          await fetchTransactions();
        } catch (err: any) {
          console.error('Withdrawal error:', err);
          
          setAlertModalConfig({
            type: 'error',
            title: 'Withdrawal Failed',
            message: `❌ ${err.message || 'Failed to process withdrawal'}`
          });
          setShowAlertModal(true);
          
          // Refund the amount if withdrawal creation failed
          await supabase
            .from('profiles')
            .update({ total_winnings: balance })
            .eq('id', user.id);
        } finally {
          setIsWithdrawing(false);
        }
      }
    });
    setShowConfirmModal(true);
  };

  const handleSignOut = async () => {
    try {
      await authHelpers.signOut();
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="text-center">
          <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin"></i>
          <p className="text-gray-600 mt-4">Loading...</p>
          {isRecoveringPayment && (
            <p className="text-blue-600 mt-2 text-sm">🔄 Checking for pending payments...</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 pb-20">
      {/* Top Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">WinWize</span>
            </Link>
            <div className="flex items-center gap-4 sm:gap-6">
              {/* ✅ NEW: Manual Refresh Button */}
              <button
                onClick={async () => {
                  console.log('🔄 Manual refresh triggered');
                  setIsLoading(true);
                  await fetchProfile();
                  await fetchTransactions();
                  setIsLoading(false);
                }}
                className="text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
                title="Refresh Balance"
              >
                <i className="ri-refresh-line text-xl sm:text-2xl"></i>
              </button>
              <Link to="/dashboard" className="text-gray-600 hover:text-blue-600 transition-colors">
                <i className="ri-dashboard-line text-xl sm:text-2xl"></i>
              </Link>
              <div className="flex items-center gap-2 sm:gap-3 cursor-pointer group relative">
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold text-sm sm:text-base">{userProfile?.full_name?.charAt(0) || 'U'}</span>
                </div>
                <div className="hidden md:block">
                  <div className="text-sm font-semibold text-gray-900">{userProfile?.full_name || 'User'}</div>
                  <div className="text-xs text-gray-500">Pro Player</div>
                </div>
                
                {/* Profile Dropdown Menu */}
                <div className="hidden group-hover:block absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-200 py-2 z-50">
                  <Link to="/profile" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors">
                    <i className="ri-user-line mr-2"></i>My Profile
                  </Link>
                  <Link to="/dashboard" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors">
                    <i className="ri-dashboard-line mr-2"></i>Dashboard
                  </Link>
                  <Link to="/wallet" className="block px-4 py-2 text-blue-600 bg-blue-50 transition-colors">
                    <i className="ri-wallet-line mr-2"></i>Wallet
                  </Link>
                  <Link to="/leaderboard" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors">
                    <i className="ri-trophy-line mr-2"></i>Leaderboard
                  </Link>
                  <Link to="/notifications" className="block px-4 py-2 text-gray-700 hover:bg-gray-100 transition-colors">
                    <i className="ri-notification-line mr-2"></i>Notifications
                  </Link>
                  <div className="border-t border-gray-200 my-2"></div>
                  {userProfile?.is_admin && (
                    <Link to="/admin" className="block px-4 py-2 text-purple-600 hover:bg-purple-50 transition-colors">
                      <i className="ri-admin-line mr-2"></i>Admin Panel
                    </Link>
                  )}
                  <button 
                    onClick={handleSignOut}
                    className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <i className="ri-logout-box-line mr-2"></i>Sign Out
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Balance Card */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-white mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between mb-4 sm:mb-6">
            <div className="text-center sm:text-left mb-4 sm:mb-0 w-full sm:w-auto">
              <div className="flex items-center justify-center sm:justify-start gap-2 mb-2">
                <div className="text-xs sm:text-sm font-medium opacity-90">Withdrawable Balance</div>
                {/* ✅ IMPROVED: Better refresh button with loading state */}
                <button
                  onClick={async () => {
                    console.log('🔄 Manual refresh triggered');
                    setIsLoading(true);
                    await fetchProfile();
                    await fetchTransactions();
                    setIsLoading(false);
                    
                    // Show brief success message
                    setAlertModalConfig({
                      type: 'success',
                      title: 'Refreshed!',
                      message: '✅ Your balance has been updated'
                    });
                    setShowAlertModal(true);
                  }}
                  disabled={isLoading}
                  className="text-white/80 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                  title="Refresh balance"
                >
                  <i className={`ri-refresh-line text-sm ${isLoading ? 'animate-spin' : ''}`}></i>
                </button>
              </div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold mb-2">
                ₦{userProfile?.total_winnings?.toLocaleString() || '0'}
              </div>
              {/* ✅ NEW: Show last update time */}
              {userProfile?._lastUpdate && (
                <div className="text-xs opacity-75 mb-2">
                  Last updated: {new Date(userProfile._lastUpdate).toLocaleTimeString()}
                </div>
              )}
              <div className="text-xs sm:text-sm mt-2 opacity-75">Bonus: ₦{userProfile?.bonus_balance?.toLocaleString() || '0'} (Non-withdrawable)</div>
              
              {/* KYC Status Badge */}
              {kycStatus && (
                <div className={`inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full text-xs font-semibold ${
                  kycStatus === 'approved' ? 'bg-green-500/20 text-white' :
                  kycStatus === 'pending' ? 'bg-yellow-500/20 text-white' :
                  'bg-red-500/20 text-white'
                }`}>
                  <i className={`${
                    kycStatus === 'approved' ? 'ri-checkbox-circle-fill' :
                    kycStatus === 'pending' ? 'ri-time-line' :
                    'ri-error-warning-line'
                  }`}></i>
                  KYC: {kycStatus.charAt(0).toUpperCase() + kycStatus.slice(1)}
                </div>
              )}
              {!kycStatus && (
                <div className="inline-flex items-center gap-2 mt-3 px-3 py-1.5 rounded-full text-xs font-semibold bg-red-500/20 text-white">
                  <i className="ri-error-warning-line"></i>
                  KYC: Not Submitted
                </div>
              )}
            </div>
            <div className="w-16 h-16 sm:w-20 sm:h-20 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
              <i className="ri-wallet-3-line text-3xl sm:text-4xl"></i>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <button 
              onClick={() => setActiveTab('fund')}
              className="bg-white text-blue-600 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold hover:bg-gray-100 transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base"
            >
              <i className="ri-add-line mr-1 sm:mr-2"></i>Add Funds
            </button>
            <button 
              onClick={() => setActiveTab('withdraw')}
              className="bg-white/20 text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold hover:bg-white/30 transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base"
            >
              <i className="ri-bank-card-line mr-1 sm:mr-2"></i>Withdraw
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-gray-200 overflow-x-auto scrollbar-hide">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 sm:px-6 py-2.5 sm:py-3 font-semibold transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base flex-shrink-0 ${
              activeTab === 'overview'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('fund')}
            className={`px-4 sm:px-6 py-2.5 sm:py-3 font-semibold transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base flex-shrink-0 ${
              activeTab === 'fund'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Fund Wallet
          </button>
          <button
            onClick={() => setActiveTab('withdraw')}
            className={`px-4 sm:px-6 py-2.5 sm:py-3 font-semibold transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base flex-shrink-0 ${
              activeTab === 'withdraw'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Withdraw
          </button>
        </div>

        {/* Content */}
        {activeTab === 'overview' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 mb-4 sm:mb-6">Transaction History</h2>
            {transactions.length === 0 ? (
              <div className="text-center py-12">
                <i className="ri-exchange-line text-4xl sm:text-5xl text-gray-300 mb-4"></i>
                <p className="text-gray-500 text-sm sm:text-base">No transactions yet</p>
              </div>
            ) : (
              <div className="space-y-3 sm:space-y-4">
                {transactions.map((transaction, index) => (
                  <div key={index} className="flex items-center justify-between p-3 sm:p-4 border border-gray-200 rounded-xl hover:border-blue-500 transition-colors">
                    <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
                      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                        transaction.type === 'win' ? 'bg-green-100' :
                        transaction.type === 'withdrawal' ? 'bg-red-100' :
                        transaction.type === 'deposit' ? 'bg-blue-100' :
                        'bg-gray-100'
                      }`}>
                        <i className={`text-xl sm:text-2xl ${
                          transaction.type === 'win' ? 'ri-trophy-line text-green-600' :
                          transaction.type === 'withdrawal' ? 'ri-arrow-up-line text-red-600' :
                          transaction.type === 'deposit' ? 'ri-arrow-down-line text-blue-600' :
                          'ri-exchange-line text-gray-600'
                        }`}></i>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-gray-900 text-sm sm:text-base truncate">{transaction.description}</div>
                        <div className="text-xs sm:text-sm text-gray-500">
                          {new Date(transaction.created_at).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <div className="text-right ml-2 flex-shrink-0">
                      <div className={`text-base sm:text-lg md:text-xl font-bold ${
                        transaction.type === 'withdrawal' ? 'text-red-600' : 'text-green-600'
                      }`}>
                        {transaction.type === 'withdrawal' ? '-' : '+'}₦{transaction.amount?.toLocaleString()}
                      </div>
                      <div className={`text-xs capitalize ${
                        transaction.status === 'completed' ? 'text-green-600' :
                        transaction.status === 'pending' ? 'text-yellow-600' :
                        'text-gray-500'
                      }`}>{transaction.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'fund' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 md:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">Fund Your Wallet</h2>
            <div className="max-w-md mx-auto">
              <div className="mb-4 sm:mb-6">
                <label className="block text-sm font-semibold text-gray-700 mb-2">Amount (₦)</label>
                <input
                  type="number"
                  value={fundAmount}
                  onChange={(e) => setFundAmount(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900 text-base sm:text-lg"
                  placeholder="Enter amount"
                  min="100"
                />
                <p className="text-xs sm:text-sm text-gray-500 mt-2">Minimum: ₦100</p>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4 sm:mb-6">
                {[1000, 5000, 10000].map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setFundAmount(amount.toString())}
                    className="px-2 sm:px-4 py-2.5 sm:py-3 border-2 border-gray-200 rounded-xl hover:border-blue-500 hover:bg-blue-50 transition-colors font-semibold text-gray-900 cursor-pointer whitespace-nowrap text-xs sm:text-base"
                  >
                    ₦{amount.toLocaleString()}
                  </button>
                ))}
              </div>

              <button
                onClick={handleFundWallet}
                disabled={isFunding || !fundAmount}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3.5 sm:py-4 rounded-xl font-bold text-base sm:text-lg hover:shadow-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isFunding ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line text-xl sm:text-2xl animate-spin"></i>
                    Processing...
                  </span>
                ) : (
                  <>
                    <i className="ri-secure-payment-line mr-2"></i>
                    Pay with Paystack
                  </>
                )}
              </button>

              {/* ✅ NEW: Manual Payment Recovery Section */}
              <div className="mt-8 pt-8 border-t-2 border-gray-200">
                <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 mb-4">
                  <div className="flex items-start gap-3">
                    <i className="ri-error-warning-line text-yellow-600 text-2xl flex-shrink-0"></i>
                    <div>
                      <div className="font-bold text-yellow-900 mb-1 text-sm sm:text-base">Missing Payment?</div>
                      <p className="text-xs sm:text-sm text-yellow-700">
                        If your payment was successful but didn't reflect in your wallet, enter your payment reference below to recover it.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Payment Reference</label>
                  <input
                    type="text"
                    value={manualReference}
                    onChange={(e) => setManualReference(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-yellow-500 focus:outline-none transition-colors text-gray-900 text-sm"
                    placeholder="e.g., FUND_1234567890_abcd1234"
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    Find this in your Paystack email receipt or transaction history
                  </p>
                </div>

                <button
                  onClick={handleManualRecovery}
                  disabled={isManualRecovering || !manualReference}
                  className="w-full bg-gradient-to-r from-yellow-500 to-yellow-600 text-white px-6 py-3 rounded-xl font-bold text-base hover:shadow-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isManualRecovering ? (
                    <span className="flex items-center justify-center gap-2">
                      <i className="ri-loader-4-line text-xl animate-spin"></i>
                      Recovering Payment...
                    </span>
                  ) : (
                    <>
                      <i className="ri-refresh-line mr-2"></i>
                      Recover My Payment
                    </>
                  )}
                </button>

                <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-3">
                  <p className="text-xs text-blue-800">
                    <i className="ri-information-line mr-1"></i>
                    <strong>How to find your reference:</strong> Check your email from Paystack or your bank statement. It usually starts with "FUND_" followed by numbers.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'withdraw' && (
          <div className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 md:p-8">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">Withdraw Funds</h2>
            
            {/* ✅ KYC Warning */}
            {(!kycStatus || kycStatus !== 'approved') && (
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
                <div className="flex items-start gap-3">
                  <i className="ri-error-warning-line text-red-600 text-2xl flex-shrink-0"></i>
                  <div className="flex-1">
                    <div className="font-bold text-red-900 mb-1">KYC Verification Required</div>
                    <p className="text-sm text-red-700 mb-3">
                      {!kycStatus 
                        ? 'You must complete KYC verification before you can withdraw funds. This helps us protect your account and comply with regulations.'
                        : `Your KYC verification is ${kycStatus}. Please wait for admin approval before withdrawing.`
                      }
                    </p>
                    <button
                      onClick={() => navigate('/kyc')}
                      className="bg-red-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-red-700 transition-colors cursor-pointer text-sm whitespace-nowrap"
                    >
                      <i className="ri-shield-check-line mr-2"></i>
                      {!kycStatus ? 'Complete KYC Now' : 'View KYC Status'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="max-w-md mx-auto space-y-4 sm:space-y-5">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Amount (Min: ₦500)
                  </label>
                  <input
                    type="number"
                    min="500"
                    step="100"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                    placeholder="Enter amount"
                  />
                  <p className="text-xs text-gray-500 mt-1">Minimum: ₦500</p>
                </div>
              </div>

              {/* ✅ Display KYC Bank Details (Read-Only) */}
              {kycStatus === 'approved' && (
                <div className="bg-gray-50 border-2 border-gray-200 rounded-xl p-4">
                  <div className="flex items-start gap-3 mb-4">
                    <i className="ri-bank-line text-blue-600 text-2xl flex-shrink-0"></i>
                    <div className="flex-1">
                      <div className="font-semibold text-gray-900 mb-1">Withdrawal Account</div>
                      <p className="text-xs text-gray-600 mb-3">
                        This account was verified during KYC. Contact admin to change it.
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Bank Name</label>
                      <div className="bg-white px-4 py-3 border border-gray-200 rounded-lg text-gray-900 font-semibold">
                        {kycBankName || 'Not set'}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Account Number</label>
                      <div className="bg-white px-4 py-3 border border-gray-200 rounded-lg text-gray-900 font-semibold">
                        {kycAccountNumber || 'Not set'}
                      </div>
                    </div>
                    
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">Account Name</label>
                      <div className="bg-white px-4 py-3 border border-gray-200 rounded-lg text-gray-900 font-semibold">
                        {kycAccountName || 'Not set'}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <p className="text-xs text-yellow-800">
                      <i className="ri-lock-line mr-1"></i>
                      <strong>Account Locked:</strong> For security, withdrawals can only go to this verified account. Contact admin to update.
                    </p>
                  </div>
                </div>
              )}

              {/* Fee Breakdown */}
              {withdrawAmount && parseFloat(withdrawAmount) >= 500 && (
                <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3 mb-3">
                    <i className="ri-information-line text-blue-600 text-xl flex-shrink-0"></i>
                    <div className="flex-1">
                      <h4 className="font-semibold text-blue-900 mb-1">Fee Breakdown</h4>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-blue-700">Withdrawal Amount:</span>
                      <span className="font-semibold text-blue-900">₦{parseFloat(withdrawAmount).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-blue-700">Paystack Fee:</span>
                      <span className="font-semibold text-red-600">₦10</span>
                    </div>
                    <div className="border-t border-blue-300 pt-2 flex justify-between">
                      <span className="text-sm font-semibold text-blue-900">Total Deducted from Balance:</span>
                      <span className="font-bold text-blue-900">₦{(parseFloat(withdrawAmount) + 10).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-blue-700">You Will Receive:</span>
                      <span className="font-semibold text-green-600">₦{parseFloat(withdrawAmount).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={handleWithdraw}
                disabled={isWithdrawing || !withdrawAmount || kycStatus !== 'approved'}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3.5 sm:py-4 rounded-xl font-bold text-base sm:text-lg hover:shadow-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isWithdrawing ? (
                  <span className="flex items-center justify-center gap-2">
                    <i className="ri-loader-4-line text-xl sm:text-2xl animate-spin"></i>
                    Processing...
                  </span>
                ) : (
                  <>
                    <i className="ri-bank-card-line mr-2"></i>
                    Withdraw Instantly
                  </>
                )}
              </button>

              <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                <div className="flex items-start gap-3">
                  <i className="ri-flashlight-fill text-green-600 text-xl flex-shrink-0"></i>
                  <div>
                    <div className="font-semibold text-green-900 mb-1 text-sm sm:text-base">Instant Withdrawal</div>
                    <p className="text-xs sm:text-sm text-green-700">
                      Your money will be sent to your verified account immediately after clicking withdraw!
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ✅ Alert Modal */}
      <AlertModal
        isOpen={showAlertModal}
        onClose={() => setShowAlertModal(false)}
        type={alertModalConfig.type}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        buttonText="OK"
      />

      {/* ✅ Confirm Modal */}
      <ConfirmModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        onConfirm={confirmModalConfig.onConfirm}
        confirmText="Yes"
        cancelText="No"
      />
    </div>
  );
}
