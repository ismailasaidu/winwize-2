import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, authHelpers } from '../../lib/supabase';
import { audioManager } from '../../utils/audioManager';
import LifelinePurchaseModal from '../../components/LifelinePurchaseModal';

export default function TournamentWaitingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tournamentId = searchParams.get('tournamentId');
  
  const [tournament, setTournament] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState({ minutes: 0, seconds: 0 });
  const [participants, setParticipants] = useState(0);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showLifelineModal, setShowLifelineModal] = useState(false);
  const [availableLifelines, setAvailableLifelines] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userLifelines, setUserLifelines] = useState<any[]>([]);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [userBalance, setUserBalance] = useState(0);
  
  // ✅ ADD: State for server time offset
  const [serverTimeOffset, setServerTimeOffset] = useState(0);
  
  // ✅ ADD: State to track if game has started (prevents multiple redirects)
  const [gameHasStarted, setGameHasStarted] = useState(false);

  // ✅ NEW: Pre-load questions state
  const [questionsPreloaded, setQuestionsPreloaded] = useState(false);
  const [preloadedQuestions, setPreloadedQuestions] = useState<any[]>([]);

  const preventNavigationRef = useRef<((e: BeforeUnloadEvent) => void) | null>(null);
  const preventBackButtonRef = useRef<(() => void) | null>(null);
  const hasRedirectedRef = useRef(false);
  const backgroundMusicRef = useRef<HTMLAudioElement | null>(null);

  // ✅ FIXED: Start tournament waiting music properly
  useEffect(() => {
    console.log('🎵 Starting tournament waiting music...');
    
    // Start waiting music immediately
    audioManager.playWaitingMusic();

    // Also add click listener as fallback for autoplay restrictions
    const enableAudio = () => {
      audioManager.playWaitingMusic();
      console.log('🎵 Waiting music started on user interaction');
    };
    
    document.addEventListener('click', enableAudio, { once: true });
    document.addEventListener('touchstart', enableAudio, { once: true });

    return () => {
      console.log('🔇 Stopping tournament waiting music...');
      audioManager.stopWaitingMusic();
      document.removeEventListener('click', enableAudio);
      document.removeEventListener('touchstart', enableAudio);
    };
  }, []);

  useEffect(() => {
    const preventNavigation = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Tournament is about to start! Are you sure you want to leave?';
    };

    const preventBackButton = () => {
      window.history.pushState(null, '', window.location.href);
    };

    preventNavigationRef.current = preventNavigation;
    preventBackButtonRef.current = preventBackButton;

    window.addEventListener('beforeunload', preventNavigation);
    window.addEventListener('popstate', preventBackButton);
    
    // ✅ FIXED: Only push state once when component mounts
    window.history.pushState(null, '', window.location.href);

    return () => {
      window.removeEventListener('beforeunload', preventNavigation);
      window.removeEventListener('popstate', preventBackButton);
    };
  }, []); // ✅ Empty dependency array - only runs once on mount

  useEffect(() => {
    const loadServerTime = async () => {
      try {
        // ✅ FIX: Get actual server time from Supabase using NOW() function
        const { data, error } = await supabase.rpc('get_server_time');
        
        if (error) {
          // Fallback: Use a simple query and extract server time from response
          const { data: fallbackData } = await supabase
            .from('tournaments')
            .select('created_at')
            .limit(1)
            .single();
          
          if (fallbackData) {
            // Use current time as fallback
            setServerTimeOffset(0);
          }
        } else if (data) {
          // Calculate offset between server time and client time
          const serverTime = new Date(data).getTime();
          const clientTime = Date.now();
          const offset = serverTime - clientTime;
          
          console.log('⏰ Server time sync:', {
            serverTime: new Date(serverTime).toISOString(),
            clientTime: new Date(clientTime).toISOString(),
            offset: offset,
            offsetSeconds: (offset / 1000).toFixed(2)
          });
          
          setServerTimeOffset(offset);
        }
      } catch (error) {
        console.error('❌ Error loading server time:', error);
        // Use local time as fallback
        setServerTimeOffset(0);
      }
    };

    loadServerTime();
  }, []);

  useEffect(() => {
    if (!tournamentId) {
      navigate('/dashboard');
      return;
    }

    loadTournamentData();

    const interval = setInterval(() => {
      loadTournamentData();
    }, 3000);

    return () => {
      clearInterval(interval);
    };
  }, [tournamentId, navigate]);

  // ✅ NEW: Pre-load questions when countdown reaches 10 seconds
  useEffect(() => {
    if (!tournament || isLoading || questionsPreloaded) return;

    // Start pre-loading when 10 seconds left
    if (timeLeft.minutes === 0 && timeLeft.seconds <= 10 && timeLeft.seconds > 0) {
      console.log('🔄 PRE-LOADING QUESTIONS (10 seconds left)...');
      preloadTournamentQuestions();
    }
  }, [timeLeft, tournament, isLoading, questionsPreloaded]);

  const preloadTournamentQuestions = async () => {
    try {
      console.log('📥 Fetching tournament questions...');
      
      const { data: questionsData, error: questionsError } = await supabase
        .from('tournament_questions')
        .select('*')
        .eq('tournament_id', tournamentId);

      if (questionsError) {
        console.error('❌ Error pre-loading questions:', questionsError);
        return;
      }

      if (questionsData && questionsData.length > 0) {
        console.log(`✅ Pre-loaded ${questionsData.length} questions`);
        setPreloadedQuestions(questionsData);
        setQuestionsPreloaded(true);
        
        // Store in sessionStorage for instant access
        sessionStorage.setItem(`tournament_${tournamentId}_questions`, JSON.stringify(questionsData));
      }
    } catch (error) {
      console.error('❌ Error in preloadTournamentQuestions:', error);
    }
  };

  useEffect(() => {
    if (tournament?.status === 'active' && timeLeft.minutes === 0 && timeLeft.seconds === 0 && !gameHasStarted) {
      // ✅ FIX: Mark game as started to prevent multiple redirects
      setGameHasStarted(true);
      
      // ✅ FIX: Play start sound using audioManager
      audioManager.play('correct');

      // ✅ FIX: Stop waiting music using audioManager
      audioManager.stopWaitingMusic();

      // ✅ CRITICAL: Ensure questions are loaded before redirecting
      if (!questionsPreloaded) {
        console.log('⚠️ Questions not pre-loaded, loading now...');
        preloadTournamentQuestions().then(() => {
          if (!hasRedirectedRef.current) {
            hasRedirectedRef.current = true;
            console.log('🎮 Tournament starting! Redirecting to game...');
            navigate(`/tournament-game?tournamentId=${tournamentId}`, { replace: true });
          }
        });
      } else {
        // Questions already loaded, redirect immediately
        if (!hasRedirectedRef.current) {
          hasRedirectedRef.current = true;
          console.log('🎮 Tournament starting! Redirecting to game (questions ready)...');
          navigate(`/tournament-game?tournamentId=${tournamentId}`, { replace: true });
        }
      }
    }
  }, [tournament?.status, timeLeft, tournamentId, navigate, gameHasStarted, questionsPreloaded]);

  useEffect(() => {
    if (!tournament || isLoading) return;

    console.log('✅ Starting countdown for tournament:', tournament.name || tournament.title);
    
    updateCountdown();
    
    const interval = setInterval(updateCountdown, 100);

    return () => clearInterval(interval);
  }, [tournament, isLoading]);

  useEffect(() => {
    if (timeLeft.minutes === 0 && timeLeft.seconds > 0 && timeLeft.seconds <= 10) {
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        e.returnValue = '⚠️ Tournament is starting! Are you sure you want to leave?';
        return e.returnValue;
      };

      const handlePopState = (e: PopStateEvent) => {
        e.preventDefault();
        const confirmLeave = window.confirm('⚠️ Tournament is starting in a few seconds! Are you sure you want to leave?');
        if (!confirmLeave) {
          window.history.pushState(null, '', window.location.pathname);
        }
      };

      window.addEventListener('beforeunload', handleBeforeUnload);
      window.addEventListener('popstate', handlePopState);

      return () => {
        window.removeEventListener('beforeunload', handleBeforeUnload);
        window.removeEventListener('popstate', handlePopState);
      };
    }
  }, [timeLeft]);

  const loadTournamentData = async () => {
    try {
      console.log('🔄 Loading tournament data...');
      setLoadingError(null);
      
      const user = await authHelpers.getCurrentUser();
      if (!user) {
        console.log('❌ No user found');
        navigate('/login');
        return;
      }

      const profile = await authHelpers.getProfile(user.id);
      if (!profile) {
        console.log('❌ No profile found');
        navigate('/login');
        return;
      }
      setUserProfile(profile);
      setUserBalance(profile.total_winnings || 0);
      console.log('✅ User profile loaded, Balance:', profile.total_winnings);

      await loadUserLifelines(user.id);
      console.log('✅ User lifelines loaded');

      let tournamentData = null;
      let retryCount = 0;
      const maxRetries = 3;

      while (!tournamentData && retryCount < maxRetries) {
        const { data, error } = await supabase
          .from('tournaments')
          .select('*')
          .eq('id', tournamentId)
          .single();

        if (error) {
          console.error(`❌ Error loading tournament (attempt ${retryCount + 1}):`, error);
          retryCount++;
          if (retryCount < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        } else {
          tournamentData = data;
        }
      }

      if (!tournamentData) {
        setLoadingError('Failed to load tournament data. Please refresh the page.');
        return;
      }

      setTournament(tournamentData);
      console.log('✅ Tournament loaded:', tournamentData);

      const { count } = await supabase
        .from('tournament_participants')
        .select('*', { count: 'exact', head: true })
        .eq('tournament_id', tournamentId);

      setParticipants(count || 0);
      console.log('✅ Participants loaded:', count);

      setIsLoading(false);
    } catch (error) {
      console.error('❌ Error in loadTournamentData:', error);
      setLoadingError('An error occurred. Please refresh the page.');
      setIsLoading(false);
    }
  };

  const loadUserLifelines = async (userId: string) => {
    try {
      console.log('🔍 LOADING USER LIFELINES...');
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;

      console.log('✅ User lifelines loaded:', data);
      console.log('📊 Lifeline breakdown:');
      
      // ✅ FIX: Aggregate quantities by lifeline type
      const lifelineMap: Record<string, number> = {};
      if (data) {
        data.forEach(item => {
          const type = item.lifeline_type;
          const quantity = item.quantity || 0;
          
          // Normalize skip_question to skip
          const normalizedType = type === 'skip_question' ? 'skip' : type;
          
          if (!lifelineMap[normalizedType]) {
            lifelineMap[normalizedType] = 0;
          }
          lifelineMap[normalizedType] += quantity;
          
          console.log(`  - ${type}: ${quantity}`);
        });
      }
      
      console.log('📦 Aggregated lifelines:', lifelineMap);
      
      // ✅ Convert to array format for display
      const aggregatedLifelines = Object.entries(lifelineMap).map(([type, quantity]) => ({
        lifeline_type: type,
        quantity
      }));
      
      setUserLifelines(aggregatedLifelines);
    } catch (error) {
      console.error('❌ Error loading user lifelines:', error);
      setUserLifelines([]);
    }
  };

  const updateCountdown = () => {
    if (!tournament) return;

    // ✅ FIX: Use server time instead of device time for accurate synchronization
    const now = Date.now() + serverTimeOffset;
    const startTime = new Date(tournament.start_time).getTime();
    const distance = startTime - now;

    console.log('⏰ Countdown update:', {
      serverOffset: serverTimeOffset,
      now: new Date(now).toISOString(),
      startTime: new Date(startTime).toISOString(),
      distance: distance,
      minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
      seconds: Math.floor((distance % (1000 * 60)) / 1000)
    });

    if (distance <= 0) {
      if (!hasRedirectedRef.current && !gameHasStarted) {
        setGameHasStarted(true);
        hasRedirectedRef.current = true;
        console.log('🎮 Tournament starting! Redirecting to game...');
        // Play start sound before redirecting
        audioManager.play('correctAnswer');
        // ✅ CRITICAL: Add sync delay
        setTimeout(() => {
          navigate(`/tournament-game?tournamentId=${tournamentId}`, { replace: true });
        }, 500);
      }
      return;
    }

    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((distance % (1000 * 60)) / 1000);

    setTimeLeft({ minutes, seconds });
  };

  const handleBuyLifelines = () => {
    setShowLifelineModal(true);
  };

  const handlePurchaseSuccess = async () => {
    // Reload user profile and lifelines after purchase
    if (userProfile?.id) {
      console.log('🔄 RELOADING USER DATA AFTER PURCHASE...');
      const updatedProfile = await authHelpers.getProfile(userProfile.id);
      setUserProfile(updatedProfile);
      setUserBalance(updatedProfile.total_winnings || 0); // ✅ FIX: Update balance after purchase
      await loadUserLifelines(userProfile.id);
      console.log('✅ USER DATA RELOADED, New Balance:', updatedProfile.total_winnings);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 font-semibold">Loading tournament...</p>
        </div>
      </div>
    );
  }

  if (loadingError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md text-center">
          <i className="ri-error-warning-line text-5xl text-red-500 mb-4"></i>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Error Loading Tournament</h2>
          <p className="text-gray-600 mb-6">{loadingError}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-purple-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-purple-700 transition-colors whitespace-nowrap"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <div className="max-w-3xl w-full">
        {/* Main Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border-2 border-blue-200">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 p-6 sm:p-8 text-white text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-black/10"></div>
            <div className="relative z-10">
              <div className="w-16 h-16 sm:w-24 sm:h-24 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mx-auto mb-3 sm:mb-4 animate-pulse">
                <i className="ri-trophy-line text-3xl sm:text-5xl"></i>
              </div>
              <h1 className="text-2xl sm:text-4xl font-bold mb-2">
                {tournament?.title || tournament?.name || 'Tournament'}
              </h1>
              <p className="text-white/90 text-base sm:text-lg">Get Ready to Compete!</p>
            </div>
          </div>

          <div className="p-4 sm:p-8">
            {/* Countdown Timer */}
            <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-4 sm:p-8 mb-4 sm:mb-6 text-white">
              <div className="text-center">
                <div className="text-xs sm:text-sm font-semibold mb-3 sm:mb-4 uppercase tracking-wide">Game Starts In</div>
                <div className="flex items-center justify-center gap-3 sm:gap-6">
                  <div className="bg-white/20 backdrop-blur-sm rounded-2xl px-4 py-3 sm:px-8 sm:py-6 min-w-[80px] sm:min-w-[120px]">
                    <div className="text-4xl sm:text-6xl font-bold mb-1 sm:mb-2">{String(timeLeft.minutes).padStart(2, '0')}</div>
                    <div className="text-xs uppercase tracking-wider">Minutes</div>
                  </div>
                  <div className="text-3xl sm:text-5xl font-bold">:</div>
                  <div className="bg-white/20 backdrop-blur-sm rounded-2xl px-4 py-3 sm:px-8 sm:py-6 min-w-[80px] sm:min-w-[120px]">
                    <div className="text-4xl sm:text-6xl font-bold mb-1 sm:mb-2">{String(timeLeft.seconds).padStart(2, '0')}</div>
                    <div className="text-xs uppercase tracking-wider">Seconds</div>
                  </div>
                </div>
                
                {/* ✅ NEW: Loading indicator when pre-loading questions */}
                {timeLeft.minutes === 0 && timeLeft.seconds <= 10 && timeLeft.seconds > 0 && (
                  <div className="mt-4 flex items-center justify-center gap-2">
                    {questionsPreloaded ? (
                      <>
                        <i className="ri-check-line text-2xl"></i>
                        <span className="text-sm font-semibold">Questions Ready!</span>
                      </>
                    ) : (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span className="text-sm font-semibold">Loading questions...</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* User's Lifelines */}
            {userLifelines.length > 0 && (
              <div className="bg-gradient-to-r from-purple-50 to-pink-50 border-2 border-purple-300 rounded-2xl p-4 sm:p-6 mb-4 sm:mb-6">
                <div className="flex items-center gap-2 mb-4">
                  <i className="ri-heart-line text-purple-600 text-xl"></i>
                  <h3 className="font-bold text-gray-900">Your Lifelines</h3>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {(() => {
                    const fiftyFiftyLifeline = userLifelines.find(l => l.lifeline_type === 'fifty_fifty');
                    const skipLifeline = userLifelines.find(l => l.lifeline_type === 'skip' || l.lifeline_type === 'skip_question');
                    const extraTimeLifeline = userLifelines.find(l => l.lifeline_type === 'extra_time');
                    const hintLifeline = userLifelines.find(l => l.lifeline_type === 'hint');

                    return (
                      <>
                        {fiftyFiftyLifeline && fiftyFiftyLifeline.quantity > 0 && (
                          <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-purple-200">
                            <div className="text-2xl mb-1">🎯</div>
                            <div className="text-xs font-semibold text-gray-700 mb-1">50:50</div>
                            <div className="text-xs text-purple-600 font-bold">x{fiftyFiftyLifeline.quantity}</div>
                          </div>
                        )}
                        
                        {hintLifeline && hintLifeline.quantity > 0 && (
                          <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-purple-200">
                            <div className="text-2xl mb-1">💡</div>
                            <div className="text-xs font-semibold text-gray-700 mb-1">Hint</div>
                            <div className="text-xs text-purple-600 font-bold">x{hintLifeline.quantity}</div>
                          </div>
                        )}
                        
                        {skipLifeline && skipLifeline.quantity > 0 && (
                          <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-purple-200">
                            <div className="text-2xl mb-1">⏭️</div>
                            <div className="text-xs font-semibold text-gray-700 mb-1">Skip</div>
                            <div className="text-xs text-purple-600 font-bold">x{skipLifeline.quantity}</div>
                          </div>
                        )}
                        
                        {extraTimeLifeline && extraTimeLifeline.quantity > 0 && (
                          <div className="bg-white rounded-xl p-3 text-center shadow-sm border border-purple-200">
                            <div className="text-2xl mb-1">⏰</div>
                            <div className="text-xs font-semibold text-gray-700 mb-1">Extra Time</div>
                            <div className="text-xs text-purple-600 font-bold">x{extraTimeLifeline.quantity}</div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* ✅ FIX: Show lifelines section even if user has none */}
            {userLifelines.length === 0 && (
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 border-2 border-gray-300 rounded-2xl p-4 sm:p-6 mb-4 sm:mb-6">
                <div className="flex items-center gap-2 mb-4">
                  <i className="ri-heart-line text-gray-600 text-xl"></i>
                  <h3 className="font-bold text-gray-900">Your Lifelines</h3>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {tournament?.game_type === 'trivia' && (
                    <div className="bg-white rounded-xl p-3 text-center border-2 border-gray-200 opacity-50">
                      <i className="ri-contrast-2-line text-2xl text-gray-400 mb-2"></i>
                      <div className="text-xs font-semibold text-gray-700">50:50</div>
                      <div className="text-lg font-bold text-gray-400">None</div>
                    </div>
                  )}
                  {/* ✅ ADD: Show hint for word puzzle when no lifelines */}
                  {tournament?.game_type === 'word_puzzle' && (
                    <div className="bg-white rounded-xl p-3 text-center border-2 border-gray-200 opacity-50">
                      <i className="ri-lightbulb-line text-2xl text-gray-400 mb-2"></i>
                      <div className="text-xs font-semibold text-gray-700">Hint</div>
                      <div className="text-lg font-bold text-gray-400">None</div>
                    </div>
                  )}
                  <div className="bg-white rounded-xl p-3 text-center border-2 border-gray-200 opacity-50">
                    <i className="ri-skip-forward-line text-2xl text-gray-400 mb-2"></i>
                    <div className="text-xs font-semibold text-gray-700">Skip</div>
                    <div className="text-lg font-bold text-gray-400">None</div>
                  </div>
                  <div className="bg-white rounded-xl p-3 text-center border-2 border-gray-200 opacity-50">
                    <i className="ri-time-line text-2xl text-gray-400 mb-2"></i>
                    <div className="text-xs font-semibold text-gray-700">Extra Time</div>
                    <div className="text-lg font-bold text-gray-400">None</div>
                  </div>
                </div>
                <div className="mt-4 text-center">
                  <p className="text-sm text-gray-600">You don't have any lifelines yet!</p>
                  <p className="text-xs text-gray-500 mt-1">Buy some below to help you in the tournament</p>
                </div>
              </div>
            )}

            {/* Buy Lifelines Button */}
            <button
              onClick={handleBuyLifelines}
              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white py-4 rounded-2xl font-bold text-lg hover:from-purple-700 hover:to-pink-700 transition-all transform hover:scale-105 mb-4 sm:mb-6 whitespace-nowrap cursor-pointer"
            >
              <i className="ri-shopping-cart-line mr-2"></i>
              Buy Lifelines for Tournament
            </button>

            {/* Tournament Info */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-4 text-center border-2 border-blue-200">
                <i className="ri-group-line text-2xl sm:text-3xl text-blue-600 mb-2"></i>
                <div className="text-xs sm:text-sm text-gray-600 mb-1">Participants</div>
                <div className="text-2xl sm:text-3xl font-bold text-blue-600">{participants}</div>
              </div>
              <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-2xl p-4 text-center border-2 border-green-200">
                <i className="ri-money-dollar-circle-line text-2xl sm:text-3xl text-green-600 mb-2"></i>
                <div className="text-xs sm:text-sm text-gray-600 mb-1">Entry Fee</div>
                <div className="text-2xl sm:text-3xl font-bold text-green-600">₦{tournament?.entry_fee || 0}</div>
              </div>
            </div>

            {/* Your Balance Card */}
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-2xl p-4 text-center border-2 border-purple-200 mb-4 sm:mb-6">
              <i className="ri-wallet-3-line text-2xl sm:text-3xl text-purple-600 mb-2"></i>
              <div className="text-xs sm:text-sm text-gray-600 mb-1">Your Balance</div>
              <div className="text-2xl sm:text-3xl font-bold text-purple-600">₦{userBalance?.toLocaleString() || '0'}</div>
            </div>

            {/* Quick Tips */}
            <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-300 rounded-2xl p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-3">
                <i className="ri-lightbulb-line text-yellow-600 text-xl"></i>
                <h3 className="font-bold text-gray-900">Quick Tips</h3>
              </div>
              <ul className="space-y-2 text-sm text-gray-700">
                <li className="flex items-start gap-2">
                  <i className="ri-check-line text-green-600 mt-0.5"></i>
                  <span>Stay focused and read each question carefully</span>
                </li>
                <li className="flex items-start gap-2">
                  <i className="ri-check-line text-green-600 mt-0.5"></i>
                  <span>Use your lifelines wisely - they can save you!</span>
                </li>
                <li className="flex items-start gap-2">
                  <i className="ri-check-line text-green-600 mt-0.5"></i>
                  <span>Speed matters - faster correct answers score higher</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Lifeline Purchase Modal */}
      <LifelinePurchaseModal
        isOpen={showLifelineModal}
        onClose={() => setShowLifelineModal(false)}
        userId={userProfile?.id || null}
        userBalance={userBalance}
        gameType={tournament?.game_type === 'word_puzzle' ? 'word_puzzle' : 'trivia'}
        onPurchaseSuccess={handlePurchaseSuccess}
      />
    </div>
  );
}
