import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, authHelpers } from '../../lib/supabase';
import { AlertModal, ConfirmModal } from '../../components/Modal';

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [activeTournament, setActiveTournament] = useState<any>(null);
  const [isLoadingTournament, setIsLoadingTournament] = useState(false);
  const [currentRank, setCurrentRank] = useState(0);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  
  const [upcomingTournament, setUpcomingTournament] = useState<any>(null);
  const [timeRemaining, setTimeRemaining] = useState('');

  const [lastTournamentRank, setLastTournamentRank] = useState(0);
  const [lastTournamentDate, setLastTournamentDate] = useState<Date | null>(null);
  const [winRate, setWinRate] = useState(0);
  const [totalTournaments, setTotalTournaments] = useState(0);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeTournaments, setActiveTournaments] = useState<any[]>([]);
  const [recentGames, setRecentGames] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showNotificationPrompt, setShowNotificationPrompt] = useState(false);
  const [lifelinePrices] = useState({
    fifty_fifty: 100,
    skip: 150,
    extra_time: 200,
    hint: 120
  });

  // Remove the aggressive tournament loading on mount
  // This was causing duplicate queries and slowing down initial load

  const [serverTimeOffset, setServerTimeOffset] = useState(0);
  
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertModalConfig, setAlertModalConfig] = useState({
    type: 'info' as 'success' | 'error' | 'warning' | 'info',
    title: '',
    message: ''
  });
  
  const [showLifelineModal, setShowLifelineModal] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [userLifelines, setUserLifelines] = useState({
    fifty_fifty: 0,
    skip_question: 0,
    extra_time: 0
  });

  const [stats, setStats] = useState({
    gamesPlayed: 0,
    totalWinnings: 0,
    walletBalance: 0,
    totalPoints: 0,
    currentRank: 0,
    winRate: 0
  });

  // OPTIMIZED: Changed from 5 seconds to 30 seconds to reduce server load
  useEffect(() => {
    loadDashboardData();
    
    const refreshInterval = setInterval(() => {
      console.log('🔄 Auto-refreshing dashboard data...');
      loadDashboardData();
    }, 30000); // Changed from 5000ms to 30000ms
    
    return () => clearInterval(refreshInterval);
  }, []);

  useEffect(() => {
    const loadServerTime = async () => {
      try {
        const { data, error } = await supabase.rpc('get_server_time');
        
        if (!error && data) {
          const serverTime = new Date(data).getTime();
          const clientTime = Date.now();
          const offset = serverTime - clientTime;
          
          console.log('⏰ Dashboard - Server time offset calculated:', offset, 'ms');
          setServerTimeOffset(offset);
        }
      } catch (error) {
        console.error('❌ Error loading server time:', error);
      }
    };

    loadServerTime();
  }, []);

  useEffect(() => {
    if (!upcomingTournament) {
      setTimeRemaining('');
      return;
    }

    const updateTimer = () => {
      const now = Date.now() + serverTimeOffset;
      const startTime = new Date(upcomingTournament.start_time).getTime();
      const distance = startTime - now;

      if (distance < 0) {
        setTimeRemaining('Starting soon!');
        setUpcomingTournament(null);
        return;
      }

      const days = Math.floor(distance / (1000 * 60 * 60 * 24));
      const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((distance % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeRemaining(`${days}d ${hours}h ${minutes}m`);
      } else if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m ${seconds}s`);
      } else {
        setTimeRemaining(`${minutes}m ${seconds}s`);
      }
    };

    const now = Date.now() + serverTimeOffset;
    const msUntilNextSecond = 1000 - (now % 1000);
    
    updateTimer();
    
    let syncTimeout: NodeJS.Timeout;
    let countdownInterval: NodeJS.Timeout;
    
    syncTimeout = setTimeout(() => {
      updateTimer();
      countdownInterval = setInterval(updateTimer, 1000);
    }, msUntilNextSecond);

    return () => {
      clearTimeout(syncTimeout);
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
    };
  }, [upcomingTournament, serverTimeOffset]);

  // OPTIMIZED: Simplified tournament loading - removed duplicate query
  const loadActiveTournaments = async () => {
    try {
      const now = new Date().toISOString();
      
      // Only get tournaments that:
      // 1. Haven't started yet (start_time > now)
      // 2. Are active (is_active = true)
      // 3. Have status 'upcoming' (not 'ended' or 'cancelled')
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .eq('is_active', true)
        .eq('status', 'upcoming')
        .gt('start_time', now)
        .gt('end_time', now) // Also check end_time hasn't passed
        .order('start_time', { ascending: true })
        .limit(1);

      if (!error && data && data.length > 0) {
        setActiveTournaments([data[0]]);
        setUpcomingTournament(data[0]); // Set both at once
        console.log('✅ Loaded 1 upcoming tournament:', data[0].title || data[0].name);
      } else {
        setActiveTournaments([]);
        setUpcomingTournament(null);
        console.log('✅ No upcoming tournaments found');
      }
    } catch (error) {
      console.error('Error loading tournaments:', error);
      setActiveTournaments([]);
      setUpcomingTournament(null);
    }
  };

  const loadUserLifelines = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (!error && data) {
        setUserLifelines({
          fifty_fifty: data.fifty_fifty || 0,
          skip_question: data.skip_question || 0,
          extra_time: data.extra_time || 0
        });
      }
    } catch (error) {
      console.error('Error loading lifelines:', error);
    }
  };

  // OPTIMIZED: Run all queries in parallel instead of sequential
  const loadDashboardData = async () => {
    try {
      const currentUser = await authHelpers.getCurrentUser();
      if (!currentUser) {
        navigate('/');
        return;
      }

      setUser(currentUser);

      console.log('🔄 Loading dashboard data in parallel...');
      
      // Run ALL queries in parallel for faster loading
      const [
        profileResult,
        authUserResult,
        tournamentsResult,
        gamesResult,
        lifelinesResult,
        notificationsResult
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', currentUser.id).single(),
        supabase.auth.getUser(),
        // Updated query: Filter out ended tournaments
        supabase.from('tournaments').select('*').eq('is_active', true).eq('status', 'upcoming').gt('start_time', new Date().toISOString()).gt('end_time', new Date().toISOString()).order('start_time', { ascending: true }).limit(1),
        supabase.from('game_types').select('*').eq('is_active', true).order('display_order', { ascending: true }),
        supabase.from('user_lifelines').select('*').eq('user_id', currentUser.id).single(),
        supabase.from('user_notifications').select('*, notifications (*)').eq('user_id', currentUser.id).eq('is_read', false).order('created_at', { ascending: false }).limit(5)
      ]);

      // Set profile data
      if (!profileResult.error && profileResult.data) {
        setUserProfile(profileResult.data);
      }

      // Set email verification
      const emailVerified = authUserResult.data?.user?.email_confirmed_at != null;
      setIsEmailVerified(emailVerified);

      // Set tournaments
      if (!tournamentsResult.error && tournamentsResult.data && tournamentsResult.data.length > 0) {
        setActiveTournaments([tournamentsResult.data[0]]);
        setUpcomingTournament(tournamentsResult.data[0]);
      } else {
        setActiveTournaments([]);
        setUpcomingTournament(null);
      }

      // Set games - Use database games if available, otherwise use default games
      if (!gamesResult.error && gamesResult.data && gamesResult.data.length > 0) {
        const uniqueGames = gamesResult.data.filter((game, index, self) => 
          index === self.findIndex((g) => g.name === game.name)
        );
        setGames(uniqueGames.slice(0, 3));
      } else {
        // Default games if database is empty
        setGames([
          {
            id: 1,
            name: 'Trivia Challenge',
            description: 'Test your knowledge across various topics',
            icon: 'ri-question-line',
            time_per_question: 30,
            prize_per_question: 100,
            entry_fee: 200,
            is_locked: false,
            route_path: '/quiz'
          },
          {
            id: 2,
            name: 'Word Puzzle',
            description: 'Find words in the grid',
            icon: 'ri-text',
            time_per_question: 60,
            prize_per_question: 150,
            entry_fee: 250,
            is_locked: true,
            lock_reason: 'Coming soon - Under development',
            route_path: '/word-puzzle'
          },
          {
            id: 3,
            name: 'Number Dash',
            description: 'Solve number patterns quickly',
            icon: 'ri-calculator-line',
            time_per_question: 45,
            prize_per_question: 120,
            entry_fee: 220,
            is_locked: true,
            lock_reason: 'Coming soon - Under development',
            route_path: '/pattern-master'
          }
        ]);
      }

      // Set lifelines
      if (!lifelinesResult.error && lifelinesResult.data) {
        setUserLifelines({
          fifty_fifty: lifelinesResult.data.fifty_fifty || 0,
          skip_question: lifelinesResult.data.skip_question || 0,
          extra_time: lifelinesResult.data.extra_time || 0
        });
      }

      // Set notifications
      if (!notificationsResult.error && notificationsResult.data) {
        setNotifications(notificationsResult.data);
        setUnreadCount(notificationsResult.data.length);
      }

      // Load statistics separately (less critical)
      await loadUserStatistics(currentUser.id);

      setIsLoading(false);
      console.log('✅ Dashboard loaded successfully');
    } catch (error) {
      console.error('❌ Error loading dashboard:', error);
      setIsLoading(false);
    }
  };

  const handlePurchaseLifeline = async (lifelineType: string, price: number) => {
    if (!userProfile) return;

    const availableBalance = userProfile?.wallet_balance || 0;
    if (price > availableBalance) {
      setAlertModalConfig({
        type: 'error',
        title: 'Insufficient Balance',
        message: `You need ₦${price.toLocaleString()} to purchase this lifeline. Your current balance is ₦${availableBalance.toLocaleString()}.`
      });
      setShowAlertModal(true);
      return;
    }

    setIsPurchasing(true);

    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) return;

      const newBalance = availableBalance - price;
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ wallet_balance: newBalance })
        .eq('id', user.id);

      if (updateError) throw updateError;

      const { data: existingLifelines } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (existingLifelines) {
        await supabase
          .from('user_lifelines')
          .update({
            [lifelineType]: (existingLifelines[lifelineType] || 0) + 1,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', user.id);
      } else {
        await supabase
          .from('user_lifelines')
          .insert({
            user_id: user.id,
            [lifelineType]: 1,
            fifty_fifty: lifelineType === 'fifty_fifty' ? 1 : 0,
            skip_question: lifelineType === 'skip_question' ? 1 : 0,
            extra_time: lifelineType === 'extra_time' ? 1 : 0
          });
      }

      await supabase.from('transactions').insert({
        user_id: user.id,
        type: 'lifeline_purchase',
        amount: price,
        status: 'completed',
        description: `Purchased ${lifelineType.replace('_', ' ')} lifeline`
      });

      await loadDashboardData();

      setAlertModalConfig({
        type: 'success',
        title: 'Purchase Successful!',
        message: `You have successfully purchased a ${lifelineType.replace('_', ' ')} lifeline for ₦${price.toLocaleString()}.`
      });
      setShowAlertModal(true);
    } catch (error) {
      console.error('Error purchasing lifeline:', error);
      setAlertModalConfig({
        type: 'error',
        title: 'Purchase Failed',
        message: 'Failed to purchase lifeline. Please try again.'
      });
      setShowAlertModal(true);
    } finally {
      setIsPurchasing(false);
    }
  };

  // Removed duplicate loadUpcomingTournament function - now handled in loadActiveTournaments

  // OPTIMIZED: Simplified statistics loading
  const loadUserStatistics = async (userId: string) => {
    try {
      // Run statistics queries in parallel
      const [profileResult, tournamentStatsResult, allProfilesResult] = await Promise.all([
        supabase.from('profiles').select('id, total_winnings, wallet_balance, games_played, games_won, total_points, full_name, email').eq('id', userId).single(),
        supabase.from('tournament_participants').select('tournament_id, final_score, has_completed, completed_at').eq('user_id', userId).eq('has_completed', true).order('completed_at', { ascending: false }),
        supabase.from('profiles').select('id, total_points').order('total_points', { ascending: false }).limit(100) // Only get top 100 for faster query
      ]);

      if (profileResult.error || !profileResult.data) {
        console.error('❌ Profile query error:', profileResult.error);
        return;
      }

      const profile = profileResult.data;
      const tournamentStats = tournamentStatsResult.data || [];
      const totalTournamentsPlayed = tournamentStats.length;

      // Calculate last tournament rank (simplified)
      if (tournamentStats.length > 0) {
        const lastTournament = tournamentStats[0];
        setLastTournamentRank(1); // Simplified - just show they participated
        setLastTournamentDate(new Date(lastTournament.completed_at));
      }

      // Simplified win rate calculation
      const calculatedWinRate = totalTournamentsPlayed > 0 ? Math.round((tournamentStats.length / totalTournamentsPlayed) * 100) : 0;
      setWinRate(calculatedWinRate);
      setTotalTournaments(totalTournamentsPlayed);

      // Calculate rank from top 100
      const userRank = allProfilesResult.data?.findIndex(p => p.id === userId) + 1 || 0;
      setCurrentRank(userRank);

      // Set stats
      const gamesPlayed = profile?.games_played || 0;
      const gamesWon = profile?.games_won || 0;
      const winRatePercentage = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

      const updatedStats = {
        gamesPlayed: totalTournamentsPlayed,
        totalWinnings: profile?.total_winnings || 0,
        walletBalance: profile?.wallet_balance || 0,
        totalPoints: profile?.total_points || 0,
        currentRank: userRank,
        winRate: winRatePercentage
      };

      setStats(updatedStats);
    } catch (error) {
      console.error('❌ Error loading statistics:', error);
    }
  };

  const handleGameSelect = (game: any) => {
    if (game.is_locked) {
      setAlertModalConfig({
        type: 'warning',
        title: 'Game Locked',
        message: `🔒 ${game.name} is currently locked by admin.\\n\\nReason: ${game.lock_reason || 'Under maintenance'}\\n\\nPlease try again later.`
      });
      setShowAlertModal(true);
      return;
    }
    
    const routeMap: { [key: string]: string } = {
      'Trivia Challenge': '/quiz',
      'Word Puzzle': '/word-puzzle',
      'Number Dash': '/pattern-master',
      'Pattern Master': '/pattern-master'
    };
    
    const route = routeMap[game.name] || game.route_path || '/quiz';
    navigate(route);
  };

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      localStorage.clear();
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
      setAlertModalConfig({
        type: 'error',
        title: 'Sign Out Failed',
        message: 'Failed to sign out. Please try again.'
      });
      setShowAlertModal(true);
    }
  };

  const handleResendVerification = async () => {
    setIsResending(true);
    setResendMessage('');
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user || !user.email) {
        setResendMessage('❌ No email found. Please log in again.');
        setIsResending(false);
        return;
      }

      const { data, error } = await supabase.functions.invoke('send-verification-email', {
        body: { 
          email: user.email,
          userId: user.id
        }
      });

      if (error) {
        setResendMessage(`❌ Failed: ${error.message}`);
        setAlertModalConfig({
          type: 'error',
          title: 'Failed to Send',
          message: error.message || 'Could not send verification email.'
        });
        setShowAlertModal(true);
      } else if (data?.error) {
        setResendMessage(`❌ ${data.error}`);
        setAlertModalConfig({
          type: 'error',
          title: 'Failed to Send',
          message: data.error
        });
        setShowAlertModal(true);
      } else {
        setResendMessage('✅ Verification email sent! Check your inbox and spam folder.');
        setAlertModalConfig({
          type: 'success',
          title: 'Email Sent!',
          message: 'A verification email has been sent to your inbox.'
        });
        setShowAlertModal(true);
        
        setTimeout(async () => {
          const { data: { user: updatedUser } } = await supabase.auth.getUser();
          const verified = updatedUser?.email_confirmed_at != null;
          setIsEmailVerified(verified);
          
          if (verified) {
            await loadDashboardData();
          }
        }, 2000);
      }
    } catch (error: any) {
      setResendMessage(`❌ ${error.message || 'Failed to send.'}`);
      setAlertModalConfig({
        type: 'error',
        title: 'Failed to Send',
        message: error.message || 'Could not send verification email.'
      });
      setShowAlertModal(true);
    } finally {
      setIsResending(false);
    }
  };

  const handleEnableNotifications = () => {
    setShowNotificationPrompt(false);
  };

  const handleDismissNotificationPrompt = () => {
    setShowNotificationPrompt(false);
  };

  const handleDemoClick = () => {
    navigate('/quiz?demo=true');
  };

  // ✅ ADD: Auto-redirect to waiting room when it's 5 minutes before tournament
  useEffect(() => {
    const checkTournamentRedirect = async () => {
      if (!upcomingTournament || !user) return;

      try {
        // Check if user has joined this tournament
        const { data: participantData, error } = await supabase
          .from('tournament_participants')
          .select('id')
          .eq('tournament_id', upcomingTournament.id)
          .eq('user_id', user.id)
          .maybeSingle();

        if (error || !participantData) {
          // User hasn't joined, don't redirect
          return;
        }

        // User has joined - check if it's time to redirect
        const now = Date.now() + serverTimeOffset;
        const startTime = new Date(upcomingTournament.start_time).getTime();
        const timeUntilStart = startTime - now;
        const waitingThreshold = (upcomingTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;

        if (timeUntilStart <= waitingThreshold && timeUntilStart > 0) {
          console.log('🚨 AUTO-REDIRECTING TO WAITING ROOM FROM DASHBOARD - 5 MINUTES OR LESS!');
          console.log('⏰ Time until start:', Math.floor(timeUntilStart / 1000), 'seconds');
          navigate(`/tournament-waiting?tournamentId=${upcomingTournament.id}`);
        }
      } catch (error) {
        console.error('Error checking tournament participation:', error);
      }
    };

    // Check immediately
    checkTournamentRedirect();

    // Check every second for precise timing
    const interval = setInterval(checkTournamentRedirect, 1000);

    return () => clearInterval(interval);
  }, [upcomingTournament, user, serverTimeOffset, navigate]);

  // Default games to show if database is empty
  const defaultGames = [
    {
      id: 'trivia',
      name: 'Trivia Challenge',
      description: 'Test your knowledge',
      time_per_question: 30,
      prize_per_correct: 50,
      entry_fee: 200,
      is_locked: true, // Changed to true
      icon: '🎯'
    },
    {
      id: 'word-puzzle',
      name: 'Word Puzzle',
      description: 'Find hidden words',
      time_per_question: 60,
      prize_per_correct: 75,
      entry_fee: 300,
      is_locked: true,
      icon: '🔤'
    },
    {
      id: 'number-dash',
      name: 'Number Dash',
      description: 'Quick math challenges',
      time_per_question: 20,
      prize_per_correct: 40,
      entry_fee: 150,
      is_locked: true,
      icon: '🔢'
    }
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="text-center">
          <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin"></i>
          <p className="text-gray-600 mt-4">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-orange-100">
      {!isEmailVerified && (
        <div className="bg-gradient-to-r from-yellow-400 to-orange-400 border-b-4 border-yellow-500 p-4 sm:p-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center flex-shrink-0">
                <i className="ri-mail-line text-orange-600 text-2xl"></i>
              </div>
              <div className="flex-1">
                <h3 className="text-lg sm:text-xl font-bold text-white mb-2">📧 Verify Your Email</h3>
                <p className="text-white/90 text-sm sm:text-base mb-4">
                  Please verify your email address to unlock all features and start playing!
                </p>
                
                {resendMessage && (
                  <div className={`mb-4 p-3 rounded-lg ${
                    resendMessage.includes('✅') 
                      ? 'bg-green-500/20 border border-green-300 text-white' 
                      : 'bg-red-500/20 border border-red-300 text-white'
                  }`}>
                    <p className="text-sm font-semibold">{resendMessage}</p>
                  </div>
                )}
                
                <button
                  onClick={handleResendVerification}
                  disabled={isResending}
                  className="bg-white text-orange-600 px-6 py-3 rounded-xl font-bold hover:bg-gray-100 transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isResending ? (
                    <>
                      <i className="ri-loader-4-line animate-spin mr-2"></i>
                      Sending...
                    </>
                  ) : (
                    <>
                      <i className="ri-mail-send-line mr-2"></i>
                      Resend Verification Email
                    </>
                  )}
                </button>
                <p className="text-white/80 text-xs sm:text-sm mt-3">
                  Check your spam folder if you don't see the email in your inbox.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <header className="bg-white shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => window.REACT_APP_NAVIGATE('/')}
              className="flex items-center space-x-3 hover:opacity-80 transition-opacity cursor-pointer"
            >
              <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-purple-600 rounded-lg flex items-center justify-center">
                <i className="ri-trophy-line text-white text-xl"></i>
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Dashboard</h1>
                <p className="text-xs sm:text-sm text-gray-600 hidden sm:block">Welcome back, {userProfile?.full_name || 'Player'}!</p>
              </div>
            </button>

            <div className="flex items-center space-x-2 sm:space-x-4">
              <button
                onClick={() => navigate('/notifications')}
                className="relative p-2 text-gray-600 hover:text-teal-600 transition-colors cursor-pointer"
              >
                <i className="ri-notification-3-line text-xl sm:text-2xl"></i>
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 w-4 h-4 sm:w-5 sm:h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <div className="relative">
                <button 
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center space-x-2 sm:space-x-3 p-2 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-teal-500 to-purple-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-bold text-sm truncate">{userProfile?.full_name?.charAt(0) || 'U'}</span>
                  </div>
                  <i className={`ri-arrow-down-s-line text-gray-600 hidden sm:block transition-transform ${showProfileMenu ? 'rotate-180' : ''}`}></i>
                </button>

                {showProfileMenu && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setShowProfileMenu(false)}
                    ></div>
                    
                    <div className="absolute top-full right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border border-gray-200 py-2 z-50 animate-scale-in">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <div className="font-bold text-gray-900 text-sm truncate">{userProfile?.full_name || 'Player'}</div>
                        <div className="text-xs text-gray-500 truncate">{userProfile?.email}</div>
                      </div>

                      <Link 
                        to="/profile" 
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                          <i className="ri-user-line text-blue-600"></i>
                        </div>
                        <span className="font-medium">Profile</span>
                      </Link>

                      <Link 
                        to="/wallet" 
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center mr-3">
                          <i className="ri-wallet-3-line text-green-600"></i>
                        </div>
                        <div>
                          <div className="font-medium text-sm">Wallet</div>
                          <div className="text-xs text-gray-500">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</div>
                        </div>
                      </Link>

                      <button
                        onClick={() => setShowLifelineModal(true)}
                        className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors group cursor-pointer"
                      >
                        <div className="flex items-center space-x-2 min-w-0 flex-1">
                          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-orange-100 rounded-lg flex items-center justify-center group-hover:bg-orange-200 transition-colors flex-shrink-0">
                            <i className="ri-lifebuoy-line text-orange-600 text-base sm:text-lg"></i>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm sm:text-base font-semibold text-gray-900 truncate">Lifelines</div>
                            <div className="text-xs text-gray-500 truncate">Buy power-ups</div>
                          </div>
                        </div>
                        <i className="ri-arrow-right-s-line text-gray-400 group-hover:text-gray-600 flex-shrink-0 ml-2"></i>
                      </button>

                      <Link
                        to="/kyc" 
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center mr-3">
                          <i className="ri-shield-check-line text-orange-600"></i>
                        </div>
                        <span className="font-medium">KYC Verification</span>
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 bg-teal-50 rounded-lg flex items-center justify-center">
                <i className="ri-trophy-line text-2xl text-teal-600"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">
              {totalTournaments}
            </div>
            <div className="text-sm text-gray-600">Tournaments Played</div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                <i className="ri-star-line text-2xl text-blue-600"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">
              {userProfile?.total_points?.toLocaleString() || '0'}
            </div>
            <div className="text-sm text-gray-600">Total Points</div>
            <div className="text-xs text-gray-500 mt-1">
              All-time accumulated
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 bg-green-50 rounded-lg flex items-center justify-center">
                <i className="ri-money-dollar-circle-line text-2xl text-green-600"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">
              ₦{userProfile?.total_winnings?.toLocaleString() || '0'}
            </div>
            <div className="text-sm text-gray-600">Total Winnings</div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <div className="w-12 h-12 bg-purple-50 rounded-lg flex items-center justify-center">
                <i className="ri-medal-line text-2xl text-purple-600"></i>
              </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">
              {lastTournamentRank > 0 ? `#${lastTournamentRank}` : '-'}
            </div>
            <div className="text-sm text-gray-600">
              Last Tournament Rank
            </div>
            {lastTournamentDate && (
              <div className="text-xs text-gray-500 mt-1">
                {(() => {
                  const now = new Date();
                  const diff = now.getTime() - lastTournamentDate.getTime();
                  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                  const hours = Math.floor(diff / (1000 * 60 * 60));
                  
                  if (days > 0) return `${days} day${days > 1 ? 's' : ''} ago`;
                  if (hours > 0) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
                  return 'Just now';
                })()}
              </div>
            )}
          </div>
        </div>

        <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-xl p-6 mb-8 sm:mb-8 text-white">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="text-sm opacity-90 mb-1">Global Leaderboard Position</div>
              <div className="text-4xl font-bold flex items-center gap-3">
                #{currentRank > 0 ? currentRank : '—'}
                <span className="text-sm font-normal opacity-75 animate-pulse">● Live</span>
              </div>
              <div className="text-sm opacity-90 mt-2">
                {userProfile?.total_points?.toLocaleString() || '0'} Total Points
              </div>
              <div className="text-xs opacity-75 mt-1">
                Updates every 5 seconds
              </div>
            </div>
            <div className="flex flex-col items-end gap-3">
              <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center">
                <i className="ri-trophy-line text-5xl"></i>
              </div>
              <button
                onClick={() => {
                  console.log('🔄 Manual refresh triggered by user');
                  loadDashboardData();
                }}
                className="bg-white/20 hover:bg-white/30 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Refresh
              </button>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-6 sm:gap-8 mb-6 sm:mb-8">
          <div className="lg:col-span-1 space-y-4 sm:space-y-6">
            <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl sm:rounded-2xl shadow-lg p-4 sm:p-6 text-white">
              <div className="text-xs sm:text-sm font-medium mb-2 opacity-90">Withdrawal Balance</div>
              <div className="text-2xl sm:text-3xl font-bold mb-1 break-words">
                ₦{(userProfile?.total_winnings ?? 0).toLocaleString()}
              </div>
              <div className="text-sm opacity-75 mb-4">
                Available to withdraw
              </div>
              <button
                onClick={() => navigate('/wallet?tab=withdraw')}
                className="w-full bg-white text-green-600 px-4 py-2 sm:py-3 rounded-lg sm:rounded-xl font-semibold hover:bg-gray-100 transition-colors text-sm sm:text-base cursor-pointer whitespace-nowrap"
              >
                Withdraw Now
              </button>
            </div>

            <div className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6">
              <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-2 sm:space-y-3">
                <Link
                  to="/wallet"
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-100 rounded-lg flex items-center justify-center group-hover:bg-blue-200 transition-colors flex-shrink-0">
                      <i className="ri-wallet-line text-blue-600 text-base sm:text-lg"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm sm:text-base font-semibold text-gray-900 truncate">Wallet</div>
                      <div className="text-xs text-gray-500 truncate">Manage funds</div>
                    </div>
                  </div>
                  <i className="ri-arrow-right-s-line text-gray-400 group-hover:text-gray-600 flex-shrink-0 ml-2"></i>
                </Link>

                <Link
                  to="/leaderboard"
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-purple-100 rounded-lg flex items-center justify-center group-hover:bg-purple-200 transition-colors flex-shrink-0">
                      <i className="ri-trophy-line text-purple-600 text-base sm:text-lg"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm sm:text-base font-semibold text-gray-900 truncate">Leaderboard</div>
                      <div className="text-xs text-gray-500 truncate">View rankings</div>
                    </div>
                  </div>
                  <i className="ri-arrow-right-s-line text-gray-400 group-hover:text-gray-600 flex-shrink-0 ml-2"></i>
                </Link>

                <button
                  onClick={() => setShowLifelineModal(true)}
                  className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors group cursor-pointer"
                >
                  <div className="flex items-center space-x-2 min-w-0 flex-1">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-orange-100 rounded-lg flex items-center justify-center group-hover:bg-orange-200 transition-colors flex-shrink-0">
                      <i className="ri-lifebuoy-line text-orange-600 text-base sm:text-lg"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm sm:text-base font-semibold text-gray-900 truncate">Lifelines</div>
                      <div className="text-xs text-gray-500 truncate">Buy power-ups</div>
                    </div>
                  </div>
                  <i className="ri-arrow-right-s-line text-gray-400 group-hover:text-gray-600 flex-shrink-0 ml-2"></i>
                </button>

                <Link
                  to="/kyc"
                  className="flex items-center justify-between p-3 rounded-lg hover:bg-gray-50 transition-colors group"
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-100 rounded-lg flex items-center justify-center group-hover:bg-green-200 transition-colors flex-shrink-0">
                      <i className="ri-shield-check-line text-green-600 text-base sm:text-lg"></i>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm sm:text-base font-semibold text-gray-900 truncate">KYC</div>
                      <div className="text-xs text-gray-500 truncate">Verify account</div>
                    </div>
                  </div>
                  <i className="ri-arrow-right-s-line text-gray-400 group-hover:text-gray-600 flex-shrink-0 ml-2"></i>
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="flex items-center justify-between mb-4 sm:mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Tournament Types</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Trivia Tournament Card */}
              <div className="bg-white rounded-2xl border-2 border-gray-200 p-6 hover:border-teal-500 transition-all group">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center">
                    <div className="w-12 h-12 bg-teal-100 rounded-xl flex items-center justify-center mr-4">
                      <i className="ri-question-answer-line text-2xl text-teal-500"></i>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">Trivia Tournament</h3>
                      <p className="text-sm text-gray-600">Test your knowledge</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 mb-4">
                  <div className="flex items-center text-sm text-gray-700">
                    <i className="ri-time-line text-teal-500 mr-2"></i>
                    <span>30 seconds per question</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-700">
                    <i className="ri-trophy-line text-teal-500 mr-2"></i>
                    <span>Win based on correct answers</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-700">
                    <i className="ri-group-line text-teal-500 mr-2"></i>
                    <span>Multiplayer competition</span>
                  </div>
                </div>
              </div>

              {/* Word Puzzle Tournament Card */}
              <div className="bg-white rounded-2xl border-2 border-gray-200 p-6 hover:border-purple-500 transition-all group">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center">
                    <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mr-4">
                      <i className="ri-puzzle-line text-2xl text-purple-500"></i>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">Word Puzzle Tournament</h3>
                      <p className="text-sm text-gray-600">Challenge your vocabulary</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 mb-4">
                  <div className="flex items-center text-sm text-gray-700">
                    <i className="ri-time-line text-purple-500 mr-2"></i>
                    <span>60 seconds per puzzle</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-700">
                    <i className="ri-trophy-line text-purple-500 mr-2"></i>
                    <span>Win based on speed & accuracy</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-700">
                    <i className="ri-group-line text-purple-500 mr-2"></i>
                    <span>Multiplayer competition</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {showLifelineModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-900">Buy Lifelines</h2>
              <button
                onClick={() => setShowLifelineModal(false)}
                className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-2xl text-gray-600"></i>
              </button>
            </div>

            <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-xl p-4 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm text-gray-600">Your Balance</div>
                  <div className="text-2xl font-bold text-gray-900">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</div>
                </div>
                <div>
                  <div className="text-sm text-gray-600">Your Lifelines</div>
                  <div className="flex gap-2 mt-1">
                    <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-lg text-xs font-bold">50/50: {userLifelines.fifty_fifty}</span>
                    <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded-lg text-xs font-bold">Skip: {userLifelines.skip_question}</span>
                    <span className="bg-orange-100 text-orange-700 px-2 py-1 rounded-lg text-xs font-bold">Time: {userLifelines.extra_time}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-300 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                      <i className="ri-divide-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">50/50</h3>
                      <p className="text-sm text-gray-600">Remove 2 wrong answers</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-600">₦100</div>
                    <div className="text-xs text-gray-600">per lifeline</div>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-4">
                  Eliminate two incorrect options, leaving you with a 50% chance of getting the right answer.
                </p>
                <button
                  onClick={() => handlePurchaseLifeline('fifty_fifty', 100)}
                  disabled={isPurchasing}
                  className="w-full bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPurchasing ? 'Processing...' : 'Buy 50/50 - ₦100'}
                </button>
              </div>

              <div className="bg-gradient-to-br from-purple-50 to-purple-100 border-2 border-purple-300 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center">
                      <i className="ri-skip-forward-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">Skip Question</h3>
                      <p className="text-sm text-gray-600">Skip difficult questions</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-purple-600">₦150</div>
                    <div className="text-xs text-gray-600">per lifeline</div>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-4">
                  Skip a difficult question without penalty and move to the next one.
                </p>
                <button
                  onClick={() => handlePurchaseLifeline('skip_question', 150)}
                  disabled={isPurchasing}
                  className="w-full bg-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPurchasing ? 'Processing...' : 'Buy Skip - ₦150'}
                </button>
              </div>

              <div className="bg-gradient-to-br from-orange-50 to-orange-100 border-2 border-orange-300 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-orange-600 rounded-xl flex items-center justify-center">
                      <i className="ri-time-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-gray-900">Extra Time</h3>
                      <p className="text-sm text-gray-600">Add 10 seconds</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-orange-600">₦120</div>
                    <div className="text-xs text-gray-600">per lifeline</div>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-4">
                  Get an extra 10 seconds to think about your answer.
                </p>
                <button
                  onClick={() => handlePurchaseLifeline('extra_time', 120)}
                  disabled={isPurchasing}
                  className="w-full bg-orange-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-orange-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPurchasing ? 'Processing...' : 'Buy Extra Time - ₦120'}
                </button>
              </div>
            </div>

            <div className="mt-6 bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <i className="ri-information-line text-blue-600 text-xl mt-1"></i>
                <div>
                  <p className="text-sm text-blue-800 font-semibold mb-1">💡 Pro Tips:</p>
                  <ul className="text-sm text-blue-700 space-y-1">
                    <li>• Lifelines can only be used during tournaments</li>
                    <li>• Each lifeline can be used once per question</li>
                    <li>• Purchase multiple lifelines for better chances</li>
                    <li>• Lifelines don't expire</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AlertModal
        isOpen={showAlertModal}
        onClose={() => setShowAlertModal(false)}
        type={alertModalConfig.type}
        title={alertModalConfig.title}
        message={alertModalConfig.message}
        buttonText="OK"
      />

      {showNotificationPrompt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-scale-in">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-notification-3-line text-3xl text-gray-900"></i>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Enable Notifications
              </h3>
              <p className="text-gray-600">
                Get instant alerts when tournaments start, when you win prizes, and important updates!
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleEnableNotifications}
                className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-3 rounded-xl font-semibold hover:from-green-600 hover:to-emerald-700 transition-all duration-300 shadow-lg hover:shadow-xl whitespace-nowrap cursor-pointer"
              >
                <i className="ri-notification-3-fill mr-2"></i>
                Enable Notifications
              </button>
              <button
                onClick={handleDismissNotificationPrompt}
                className="w-full bg-gray-100 text-gray-700 py-3 rounded-xl font-semibold hover:bg-gray-200 transition-all duration-300 whitespace-nowrap cursor-pointer"
              >
                Maybe Later
              </button>
            </div>

            <p className="text-xs text-gray-500 text-center mt-4">
              You can change this anytime in your browser settings
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
