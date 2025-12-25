import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { authHelpers, supabase } from '../../lib/supabase';
import { AlertModal, ConfirmModal } from '../../components/Modal';

declare global {
  interface Window {
    PaystackPop: any;
  }
}

interface Lifeline {
  id: string;
  name: string;
  description: string;
  icon: string;
  price: number;
  color: string;
  owned: number;
}

export default function LifelinesPage() {
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [userLifelines, setUserLifelines] = useState<any[]>([]);

  // ✅ ADD: Modal states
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
  const [selectedLifelineForPurchase, setSelectedLifelineForPurchase] = useState<Lifeline | null>(null);

  // ✅ FIX: Load lifeline prices from database
  const [lifelines, setLifelines] = useState<Lifeline[]>([
    {
      id: 'fifty_fifty',
      name: '50:50',
      description: 'Remove two incorrect answers',
      icon: 'ri-delete-bin-line',
      price: 500,
      color: 'bg-purple-500',
      owned: 0
    },
    {
      id: 'extra_time',
      name: 'Extra Time',
      description: 'Add extra seconds to timer',
      icon: 'ri-time-line',
      price: 400,
      color: 'bg-orange-500',
      owned: 0
    },
    {
      id: 'hint',
      name: 'Hint',
      description: 'Get a helpful hint',
      icon: 'ri-lightbulb-line',
      price: 600,
      color: 'bg-green-500',
      owned: 0
    },
    {
      id: 'skip',
      name: 'Skip Question',
      description: 'Skip current question',
      icon: 'ri-skip-forward-line',
      price: 300,
      color: 'bg-red-500',
      owned: 0
    }
  ]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const user = await authHelpers.getCurrentUser();
        if (!user) {
          navigate('/login');
          return;
        }
        const profile = await authHelpers.getProfile(user.id);
        setUserProfile(profile);
        
        // ✅ FIX: Load lifeline prices from database
        await loadLifelinePrices();
        
        // Load user lifelines from database
        await loadUserLifelines(user.id);
      } catch (error) {
        console.error('Profile load error:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadProfile();
  }, [navigate]);

  // ✅ NEW: Load lifeline prices from admin_settings
  const loadLifelinePrices = async () => {
    try {
      console.log('🔍 LOADING LIFELINE PRICES FROM DATABASE FOR LIFELINES PAGE...');
      
      // Load individual price settings
      const { data: priceSettings, error: priceError } = await supabase
        .from('admin_settings')
        .select('setting_key, setting_value')
        .in('setting_key', [
          'lifeline_fifty_fifty_price',
          'lifeline_extra_time_price',
          'lifeline_extra_time_bonus',
          'lifeline_hint_price',
          'lifeline_skip_price'
        ]);

      if (priceError) {
        console.error('❌ ERROR LOADING LIFELINE PRICES:', priceError);
        console.log('⚠️ USING DEFAULT PRICES');
        return;
      }

      if (priceSettings && priceSettings.length > 0) {
        console.log('✅ LIFELINE PRICE SETTINGS LOADED FROM DATABASE:');
        console.log(JSON.stringify(priceSettings, null, 2));

        // Create a map of prices
        const priceMap: any = {};
        priceSettings.forEach(setting => {
          priceMap[setting.setting_key] = setting.setting_value;
        });

        // ✅ Update lifeline prices from database
        setLifelines(prevLifelines => prevLifelines.map(lifeline => {
          let updatedPrice = lifeline.price;
          let updatedDescription = lifeline.description;

          console.log(`\n📊 Processing ${lifeline.name}:`);
          console.log(`   Current Price: ₦${lifeline.price}`);

          // Map lifeline IDs to setting keys
          if (lifeline.id === 'fifty_fifty' && priceMap['lifeline_fifty_fifty_price']) {
            updatedPrice = Number(priceMap['lifeline_fifty_fifty_price']);
            console.log(`   ✅ New Price from DB: ₦${updatedPrice}`);
          } else if (lifeline.id === 'extra_time') {
            if (priceMap['lifeline_extra_time_price']) {
              updatedPrice = Number(priceMap['lifeline_extra_time_price']);
              console.log(`   ✅ New Price from DB: ₦${updatedPrice}`);
            }
            if (priceMap['lifeline_extra_time_bonus']) {
              const timeBonus = Number(priceMap['lifeline_extra_time_bonus']);
              updatedDescription = `Add ${timeBonus} extra seconds to timer`;
              console.log(`   ✅ Time Bonus from DB: +${timeBonus}s`);
              console.log(`   ✅ Updated Description: "${updatedDescription}"`);
            }
          } else if (lifeline.id === 'hint' && priceMap['lifeline_hint_price']) {
            updatedPrice = Number(priceMap['lifeline_hint_price']);
            console.log(`   ✅ New Price from DB: ₦${updatedPrice}`);
          } else if (lifeline.id === 'skip' && priceMap['lifeline_skip_price']) {
            updatedPrice = Number(priceMap['lifeline_skip_price']);
            console.log(`   ✅ New Price from DB: ₦${updatedPrice}`);
          } else {
            console.log(`   ⚠️ No price found in database, keeping default ₦${lifeline.price}`);
          }

          return {
            ...lifeline,
            price: updatedPrice,
            description: updatedDescription
          };
        }));

        console.log('\n✅✅✅ ALL LIFELINE PRICES UPDATED FROM DATABASE ON LIFELINES PAGE!');
      } else {
        console.log('⚠️ NO LIFELINE PRICES FOUND IN DATABASE, USING DEFAULTS');
      }
    } catch (error) {
      console.error('❌ EXCEPTION LOADING LIFELINE PRICES:', error);
      console.log('⚠️ USING DEFAULT PRICES');
    }
  };

  const loadUserLifelines = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId);

      if (!error && data) {
        setUserLifelines(data);
      }
    } catch (error) {
      console.error('Error loading lifelines:', error);
    }
  };

  const getOwnedCount = (lifelineId: string) => {
    const lifeline = userLifelines.find(l => l.lifeline_type === lifelineId);
    return lifeline?.quantity || 0;
  };

  const handlePurchase = async (lifeline: Lifeline) => {
    const user = await authHelpers.getCurrentUser();
    if (!user) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Login Required',
        message: 'Please login to purchase lifelines'
      });
      setShowAlertModal(true);
      return;
    }

    // Check if user has sufficient balance
    const balance = userProfile?.total_winnings || 0;
    if (balance < lifeline.price) {
      setConfirmModalConfig({
        title: 'Insufficient Balance',
        message: `You need ₦${lifeline.price} but have ₦${balance}. Would you like to add funds?`,
        onConfirm: () => {
          setShowConfirmModal(false);
          navigate('/wallet?tab=fund');
        }
      });
      setShowConfirmModal(true);
      return;
    }

    // ✅ FIX: Show confirmation with clear pricing
    setSelectedLifelineForPurchase(lifeline);
    setConfirmModalConfig({
      title: 'Confirm Purchase',
      message: `Purchase ${lifeline.name} for ₦${lifeline.price}?\n\nYour balance: ₦${balance}\nAfter purchase: ₦${balance - lifeline.price}`,
      onConfirm: () => {
        setShowConfirmModal(false);
        processPurchase(lifeline);
      }
    });
    setShowConfirmModal(true);
  };

  const processPurchase = async (lifeline: Lifeline) => {
    const user = await authHelpers.getCurrentUser();
    if (!user) return;

    const balance = userProfile?.total_winnings || 0;
    setIsPurchasing(true);

    try {
      // Deduct from user balance
      const newBalance = balance - lifeline.price;
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ total_winnings: newBalance })
        .eq('id', user.id);

      if (updateError) throw updateError;

      // Add lifeline to user inventory
      const existingLifeline = userLifelines.find(l => l.lifeline_type === lifeline.id);
      
      if (existingLifeline) {
        // Update quantity
        const { error: lifelineError } = await supabase
          .from('user_lifelines')
          .update({ quantity: existingLifeline.quantity + 1 })
          .eq('id', existingLifeline.id);

        if (lifelineError) throw lifelineError;
      } else {
        // Insert new lifeline
        const { error: lifelineError } = await supabase
          .from('user_lifelines')
          .insert({
            user_id: user.id,
            lifeline_type: lifeline.id,
            quantity: 1
          });

        if (lifelineError) throw lifelineError;
      }

      // Record transaction
      await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          type: 'lifeline_purchase',
          amount: -lifeline.price,
          description: `Purchased ${lifeline.name}`,
          status: 'completed'
        });

      setAlertModalConfig({
        type: 'success',
        title: 'Purchase Successful',
        message: `✅ ${lifeline.name} purchased successfully!\n\nNew balance: ₦${newBalance.toLocaleString()}`
      });
      setShowAlertModal(true);
      
      // Reload data
      const updatedProfile = await authHelpers.getProfile(user.id);
      setUserProfile(updatedProfile);
      await loadUserLifelines(user.id);
    } catch (error) {
      console.error('Purchase error:', error);
      setAlertModalConfig({
        type: 'error',
        title: 'Purchase Failed',
        message: '❌ Failed to complete purchase. Please try again.'
      });
      setShowAlertModal(true);
    } finally {
      setIsPurchasing(false);
    }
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
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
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
            <div className="flex items-center gap-3 sm:gap-6">
              <Link to="/dashboard" className="text-gray-600 hover:text-blue-600 transition-colors">
                <i className="ri-dashboard-line text-xl sm:text-2xl"></i>
              </Link>
              <div className="flex items-center gap-2 sm:gap-3 cursor-pointer group relative">
                <div 
                  onClick={() => navigate('/profile')}
                  className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <span className="text-white font-bold text-sm">{userProfile?.full_name?.charAt(0) || 'U'}</span>
                </div>
                <div className="hidden md:block">
                  <div className="text-sm font-semibold text-gray-900">{userProfile?.full_name || 'User'}</div>
                  <div className="text-xs text-gray-500">Pro Player</div>
                </div>
                
                <div className="hidden group-hover:block absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-200 py-2 z-50">
                  <Link to="/dashboard" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 transition-colors">
                    <i className="ri-dashboard-line mr-2"></i>Dashboard
                  </Link>
                  <Link to="/wallet" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 transition-colors">
                    <i className="ri-wallet-line mr-2"></i>Wallet
                  </Link>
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
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">Lifelines Store</h1>
          <p className="text-sm sm:text-base text-gray-600">Purchase lifelines to help you win more games. Each lifeline can be used once per game.</p>
        </div>

        {/* Balance Card */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-4 sm:p-6 text-white mb-6 sm:mb-8">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs sm:text-sm font-medium mb-1 opacity-90">Your Balance</div>
              <div className="text-2xl sm:text-3xl font-bold">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</div>
            </div>
            <Link to="/wallet?tab=fund" className="bg-white text-blue-600 px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold hover:bg-gray-100 transition-colors whitespace-nowrap text-sm sm:text-base">
              <i className="ri-add-line mr-1 sm:mr-2"></i>Add Funds
            </Link>
          </div>
        </div>

        {/* Lifelines Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {lifelines.map((lifeline) => {
            const ownedCount = getOwnedCount(lifeline.id);
            return (
              <div key={lifeline.id} className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 hover:shadow-xl transition-all">
                <div className="flex items-start justify-between mb-4">
                  <div className={`w-12 h-12 sm:w-14 sm:h-14 ${lifeline.color} rounded-xl flex items-center justify-center`}>
                    <i className={`${lifeline.icon} text-2xl sm:text-3xl text-white`}></i>
                  </div>
                  {ownedCount > 0 && (
                    <span className="bg-green-100 text-green-600 px-2 sm:px-3 py-1 rounded-full text-xs font-bold">
                      Owned: {ownedCount}
                    </span>
                  )}
                </div>
                
                <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">{lifeline.name}</h3>
                <p className="text-gray-600 text-xs sm:text-sm mb-4">{lifeline.description}</p>
                
                <div className="flex items-center justify-between mb-4">
                  <div className="text-xl sm:text-2xl font-bold text-gray-900">₦{lifeline.price}</div>
                </div>

                <button
                  onClick={() => handlePurchase(lifeline)}
                  disabled={isPurchasing}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 py-2.5 sm:py-3 rounded-xl font-semibold hover:shadow-lg transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 text-sm sm:text-base"
                >
                  {isPurchasing ? (
                    <span className="flex items-center justify-center gap-2">
                      <i className="ri-loader-4-line animate-spin"></i>
                      Processing...
                    </span>
                  ) : (
                    <>
                      <i className="ri-shopping-cart-line mr-2"></i>
                      Buy Now
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Info Section */}
        <div className="mt-8 sm:mt-12 bg-white rounded-2xl border border-gray-200 p-6 sm:p-8">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">How Lifelines Work</h2>
          <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
            <div className="flex gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="ri-shopping-bag-line text-xl sm:text-2xl text-blue-600"></i>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm sm:text-base">Purchase Lifelines</h3>
                <p className="text-gray-600 text-xs sm:text-sm">Buy lifelines using your wallet balance. Each lifeline is limited to 1 use per game.</p>
              </div>
            </div>

            <div className="flex gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="ri-gamepad-line text-xl sm:text-2xl text-green-600"></i>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm sm:text-base">Use During Games</h3>
                <p className="text-gray-600 text-xs sm:text-sm">Activate lifelines during quiz games to help you answer difficult questions</p>
              </div>
            </div>

            <div className="flex gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="ri-stack-line text-xl sm:text-2xl text-purple-600"></i>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm sm:text-base">Limited Usage</h3>
                <p className="text-gray-600 text-xs sm:text-sm">Each lifeline can only be used once per game to maintain fair gameplay</p>
              </div>
            </div>

            <div className="flex gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="ri-trophy-line text-xl sm:text-2xl text-orange-600"></i>
              </div>
              <div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm sm:text-base">Win More</h3>
                <p className="text-gray-600 text-xs sm:text-sm">Lifelines increase your chances of winning and earning bigger prizes</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ✅ ADD: Alert Modal */}
      <AlertModal
        isOpen={showAlertModal}
        onClose={() => setShowAlertModal(false)}
        type={alertModalConfig.type}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        buttonText="OK"
      />

      {/* ✅ ADD: Confirm Modal */}
      <ConfirmModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title={confirmModalConfig.title}
        message={confirmModalConfig.message}
        onConfirm={confirmModalConfig.onConfirm}
        confirmText="Confirm"
        cancelText="Cancel"
      />
    </div>
  );
}
