import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { authHelpers, supabase } from '../../lib/supabase';
import { generateTriviaOnly } from '../../utils/aiQuestionGenerator';
import { audioManager } from '../../utils/audioManager';

export default function NumberDashPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tournamentId = searchParams.get('tournamentId');
  const autoStart = searchParams.get('autoStart') === 'true';
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const startGameRef = useRef<HTMLDivElement>(null);
  
  // Game state
  const [gameStarted, setGameStarted] = useState(false);
  const [countdown, setCountdown] = useState(3);
  const [currentRound, setCurrentRound] = useState(1);
  const [numbers, setNumbers] = useState<number[]>([]);
  const [clickedNumbers, setClickedNumbers] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [isAscending, setIsAscending] = useState(true);
  
  // ✅ FIXED: Game settings from database with proper loading state
  const [entryFee, setEntryFee] = useState(0); // Start with 0 to show loading
  const [questionTime, setQuestionTime] = useState(60);
  const [prizePerClick, setPrizePerClick] = useState(50);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  
  const [paymentDeducted, setPaymentDeducted] = useState(false);
  const [numberPositions, setNumberPositions] = useState<{ left: string; top: string }[]>([]);
  const [numberColors] = useState([
    'from-blue-600 to-blue-700',
    'from-purple-600 to-purple-700',
    'from-pink-600 to-pink-700',
    'from-red-600 to-red-700',
    'from-orange-600 to-orange-700',
    'from-yellow-600 to-yellow-700',
    'from-green-600 to-green-700',
    'from-teal-600 to-teal-700',
    'from-cyan-600 to-cyan-700',
    'from-indigo-600 to-indigo-700'
  ]);
  
  // Lifelines state - ONLY EXTRA TIME
  const [ownedLifelines, setOwnedLifelines] = useState({
    'extra_time': 0
  });
  const [usedLifelines, setUsedLifelines] = useState<string[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(false);
  
  // ✅ ADD PURCHASE MODAL STATE
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [selectedLifeline, setSelectedLifeline] = useState<{
    type: string;
    name: string;
    price: number;
    description: string;
  } | null>(null);
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);
  const [isPurchasing, setIsPurchasing] = useState(false);

  // ✅ FIXED: Initialize audio on component mount
  useEffect(() => {
    // Initialize audio manager
    const initAudio = async () => {
      try {
        await audioManager.playBackgroundMusic();
        console.log('✅ Background music started');
      } catch (error) {
        console.log('⚠️ Audio autoplay blocked, will start on user interaction');
      }
    };
    
    initAudio();

    return () => {
      audioManager.stopBackgroundMusic();
    };
  }, []);

  // Prevent leaving game
  useEffect(() => {
    if (gameStarted && !gameOver && !gameWon && countdown === 0) {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '⚠️ Are you sure you want to leave? Your game progress will be lost and entry fee will not be refunded!';
        return e.returnValue;
      };

      const handlePopState = (e: PopStateEvent) => {
        e.preventDefault();
        const confirmLeave = window.confirm('⚠️ Are you sure you want to leave? Your game progress will be lost and entry fee will not be refunded!');
        if (!confirmLeave) {
          window.history.pushState(null, '', window.location.pathname);
        } else {
          handleGameOver();
        }
      };

      window.addEventListener('beforeunload', handleBeforeUnload);
      window.addEventListener('popstate', handlePopState);
      window.history.pushState(null, '', window.location.pathname);

      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        window.removeEventListener('popstate', handlePopState);
      };
    }
  }, [gameStarted, gameOver, gameWon, countdown]);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        sessionStorage.removeItem('currentGame');
        sessionStorage.setItem('currentGame', 'number_dash');
        
        const urlParams = new URLSearchParams(window.location.search);
        const demoMode = urlParams.get('demo') === 'true' || urlParams.get('mode') === 'demo';
        setIsDemoMode(demoMode);
        
        // ✅ FIXED: Load game settings FIRST before checking user
        await loadGameSettings();
        
        if (demoMode) {
          setIsLoading(false);
          return;
        }

        const user = await authHelpers.getCurrentUser();
        if (!user) {
          navigate('/login');
          return;
        }
        const profile = await authHelpers.getProfile(user.id);
        setUserProfile(profile);
        
        await loadUserLifelines(user.id);
        
        setIsLoading(false);
        
        if (autoStart && tournamentId) {
          console.log('🎮 AUTO-START DETECTED - Starting tournament game immediately');
          setTimeout(() => {
            startGame();
          }, 100);
        }
      } catch (error) {
        console.error('Profile load error:', error);
        setIsLoading(false);
      }
    };
    loadProfile();
  }, [navigate, autoStart, tournamentId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ✅ FIXED: Load game settings from database
  const loadGameSettings = async () => {
    try {
      console.log('🔍 Loading Number Dash game settings...');
      
      const { data: gameData, error: gameError } = await supabase
        .from('game_types')
        .select('*')
        .eq('game_type', 'number_dash')
        .eq('is_active', true)
        .single();

      if (!gameError && gameData) {
        console.log('✅ Loaded number dash game settings:', gameData);
        setEntryFee(gameData.entry_fee || 200);
        setQuestionTime(gameData.question_time || 60);
        setPrizePerClick(gameData.prize_per_question || 50);
        setTimeLeft(gameData.question_time || 60);
        setSettingsLoaded(true);
        return;
      }

      const { data, error } = await supabase
        .from('admin_settings')
        .select('*')
        .eq('game_type', 'number_dash')
        .single();

      if (error) {
        console.log('⚠️ No game settings found, using defaults');
        setEntryFee(200);
        setQuestionTime(60);
        setPrizePerClick(50);
        setTimeLeft(60);
        setSettingsLoaded(true);
        return;
      }
      
      if (data) {
        console.log('✅ Loaded settings from admin_settings:', data);
        setEntryFee(data.entry_fee || 200);
        setQuestionTime(data.time_per_question || 60);
        setPrizePerClick(data.prize_per_question || 50);
        setTimeLeft(data.time_per_question || 60);
        setSettingsLoaded(true);
      }
    } catch (error) {
      console.error('❌ Error loading game settings:', error);
      setEntryFee(200);
      setQuestionTime(60);
      setPrizePerClick(50);
      setTimeLeft(60);
      setSettingsLoaded(true);
    }
  };

  const loadUserLifelines = async (userId: string) => {
    try {
      const { data } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId)
        .eq('lifeline_type', 'extra_time');
      
      if (data) {
        const lifelineMap: Record<string, number> = {};
        data.forEach(item => {
          lifelineMap[item.lifeline_type] = item.quantity || 0;
        });
        
        setOwnedLifelines({
          'extra_time': lifelineMap['extra_time'] || 0
        });
      }
    } catch (error) {
      console.error('Error loading lifelines:', error);
    }
  };

  const startGame = async () => {
    try {
      const user = await authHelpers.getCurrentUser();
      
      if (!user && !isDemoMode) {
        alert('Please login to play');
        navigate('/login');
        return;
      }

      if (!isDemoMode && !tournamentId && entryFee > 0 && user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('total_winnings')
          .eq('id', user.id)
          .single();

        const currentBalance = profile?.total_winnings || 0;
        
        if (currentBalance < entryFee) {
          alert(`❌ Insufficient balance. You need ₦${entryFee} but have ₦${currentBalance}`);
          return;
        }
        
        await supabase
          .from('profiles')
          .update({ 
            total_winnings: currentBalance - entryFee
          })
          .eq('id', user.id);

        await supabase.from('transactions').insert({
          user_id: user.id,
          type: 'game_entry',
          amount: -entryFee,
          status: 'completed',
          description: `Entry fee for Number Dash`
        });

        setPaymentDeducted(true);
        
        const updatedProfile = await authHelpers.getProfile(user.id);
        setUserProfile(updatedProfile);
      }

      setGameStarted(true);
      setCountdown(3);
      
      const countdownInterval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownInterval);
            startRound(1);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (error) {
      console.error('Start game error:', error);
      alert('❌ Failed to start game. Please try again.');
    }
  };

  const startRound = (round: number) => {
    const ascending = Math.random() > 0.5;
    setIsAscending(ascending);
    
    const numCount = Math.min(10 + round - 1, 20);
    const nums = Array.from({ length: numCount }, (_, i) => i + 1);
    setNumbers(nums);
    setClickedNumbers([]);
    setCountdown(0);
    
    const positions = nums.map(() => ({
      left: `${Math.random() * 75 + 5}%`,
      top: `${Math.random() * 75 + 5}%`
    }));
    setNumberPositions(positions);

    const moveInterval = setInterval(() => {
      if (!gameOver && !gameWon) {
        setNumberPositions(nums.map(() => ({
          left: `${Math.random() * 75 + 5}%`,
          top: `${Math.random() * 75 + 5}%`
        })));
      } else {
        clearInterval(moveInterval);
      }
    }, 1500);

    return () => clearInterval(moveInterval);
  };

  useEffect(() => {
    if (gameStarted && countdown === 0 && !gameOver && !gameWon && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleGameEnd();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => clearInterval(timer);
    }
  }, [gameStarted, countdown, gameOver, gameWon, timeLeft]);

  // ✅ FIXED: Proper number click handler with sound
  const handleNumberClick = (num: number, e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    if (clickedNumbers.includes(num)) return;
    
    const expectedNext = isAscending 
      ? clickedNumbers.length + 1 
      : numbers.length - clickedNumbers.length;
    
    if (num === expectedNext) {
      console.log('✅ Correct number clicked:', num);
      // ✅ Play correct answer sound
      audioManager.play('correctAnswer');
      
      setClickedNumbers([...clickedNumbers, num]);
      setScore(score + prizePerClick);
      
      if (clickedNumbers.length + 1 === numbers.length) {
        if (currentRound >= 5) {
          handleGameEnd();
        } else {
          setTimeout(() => {
            setCurrentRound(currentRound + 1);
            startRound(currentRound + 1);
          }, 1000);
        }
      }
    } else {
      console.log('❌ Wrong number clicked:', num, 'Expected:', expectedNext);
      // ✅ Play wrong answer sound
      audioManager.play('wrongAnswer');
    }
  };

  const handleGameEnd = async () => {
    setGameOver(true);
    
    const winnings = score;
    
    try {
      const user = await authHelpers.getCurrentUser();
      if (user && !isDemoMode) {
        if (tournamentId) {
          await supabase.from('quiz_results').insert({
            user_id: user.id,
            game_type: 'number_dash',
            score: score,
            correct_answers: Math.floor(score / prizePerClick),
            wrong_answers: 0,
            total_questions: 5,
            questions_answered: currentRound,
            time_taken: questionTime - timeLeft,
            prize_won: 0,
            completed: true,
            category: 'Tournament - Number Dash',
            tournament_id: tournamentId
          });

          const timeTaken = questionTime - timeLeft;
          await supabase
            .from('tournament_participants')
            .update({
              has_played: true,
              final_score: Math.floor(score / prizePerClick),
              time_taken: timeTaken,
              completed_at: new Date().toISOString()
            })
            .eq('tournament_id', tournamentId)
            .eq('user_id', user.id);

          console.log('✅ Tournament result saved:', { score: Math.floor(score / prizePerClick), timeTaken });
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('total_winnings, total_points, games_played, games_won')
          .eq('id', user.id)
          .single();
        
        const newBalance = (profile?.total_winnings || 0) + winnings;
        
        await supabase
          .from('profiles')
          .update({ 
            total_winnings: newBalance,
            total_points: (profile?.total_points || 0) + winnings,
            games_played: (profile?.games_played || 0) + 1,
            games_won: winnings > 0 ? (profile?.games_won || 0) + 1 : (profile?.games_won || 0)
          })
          .eq('id', user.id);
        
        if (winnings > 0) {
          await supabase.from('transactions').insert({
            user_id: user.id,
            type: 'game_win',
            amount: winnings,
            status: 'completed',
            description: `Number Dash - Clicked ${Math.floor(winnings / prizePerClick)} numbers correctly`
          });
        }

        await supabase.from('quiz_results').insert({
          user_id: user.id,
          game_type: 'number_dash',
          score: score,
          correct_answers: Math.floor(score / prizePerClick),
          wrong_answers: 0,
          total_questions: 5,
          questions_answered: currentRound,
          time_taken: questionTime - timeLeft,
          prize_won: winnings,
          completed: true,
          category: 'Number Dash'
        });
        
        setUserProfile({ ...userProfile, total_winnings: newBalance });
      }
    } catch (error) {
      console.error('Error processing game end:', error);
    }
    
    // ✅ Play game end sound
    audioManager.play('gameEnd');
  };

  const handleGameOver = async () => {
    await handleGameEnd();
  };

  const useLifeline = async (lifelineType: string) => {
    const user = await authHelpers.getCurrentUser();
    if (!user) return;

    if (usedLifelines.includes(lifelineType)) {
      alert('⚠️ You have already used this lifeline in this game');
      return;
    }

    if (ownedLifelines[lifelineType as keyof typeof ownedLifelines] <= 0) {
      alert('⚠️ You don\'t have this lifeline. Please buy it first!');
      return;
    }
    
    try {
      const { data: currentLifeline } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', user.id)
        .eq('lifeline_type', lifelineType)
        .single();

      if (currentLifeline) {
        const { error } = await supabase
          .from('user_lifelines')
          .update({
            quantity: currentLifeline.quantity - 1
          })
          .eq('id', currentLifeline.id);

        if (error) {
          alert('❌ Failed to use lifeline');
          return;
        }

        setOwnedLifelines(prev => ({
          ...prev,
          [lifelineType]: prev[lifelineType as keyof typeof prev] - 1
        }));
        setUsedLifelines(prev => [...prev, lifelineType]);

        if (lifelineType === 'extra_time') {
          setTimeLeft(prev => prev + 10);
        }
        
        // ✅ Play lifeline sound
        audioManager.play('lifelineActivated');
      }
    } catch (error) {
      console.error('Error using lifeline:', error);
      alert('❌ Failed to use lifeline');
    }
  };

  const openPurchaseModal = (lifelineType: string) => {
    const lifelines = {
      'extra_time': {
        type: 'extra_time',
        name: 'Extra Time',
        price: 400,
        description: 'Add 10 extra seconds to your timer'
      }
    };
    
    setSelectedLifeline(lifelines[lifelineType as keyof typeof lifelines]);
    setPurchaseQuantity(1);
    setShowPurchaseModal(true);
  };

  const handlePurchaseLifeline = async () => {
    if (!selectedLifeline || !userProfile) return;
    
    const totalCost = selectedLifeline.price * purchaseQuantity;
    
    if (userProfile.total_winnings < totalCost) {
      alert(`❌ Insufficient balance. You need ₦${totalCost} but have ₦${userProfile.total_winnings}`);
      return;
    }
    
    setIsPurchasing(true);
    
    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) {
        alert('❌ Please login to purchase lifelines');
        return;
      }
      
      const newBalance = userProfile.total_winnings - totalCost;
      await supabase
        .from('profiles')
        .update({ total_winnings: newBalance })
        .eq('id', user.id);
      
      const { data: existingLifeline } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', user.id)
        .eq('lifeline_type', selectedLifeline.type)
        .single();
      
      if (existingLifeline) {
        await supabase
          .from('user_lifelines')
          .update({
            quantity: existingLifeline.quantity + purchaseQuantity
          })
          .eq('id', existingLifeline.id);
      } else {
        await supabase
          .from('user_lifelines')
          .insert({
            user_id: user.id,
            lifeline_type: selectedLifeline.type,
            quantity: purchaseQuantity
          });
      }
      
      await supabase.from('transactions').insert({
        user_id: user.id,
        type: 'lifeline_purchase',
        amount: -totalCost,
        status: 'completed',
        description: `Purchased ${purchaseQuantity}x ${selectedLifeline.name}`
      });
      
      setUserProfile({ ...userProfile, total_winnings: newBalance });
      setOwnedLifelines(prev => ({
        ...prev,
        [selectedLifeline.type]: prev[selectedLifeline.type as keyof typeof prev] + purchaseQuantity
      }));
      
      setShowPurchaseModal(false);
      alert(`✅ Successfully purchased ${purchaseQuantity}x ${selectedLifeline.name}!`);
    } catch (error) {
      console.error('Purchase error:', error);
      alert('❌ Failed to purchase lifeline. Please try again.');
    } finally {
      setIsPurchasing(false);
    }
  };

  const getNextNumber = () => {
    return isAscending 
      ? clickedNumbers.length + 1 
      : numbers.length - clickedNumbers.length;
  };

  const handleSignOut = async () => {
    try {
      await authHelpers.signOut();
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const scrollToStartGame = () => {
    startGameRef.current?.scrollIntoView({ 
      behavior: 'smooth', 
      block: 'center' 
    });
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
      {/* Top Navigation - Responsive */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">WinWize</span>
            </Link>
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="bg-blue-50 px-3 sm:px-4 py-2 rounded-xl">
                <span className="text-xs sm:text-sm text-gray-600">Balance: </span>
                <span className="font-bold text-blue-600 text-sm sm:text-base">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</span>
              </div>
              <Link to="/dashboard" className="text-gray-600 hover:text-blue-600 transition-colors">
                <i className="ri-dashboard-line text-xl sm:text-2xl"></i>
              </Link>
              <div className="flex items-center gap-2 sm:gap-3 cursor-pointer group relative">
                <div className="w-9 h-9 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                  <span className="text-white font-bold text-sm sm:text-base">{userProfile?.full_name?.charAt(0) || 'U'}</span>
                </div>
                
                <div className="hidden group-hover:block absolute top-full right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-200 py-2 z-50">
                  <Link to="/dashboard" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 transition-colors">
                    <i className="ri-dashboard-line mr-2"></i>Dashboard
                  </Link>
                  <Link to="/wallet" className="block px-4 py-2 text-gray-700 hover:bg-gray-50 transition-colors">
                    <i className="ri-wallet-line mr-2"></i>Wallet
                  </Link>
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!gameStarted ? (
          <div className="max-w-4xl mx-auto">
            {/* Hero Section - Responsive */}
            <div className="text-center mb-8">
              <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-blue-600 to-purple-700 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl">
                <i className="ri-focus-3-line text-4xl sm:text-5xl text-white"></i>
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4">Number Dash</h1>
              <p className="text-base sm:text-lg md:text-xl text-gray-600 max-w-2xl mx-auto">
                Test your speed and focus! Tap numbers in order as fast as you can!
              </p>
            </div>

            {/* Prize Pool - Responsive */}
            <div className="bg-gradient-to-r from-green-600 to-emerald-700 rounded-2xl p-6 sm:p-8 text-white text-center mb-8 shadow-xl">
              <div className="text-sm sm:text-base font-medium mb-2 opacity-90">Win Up To</div>
              <div className="text-3xl sm:text-4xl md:text-5xl font-bold mb-2">₦5,000</div>
              <div className="text-sm sm:text-base opacity-90">Complete all 5 rounds to win!</div>
            </div>

            {/* Game Stats - Responsive */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
              <div className="bg-white rounded-2xl border-2 border-blue-200 p-6 text-center shadow-lg">
                <i className="ri-trophy-line text-3xl sm:text-4xl text-blue-600 mb-3"></i>
                <div className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">5 Rounds</div>
                <div className="text-sm text-gray-600">To Complete</div>
              </div>

              <div className="bg-white rounded-2xl border-2 border-purple-200 p-6 text-center shadow-lg">
                <i className="ri-time-line text-3xl sm:text-4xl text-purple-600 mb-3"></i>
                <div className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">{questionTime} Seconds</div>
                <div className="text-sm text-gray-600">Total Time</div>
              </div>

              <div className="bg-white rounded-2xl border-2 border-green-200 p-6 text-center shadow-lg">
                <i className="ri-money-dollar-circle-line text-3xl sm:text-4xl text-green-600 mb-3"></i>
                <div className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">₦{prizePerClick}</div>
                <div className="text-sm text-gray-600">Per Correct Click</div>
              </div>
            </div>
            
            {/* How to Play - Responsive */}
            <div className="bg-white rounded-2xl border-2 border-gray-200 p-6 sm:p-8 mb-8 shadow-lg">
              <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-6 text-center">How to Play</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold">1</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 mb-1">Tap in Order</h4>
                    <p className="text-gray-600 text-sm sm:text-base">Numbers appear randomly. Tap them in ascending (1→10) or descending (10→1) order based on the instruction.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gradient-to-br from-purple-600 to-purple-700 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold">2</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 mb-1">Beat the Clock</h4>
                    <p className="text-gray-600 text-sm sm:text-base">You have {questionTime} seconds total. Click as many correct numbers as possible!</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-gradient-to-br from-green-600 to-green-700 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold">3</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 mb-1">Earn Per Click</h4>
                    <p className="text-gray-600 text-sm sm:text-base">Each correct click earns you ₦{prizePerClick}. Complete all 5 rounds to maximize your earnings!</p>
                  </div>
                </div>
              </div>
              
              <div className="mt-6 text-center">
                <button
                  onClick={scrollToStartGame}
                  className="bg-white rounded-lg p-3 text-center hover:bg-orange-50 transition-colors cursor-pointer inline-block"
                >
                  <span className="text-orange-600 font-bold">Try Now →</span>
                </button>
              </div>
            </div>

            {/* Your Lifelines - ONLY SHOW FOR NON-DEMO MODE - Responsive */}
            {!isDemoMode && (
              <div className="bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-orange-200 rounded-2xl p-6 sm:p-8 mb-8">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg sm:text-xl font-bold text-gray-900">Your Lifelines</h3>
                </div>
                <div className="grid grid-cols-1 gap-4">
                  <div className="bg-white p-5 rounded-xl border-2 border-orange-200">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                          <i className="ri-time-line text-2xl text-orange-600"></i>
                        </div>
                        <div>
                          <div className="font-bold text-gray-900">Extra Time</div>
                          <div className="text-xs text-gray-600">+10 seconds</div>
                        </div>
                      </div>
                      <div className="text-2xl font-bold text-orange-600">{ownedLifelines['extra_time']}</div>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">Add 10 extra seconds to your timer when you need more time!</p>
                    <button
                      onClick={() => openPurchaseModal('extra_time')}
                      className="w-full bg-orange-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-orange-700 transition-all cursor-pointer whitespace-nowrap text-sm"
                    >
                      <i className="ri-shopping-cart-line mr-1"></i>
                      Buy ₦400
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Demo Mode Notice */}
            {isDemoMode && (
              <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6 mb-8">
                <div className="flex items-center gap-2 text-blue-700 font-semibold mb-2">
                  <i className="ri-information-line text-xl"></i>
                  <span>Demo Mode</span>
                </div>
                <p className="text-gray-700 text-sm">
                  This is a demo game. Login to play for real prizes!
                </p>
              </div>
            )}

            {/* Entry Fee & Start Button - Responsive */}
            <div ref={startGameRef} className="bg-white rounded-2xl border-2 border-gray-200 p-6 sm:p-8 text-center shadow-lg">
              <div className="mb-6">
                <div className="text-sm text-gray-600 mb-2">Entry Fee</div>
                <div className="text-2xl sm:text-3xl font-bold text-gray-900">
                  {!settingsLoaded ? (
                    <i className="ri-loader-4-line animate-spin text-blue-600"></i>
                  ) : isDemoMode ? (
                    '₦0 (Demo)'
                  ) : tournamentId ? (
                    '₦0 (Tournament)'
                  ) : (
                    `₦${entryFee}`
                  )}
                </div>
              </div>
              <button 
                onClick={startGame}
                disabled={!settingsLoaded}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-700 text-white px-8 sm:px-12 py-4 sm:py-5 rounded-xl font-bold text-lg sm:text-xl hover:shadow-2xl transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i className="ri-play-fill mr-2"></i>
                {isDemoMode ? 'Start Demo Game' : tournamentId ? 'Start Tournament Game' : 'Start Game'}
              </button>
            </div>
          </div>
        ) : countdown > 0 ? (
          <div className="flex items-center justify-center min-h-[70vh]">
            <div className="text-center">
              <div className="text-7xl sm:text-9xl font-bold bg-gradient-to-r from-blue-600 to-purple-700 bg-clip-text text-transparent mb-6 animate-pulse">{countdown}</div>
              <p className="text-2xl sm:text-3xl font-bold text-gray-600">Get Ready!</p>
            </div>
          </div>
        ) : gameOver ? (
          <div className="max-w-2xl mx-auto text-center">
            <div className="bg-white rounded-2xl border-2 border-gray-200 p-6 sm:p-8 shadow-2xl">
              {tournamentId ? (
                <>
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl flex items-center justify-center mx-auto mb-6 bg-gradient-to-br from-blue-500 to-blue-600">
                    <i className="ri-trophy-fill text-4xl sm:text-5xl text-white"></i>
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">Tournament Completed!</h2>
                  <p className="text-lg sm:text-xl text-gray-600 mb-8">
                    You clicked {Math.floor(score / prizePerClick)} numbers correctly
                  </p>
                  
                  <div className="bg-gray-50 rounded-2xl p-6 mb-8">
                    <div className="text-sm text-gray-600 mb-2">Your Score</div>
                    <div className="text-4xl sm:text-5xl font-bold text-blue-600">{score.toLocaleString()}</div>
                  </div>

                  <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 mb-8">
                    <p className="text-yellow-800 font-semibold text-sm sm:text-base">
                      <i className="ri-information-line text-xl mr-2"></i>
                      Winners will be announced when the tournament ends!
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4">
                    <button
                      onClick={() => navigate('/dashboard')}
                      className="flex-1 bg-gray-200 text-gray-900 px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base"
                    >
                      <i className="ri-dashboard-line mr-2"></i>
                      Dashboard
                    </button>
                    <button
                      onClick={() => navigate('/leaderboard')}
                      className="flex-1 bg-gradient-to-r from-blue-600 to-purple-700 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap text-sm sm:text-base"
                    >
                      <i className="ri-trophy-line mr-2"></i>
                      View Leaderboard
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-3xl flex items-center justify-center mx-auto mb-6 ${
                    score > 0 ? 'bg-gradient-to-br from-green-500 to-green-600' : 'bg-gradient-to-br from-red-500 to-red-600'
                  }`}>
                    <i className={`${score > 0 ? 'ri-trophy-fill' : 'ri-close-circle-fill'} text-4xl sm:text-5xl text-white`}></i>
                  </div>
                  <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
                    {score > 0 ? 'Great Job!' : 'Time\'s Up!'}
                  </h2>
                  <p className="text-lg sm:text-xl text-gray-600 mb-8">
                    You clicked {Math.floor(score / prizePerClick)} numbers correctly
                  </p>
                  
                  <div className="bg-gray-50 rounded-2xl p-6 mb-8">
                    <div className="text-sm text-gray-600 mb-2">Your Earnings</div>
                    <div className="text-4xl sm:text-5xl font-bold text-green-600 mb-2">₦{score.toLocaleString()}</div>
                    <div className="text-sm text-gray-600">{Math.floor(score / prizePerClick)} clicks × ₦{prizePerClick} each</div>
                  </div>

                  {!isDemoMode && score > 0 && (
                    <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-8">
                      <p className="text-green-700 font-semibold text-sm sm:text-base">
                        ✅ ₦{score.toLocaleString()} has been added to your balance!
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-4">
                    <button 
                      onClick={() => {
                        setGameStarted(false);
                        setGameOver(false);
                        setScore(0);
                        setCurrentRound(1);
                        setTimeLeft(questionTime);
                        setClickedNumbers([]);
                        setPaymentDeducted(false);
                      }}
                      className="flex-1 bg-gradient-to-r from-blue-600 to-purple-700 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap text-sm sm:text-base"
                    >
                      <i className="ri-refresh-line mr-2"></i>
                      Play Again
                    </button>
                    <Link
                      to="/dashboard"
                      className="flex-1 bg-gray-200 text-gray-900 px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold hover:bg-gray-300 transition-colors text-center whitespace-nowrap text-sm sm:text-base"
                    >
                      <i className="ri-dashboard-line mr-2"></i>
                      Dashboard
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto">
            {/* Lifelines - MOVED TO TOP after header - Responsive */}
            {ownedLifelines['extra_time'] > 0 && (
              <div className="bg-white rounded-2xl border-2 border-orange-200 p-4 sm:p-6 mb-6 shadow-lg">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="text-sm font-bold text-gray-700">
                    <i className="ri-lifebuoy-line mr-2"></i>
                    Lifelines:
                  </span>
                  <button
                    onClick={() => useLifeline('extra_time')}
                    disabled={usedLifelines.includes('extra_time')}
                    className={`flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap text-sm sm:text-base ${
                      usedLifelines.includes('extra_time')
                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        : 'bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:shadow-lg'
                    }`}
                  >
                    <i className="ri-time-line text-lg sm:text-xl"></i>
                    <span>Extra Time</span>
                    <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs">
                      {ownedLifelines['extra_time']}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Game Header - Responsive */}
            <div className="bg-white rounded-2xl border-2 border-gray-200 p-4 sm:p-6 mb-6 shadow-lg">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl px-4 py-3 text-center min-w-[80px] sm:min-w-[100px]">
                    <div className="text-xs text-white/80 mb-1">Round</div>
                    <div className="text-xl sm:text-2xl font-bold text-white">{currentRound}/5</div>
                  </div>
                  <div className={`rounded-xl px-4 py-3 text-center min-w-[80px] sm:min-w-[100px] ${
                    timeLeft <= 10 ? 'bg-gradient-to-br from-red-600 to-red-700 animate-pulse' : 'bg-gradient-to-br from-purple-600 to-purple-700'
                  }`}>
                    <div className="text-xs text-white/80 mb-1">Time</div>
                    <div className="text-xl sm:text-2xl font-bold text-white">{timeLeft}s</div>
                  </div>
                </div>
                <div className="bg-gradient-to-br from-green-600 to-green-700 rounded-xl px-6 py-3 text-center">
                  <div className="text-xs text-white/80 mb-1">Earnings</div>
                  <div className="text-xl sm:text-2xl font-bold text-white">{score.toLocaleString()}</div>
                </div>
              </div>
            </div>

            {/* Game Instruction - Responsive */}
            <div className="bg-gradient-to-r from-blue-600 to-purple-700 text-white rounded-2xl p-4 sm:p-5 mb-6 text-center shadow-xl">
              <p className="text-base sm:text-xl font-bold">
                {isAscending ? (
                  <>
                    <i className="ri-arrow-up-line mr-2"></i>
                    Tap numbers in ASCENDING order (1→{numbers.length})
                  </>
                ) : (
                  <>
                    <i className="ri-arrow-down-line mr-2"></i>
                    Tap numbers in DESCENDING order ({numbers.length}→1)
                  </>
                )}
              </p>
            </div>

            {/* Game Board - Fully Responsive */}
            <div className="relative bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl border-2 border-gray-300 p-4 sm:p-8 shadow-2xl overflow-hidden" style={{ minHeight: '60vh', maxHeight: '60vh' }}>
              {numbers.map((num, index) => {
                const isClicked = clickedNumbers.includes(num);
                const isNext = num === getNextNumber();
                const colorClass = numberColors[num % numberColors.length];
                
                return (
                  <button
                    key={num}
                    onClick={(e) => handleNumberClick(num, e)}
                    onTouchEnd={(e) => handleNumberClick(num, e)}
                    disabled={isClicked}
                    className={`absolute w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-2xl font-bold text-xl sm:text-2xl md:text-3xl transition-all shadow-lg ${
                      isClicked 
                        ? 'bg-gray-300 text-gray-500 cursor-not-allowed scale-75' 
                        : `bg-gradient-to-br ${colorClass} text-white hover:shadow-2xl hover:scale-110 active:scale-95 cursor-pointer`
                    }`}
                    style={{
                      left: numberPositions[index]?.left || '50%',
                      top: numberPositions[index]?.top || '50%',
                      transition: 'all 0.2s ease-in-out',
                      userSelect: 'none',
                      WebkitUserSelect: 'none',
                      WebkitTouchCallout: 'none',
                      touchAction: 'manipulation',
                      zIndex: isClicked ? 1 : 10
                    }}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* ✅ PURCHASE MODAL - Responsive */}
      {showPurchaseModal && selectedLifeline && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl sm:text-2xl font-bold text-gray-900">Buy {selectedLifeline.name}</h3>
              <button
                onClick={() => setShowPurchaseModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <i className="ri-close-line text-2xl"></i>
              </button>
            </div>

            <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 mb-6">
              <p className="text-gray-700 mb-2 text-sm sm:text-base">{selectedLifeline.description}</p>
              <div className="text-xl sm:text-2xl font-bold text-blue-600">₦{selectedLifeline.price} each</div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Quantity</label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setPurchaseQuantity(Math.max(1, purchaseQuantity - 1))}
                  className="w-10 h-10 bg-gray-200 rounded-lg font-bold text-gray-700 hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  -
                </button>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={purchaseQuantity}
                  onChange={(e) => setPurchaseQuantity(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
                  className="flex-1 text-center text-lg sm:text-xl font-bold border-2 border-gray-300 rounded-lg py-2"
                />
                <button
                  onClick={() => setPurchaseQuantity(Math.min(10, purchaseQuantity + 1))}
                  className="w-10 h-10 bg-gray-200 rounded-lg font-bold text-gray-700 hover:bg-gray-300 transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 mb-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-gray-600 text-sm sm:text-base">Total Cost:</span>
                <span className="text-xl sm:text-2xl font-bold text-gray-900">₦{(selectedLifeline.price * purchaseQuantity).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600 text-sm sm:text-base">Your Balance:</span>
                <span className="text-base sm:text-lg font-bold text-blue-600">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowPurchaseModal(false)}
                className="flex-1 bg-gray-200 text-gray-700 px-4 sm:px-6 py-3 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap text-sm sm:text-base"
              >
                Cancel
              </button>
              <button
                onClick={handlePurchaseLifeline}
                disabled={isPurchasing || (userProfile?.total_winnings || 0) < (selectedLifeline.price * purchaseQuantity)}
                className="flex-1 bg-gradient-to-r from-blue-600 to-purple-700 text-white px-4 sm:px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap text-sm sm:text-base"
              >
                {isPurchasing ? (
                  <>
                    <i className="ri-loader-4-line animate-spin mr-2"></i>
                    Processing...
                  </>
                ) : (
                  <>
                    <i className="ri-shopping-cart-line mr-2"></i>
                    Buy Now
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
