import { useState, useEffect } from 'react';
import { supabase, authHelpers } from '../lib/supabase';

interface LifelinePurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string | null;
  userBalance: number;
  gameType: 'trivia' | 'word_puzzle';
  onPurchaseSuccess: () => void;
}

interface UserLifeline {
  lifeline_type: string;
  quantity: number;
}

interface LifelineOption {
  id: string;
  name: string;
  description: string;
  icon: string;
  price: number;
  color: string;
}

export default function LifelinePurchaseModal({
  isOpen,
  onClose,
  userId,
  userBalance,
  gameType = 'trivia',
  onPurchaseSuccess
}: LifelinePurchaseModalProps) {
  const [userLifelines, setUserLifelines] = useState<UserLifeline[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasingLifeline, setPurchasingLifeline] = useState<string | null>(null); // ✅ FIX: Track which lifeline is being purchased
  const [lifelinePrices, setLifelinePrices] = useState<Record<string, number>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false); // ✅ ADD: Success modal state
  const [successMessage, setSuccessMessage] = useState(''); // ✅ ADD: Success message

  // Define lifeline options based on game type
  const triviaLifelines: LifelineOption[] = [
    {
      id: 'fifty_fifty',
      name: '50:50',
      description: 'Remove 2 wrong answers',
      icon: 'ri-delete-bin-line',
      price: 50,
      color: 'from-purple-500 to-purple-600'
    },
    {
      id: 'skip_question',
      name: 'Skip Question',
      description: 'Skip to next question',
      icon: 'ri-skip-forward-line',
      price: 30,
      color: 'from-blue-500 to-blue-600'
    },
    {
      id: 'extra_time',
      name: 'Extra Time',
      description: 'Add 15 seconds',
      icon: 'ri-time-line',
      price: 40,
      color: 'from-orange-500 to-orange-600'
    },
    {
      id: 'hint',
      name: 'Hint',
      description: 'Get a helpful hint',
      icon: 'ri-lightbulb-line',
      price: 35,
      color: 'from-yellow-500 to-yellow-600'
    }
  ];

  const wordPuzzleLifelines: LifelineOption[] = [
    {
      id: 'hint',
      name: 'Hint',
      description: 'Reveal a helpful clue',
      icon: 'ri-lightbulb-line',
      price: 600,
      color: 'from-emerald-500 to-emerald-600'
    },
    {
      id: 'extra_time',
      name: 'Extra Time',
      description: 'Add 5 seconds',
      icon: 'ri-time-line',
      price: 400,
      color: 'from-teal-500 to-teal-600'
    },
    {
      id: 'skip',
      name: 'Skip Question',
      description: 'Skip to next puzzle',
      icon: 'ri-skip-forward-line',
      price: 300,
      color: 'from-cyan-500 to-cyan-600'
    }
  ];

  const lifelines = gameType === 'trivia' ? triviaLifelines : wordPuzzleLifelines;

  const availableLifelines = gameType === 'word_puzzle' 
    ? [
        { 
          id: 'hint', 
          name: 'Hint', 
          description: 'Reveal a helpful clue', 
          icon: 'ri-lightbulb-line', 
          price: 50,
          color: 'from-yellow-500 to-amber-500'
        },
        { 
          id: 'skip', 
          name: 'Skip Question', 
          description: 'Skip to next question', 
          icon: 'ri-skip-forward-line', 
          price: 100,
          color: 'from-purple-500 to-purple-600'
        },
        { 
          id: 'extra_time', 
          name: 'Extra Time', 
          description: 'Add 10 seconds', 
          icon: 'ri-time-line', 
          price: 75,
          color: 'from-orange-500 to-orange-600'
        }
      ]
    : [
        { 
          id: 'fifty_fifty', 
          name: '50:50', 
          description: 'Remove 2 wrong answers', 
          icon: 'ri-contrast-2-line', 
          price: 100,
          color: 'from-purple-500 to-purple-600'
        },
        { 
          id: 'hint', 
          name: 'Hint', 
          description: 'Reveal a helpful clue', 
          icon: 'ri-lightbulb-line', 
          price: 50,
          color: 'from-yellow-500 to-amber-500'
        },
        { 
          id: 'skip', 
          name: 'Skip Question', 
          description: 'Skip to next question', 
          icon: 'ri-skip-forward-line', 
          price: 100,
          color: 'from-blue-500 to-blue-600'
        },
        { 
          id: 'extra_time', 
          name: 'Extra Time', 
          description: 'Add 10 seconds', 
          icon: 'ri-time-line', 
          price: 75,
          color: 'from-orange-500 to-orange-600'
        }
      ];

  useEffect(() => {
    if (isOpen && userId) {
      loadUserLifelines();
      loadLifelinePrices();
    }
  }, [isOpen, userId]);

  const loadLifelinePrices = async () => {
    try {
      console.log('🔍 LOADING LIFELINE PRICES FROM DATABASE...');
      console.log('   Game Type:', gameType);
      
      const { data, error } = await supabase
        .from('admin_settings')
        .select('setting_key, setting_value')
        .in('setting_key', [
          'lifeline_fifty_fifty_price',
          'lifeline_skip_price',
          'lifeline_skip_question_price',
          'lifeline_extra_time_price',
          'lifeline_hint_price'
        ]);

      if (!error && data) {
        console.log('✅ LIFELINE PRICES LOADED FROM DATABASE:', data);
        const prices: Record<string, number> = {};
        data.forEach((setting: any) => {
          const lifelineId = setting.setting_key
            .replace('lifeline_', '')
            .replace('_price', '');
          prices[lifelineId] = parseInt(setting.setting_value);
          console.log(`   ${lifelineId}: ₦${setting.setting_value}`);
        });
        
        setLifelinePrices(prices);
        console.log('✅✅✅ LIFELINE PRICES SET:', prices);
      } else {
        console.log('⚠️ NO PRICES FOUND, USING DEFAULTS');
      }
    } catch (error) {
      console.error('❌ Error loading lifeline prices:', error);
    }
  };

  const loadUserLifelines = async () => {
    if (!userId) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('lifeline_type, quantity')
        .eq('user_id', userId);

      if (error) throw error;

      setUserLifelines(data || []);
    } catch (error) {
      console.error('Error loading user lifelines:', error);
    } finally {
      setLoading(false);
    }
  };

  const getUserLifelineCount = (lifelineType: string): number => {
    const lifeline = userLifelines.find(l => l.lifeline_type === lifelineType);
    return lifeline?.quantity || 0;
  };

  const handlePurchase = async (lifelineId: string, price: number) => {
    if (!userId) {
      setError('Please log in to purchase lifelines');
      return;
    }

    if (userBalance < price) {
      setError('Insufficient balance. Please add funds to your wallet.');
      return;
    }

    try {
      setPurchasingLifeline(lifelineId); // ✅ FIX: Set specific lifeline as purchasing
      setError(null);
      setSuccess(null);

      console.log('💰 ========================================');
      console.log('💰 PURCHASING LIFELINE');
      console.log('💰 ========================================');
      console.log('User ID:', userId);
      console.log('Lifeline ID:', lifelineId);
      console.log('Price:', price);
      console.log('Current Balance:', userBalance);

      // ✅ CRITICAL FIX: Normalize lifeline type names
      let normalizedLifelineType = lifelineId;
      
      // Normalize skip_question to skip
      if (lifelineId === 'skip_question') {
        normalizedLifelineType = 'skip';
      }
      
      console.log('Normalized Lifeline Type:', normalizedLifelineType);

      // 1. Check if user already has this lifeline
      const { data: existingLifeline, error: checkError } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId)
        .eq('lifeline_type', normalizedLifelineType)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('❌ Error checking existing lifeline:', checkError);
        throw checkError;
      }

      console.log('Existing lifeline:', existingLifeline);

      // 2. Update or insert lifeline
      if (existingLifeline) {
        // Update existing
        const newQuantity = (existingLifeline.quantity || 0) + 1;
        console.log('Updating existing lifeline, new quantity:', newQuantity);

        const { error: updateError } = await supabase
          .from('user_lifelines')
          .update({ 
            quantity: newQuantity,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', userId)
          .eq('lifeline_type', normalizedLifelineType);

        if (updateError) {
          console.error('❌ Error updating lifeline:', updateError);
          throw updateError;
        }

        console.log('✅ Lifeline updated successfully');
      } else {
        // Insert new
        console.log('Inserting new lifeline with quantity: 1');

        const { error: insertError } = await supabase
          .from('user_lifelines')
          .insert({
            user_id: userId,
            lifeline_type: normalizedLifelineType,
            quantity: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });

        if (insertError) {
          console.error('❌ Error inserting lifeline:', insertError);
          throw insertError;
        }

        console.log('✅ Lifeline inserted successfully');
      }

      // 3. Deduct from user balance
      const newBalance = userBalance - price;
      console.log('Deducting from balance, new balance:', newBalance);

      const { error: balanceError } = await supabase
        .from('profiles')
        .update({ 
          total_winnings: newBalance,
          wallet_balance: newBalance
        })
        .eq('id', userId);

      if (balanceError) {
        console.error('❌ Error updating balance:', balanceError);
        throw balanceError;
      }

      console.log('✅ Balance updated successfully');

      // 4. Record transaction
      const lifelineName = availableLifelines.find(l => l.id === lifelineId)?.name || lifelineId;
      
      const { error: transactionError } = await supabase
        .from('transactions')
        .insert({
          user_id: userId,
          type: 'lifeline_purchase',
          amount: -price,
          status: 'completed',
          description: `Purchased ${lifelineName} lifeline`,
          reference: `lifeline_${normalizedLifelineType}_${Date.now()}`,
          created_at: new Date().toISOString()
        });

      if (transactionError) {
        console.error('⚠️ Error recording transaction:', transactionError);
      }

      console.log('✅ ========================================');
      console.log('✅ PURCHASE COMPLETE!');
      console.log('✅ ========================================');

      // ✅ FIX: Show success modal instead of just setting success message
      setSuccessMessage(`${lifelineName} purchased successfully! 🎉`);
      setShowSuccessModal(true);
      
      // Reload user lifelines to show updated count
      await loadUserLifelines();
      
      // Call success callback to refresh parent component
      if (onPurchaseSuccess) {
        onPurchaseSuccess();
      }

    } catch (error: any) {
      console.error('❌ ========================================');
      console.error('❌ PURCHASE FAILED!');
      console.error('❌ ========================================');
      console.error('Error:', error);
      setError(error.message || 'Failed to purchase lifeline. Please try again.');
    } finally {
      setPurchasingLifeline(null); // ✅ FIX: Clear purchasing state
    }
  };

  // ✅ ADD: Close success modal handler
  const handleCloseSuccessModal = () => {
    setShowSuccessModal(false);
    setSuccessMessage('');
  };

  if (!isOpen) return null;

  return (
    <>
      {/* ✅ ADD: Success Confirmation Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full animate-bounce">
            <div className="text-center">
              <div className="w-20 h-20 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <i className="ri-check-line text-4xl text-white"></i>
              </div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Purchase Successful!</h2>
              <p className="text-gray-600 mb-6 text-lg">{successMessage}</p>
              <button
                onClick={handleCloseSuccessModal}
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-8 py-4 rounded-2xl font-bold text-xl hover:shadow-2xl hover:scale-105 transition-all cursor-pointer whitespace-nowrap"
              >
                <i className="ri-check-line mr-2"></i>
                Got it!
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className={`bg-gradient-to-r ${gameType === 'trivia' ? 'from-purple-600 to-pink-600' : 'from-emerald-500 to-teal-500'} p-6 text-white sticky top-0 z-10`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">Buy Lifelines</h2>
                <p className="text-white/90 mt-1">Your Balance: ₦{userBalance.toLocaleString()}</p>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center bg-white/20 hover:bg-white/30 rounded-full transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-close-line text-2xl"></i>
              </button>
            </div>
          </div>

          {/* ✅ ADD: Error message display */}
          {error && (
            <div className="mx-6 mt-6 bg-red-50 border-2 border-red-300 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <i className="ri-error-warning-line text-red-600 text-xl"></i>
                <p className="text-red-800 font-semibold">{error}</p>
              </div>
            </div>
          )}

          {/* Current Inventory */}
          {!loading && userLifelines.length > 0 && (
            <div className={`mx-6 mt-6 bg-gradient-to-r ${gameType === 'trivia' ? 'from-purple-50 to-pink-50 border-purple-300' : 'from-emerald-50 to-teal-50 border-emerald-300'} border-2 rounded-2xl p-4`}>
              <div className="flex items-center gap-2 mb-3">
                <i className={`ri-heart-line ${gameType === 'trivia' ? 'text-purple-600' : 'text-emerald-600'} text-xl`}></i>
                <h3 className="font-bold text-gray-900">Your Current Lifelines</h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {lifelines.map(lifeline => {
                  const count = getUserLifelineCount(lifeline.id);
                  if (count === 0) return null;
                  
                  return (
                    <div key={lifeline.id} className={`bg-white rounded-xl p-3 text-center border-2 ${gameType === 'trivia' ? 'border-purple-200' : 'border-emerald-200'}`}>
                      <i className={`${lifeline.icon} text-2xl ${gameType === 'trivia' ? 'text-purple-600' : 'text-emerald-600'} mb-2`}></i>
                      <div className="text-xs font-semibold text-gray-700">{lifeline.name}</div>
                      <div className={`text-lg font-bold ${gameType === 'trivia' ? 'text-purple-600' : 'text-emerald-600'}`}>x{count}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lifeline Options */}
          <div className="p-6 space-y-4">
            {loading ? (
              <div className="text-center py-8">
                <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                <p className="text-gray-600">Loading lifelines...</p>
              </div>
            ) : (
              lifelines.map(lifeline => {
                const currentCount = getUserLifelineCount(lifeline.id);
                const price = lifelinePrices[lifeline.id] || lifeline.price;
                const canAfford = userBalance >= price;
                const isPurchasing = purchasingLifeline === lifeline.id; // ✅ FIX: Check if THIS lifeline is being purchased

                return (
                  <div
                    key={lifeline.id}
                    className={`bg-gradient-to-r ${lifeline.color.replace('500', '50').replace('600', '100')} border-2 ${lifeline.color.replace('from-', 'border-').replace(' to-purple-600', '').replace(' to-pink-600', '').replace(' to-blue-600', '').replace(' to-orange-600', '').replace(' to-yellow-600', '').replace(' to-emerald-600', '').replace(' to-teal-600', '').replace(' to-cyan-600', '').replace('-500', '-300')} rounded-2xl p-6`}>
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3 flex-1">
                        <div className={`w-12 h-12 bg-gradient-to-br ${lifeline.color} rounded-xl flex items-center justify-center flex-shrink-0`}>
                          <i className={`${lifeline.icon} text-2xl text-white`}></i>
                        </div>
                        <div className="flex-1">
                          <h3 className="font-bold text-gray-900 text-lg">{lifeline.name}</h3>
                          <p className="text-sm text-gray-600">{lifeline.description}</p>
                          {currentCount > 0 && (
                            <p className="text-xs font-semibold text-gray-700 mt-1">
                              You have: <span className={`${lifeline.color.replace('from-', 'text-').replace(' to-purple-600', '').replace(' to-pink-600', '').replace(' to-blue-600', '').replace(' to-orange-600', '').replace(' to-yellow-600', '').replace(' to-emerald-600', '').replace(' to-teal-600', '').replace(' to-cyan-600', '')}`}>{currentCount}x</span>
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="text-right ml-4">
                        <div className={`text-2xl font-bold ${lifeline.color.replace('from-', 'text-').replace(' to-purple-600', '').replace(' to-pink-600', '').replace(' to-blue-600', '').replace(' to-orange-600', '').replace(' to-yellow-600', '').replace(' to-emerald-600', '').replace(' to-teal-600', '').replace(' to-cyan-600', '')}`}>
                          ₦{price.toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handlePurchase(lifeline.id, price)}
                      disabled={!canAfford || isPurchasing} // ✅ FIX: Only disable if THIS lifeline is being purchased
                      className={`w-full py-3 rounded-xl font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        canAfford && !isPurchasing
                          ? `bg-gradient-to-r ${lifeline.color} text-white hover:shadow-lg`
                          : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      }`}
                    >
                      {isPurchasing ? ( // ✅ FIX: Show loading only for THIS lifeline
                        <span>
                          <i className="ri-loader-4-line animate-spin mr-2"></i>
                          Purchasing...
                        </span>
                      ) : !canAfford ? (
                        'Insufficient Balance'
                      ) : currentCount > 0 ? (
                        'Buy Another'
                      ) : (
                        'Purchase Now'
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Note */}
          <div className="px-6 pb-6">
            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <i className="ri-information-line text-blue-600 text-xl flex-shrink-0 mt-0.5"></i>
                <div className="text-sm text-blue-800">
                  <p className="font-semibold mb-1">💡 Tip:</p>
                  <p>You can buy multiple lifelines of the same type. They will stack in your inventory and can be used in any game.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
