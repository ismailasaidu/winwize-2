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

  useEffect(() => {
    const loadActiveTournament = async () => {
      console.log('🔄 Loading active tournament...');
      setIsLoadingTournament(true);
      
      try {
        const now = new Date().toISOString();
        
        const { data, error } = await supabase
          .from('tournaments')
          .select('*')
          .in('status', ['active', 'upcoming', 'scheduled'])
          .gte('start_time', now)
          .order('start_time', { ascending: true })
          .maybeSingle();

        console.log('📊 Tournament query result:', { data, error });

        if (error) {
          if (error.code === 'PGRST116') {
            console.log('ℹ️ No active tournament found (expected)');
          } else {
            console.log('ℹ️ Tournament query error:', error.message);
          }
          setActiveTournament(null);
          return;
        }

        if (data) {
          const nowTime = new Date();
          const startTime = new Date(data.start_time);
          const endTime = new Date(data.end_time);

          console.log('⏰ Tournament times:', {
            now: nowTime.toLocaleString(),
            startTime: startTime.toLocaleString(),
            endTime: endTime.toLocaleString(),
            status: data.status
          });

          if (endTime < nowTime) {
            console.log('⏰ Tournament has ended, not displaying:', data.name);
            setActiveTournament(null);
            return;
          }

          if ((data.status === 'upcoming' || data.status === 'scheduled') && startTime < new Date(nowTime.getTime() - 60 * 60 * 1000)) {
            console.log('⏰ Tournament start time has passed, not displaying:', data.name);
            setActiveTournament(null);
            return;
          }

          console.log('✅ Active tournament loaded:', data.name, 'Status:', data.status);
          setActiveTournament(data);
        } else {
          console.log('ℹ️ No tournament data returned');
          setActiveTournament(null);
        }
      } catch (err) {
        console.error('❌ Error loading tournament:', err);
        setActiveTournament(null);
      } finally {
        console.log('✅ Setting isLoadingTournament to false');
        setIsLoadingTournament(false);
      }
    };

    loadActiveTournament();

    const interval = setInterval(loadActiveTournament, 30000);
    return () => clearInterval(interval);
  }, []);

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

  useEffect(() => {
    loadDashboardData();
    
    const refreshInterval = setInterval(() => {
      console.log('🔄 Auto-refreshing dashboard data...');
      loadDashboardData();
    }, 5000);
    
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

  const loadActiveTournaments = async () => {
    try {
      const now = new Date().toISOString();
      
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .eq('is_active', true)
        .eq('status', 'upcoming')
        .gt('start_time', now)
        .order('start_time', { ascending: true })
        .limit(1);

      if (!error && data && data.length > 0) {
        setActiveTournaments([data[0]]);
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

  const loadDashboardData = async () => {
    try {
      const currentUser = await authHelpers.getCurrentUser();
      if (!currentUser) {
        navigate('/login');
        return;
      }

      setUser(currentUser);

      console.log('🔄 Loading profile for user:', currentUser.id);
      
      const { data: freshProfile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .single();

      if (profileError) {
        console.error('❌ Profile load error:', profileError);
      } else {
        console.log('✅ Profile loaded successfully');
        setUserProfile(freshProfile);
      }

      if (!freshProfile) {
        console.log('⚠️ Using fallback profile load method...');
        const profile = await authHelpers.getProfile(currentUser.id);
        setUserProfile(profile);
      }

      const { data: { user: authUser } } = await supabase.auth.getUser();
      const emailVerified = authUser?.email_confirmed_at != null;
      setIsEmailVerified(emailVerified);

      await loadUserStatistics(currentUser.id);
      await loadUserLifelines(currentUser.id);
      await loadActiveTournaments();
      await loadUpcomingTournament();
      await loadRecentGames(currentUser.id);
      await loadNotifications(currentUser.id);
      await loadGames();

      setIsLoading(false);
    } catch (error) {
      console.error('❌ Error loading dashboard:', error);
      setIsLoading(false);
    }
  };

  const loadUpcomingTournament = async () => {
    try {
      const now = new Date().toISOString();
      
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .eq('is_active', true)
        .eq('status', 'upcoming')
        .gt('start_time', now)
        .order('start_time', { ascending: true })
        .limit(1)
        .single();

      if (!error && data) {
        setUpcomingTournament(data);
      } else {
        setUpcomingTournament(null);
      }
    } catch (error) {
      console.error('Error loading upcoming tournament:', error);
      setUpcomingTournament(null);
    }
  };

  const loadUserStatistics = async (userId: string) => {
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, total_winnings, wallet_balance, games_played, games_won, total_points, full_name, email')
        .eq('id', userId)
        .single();

      if (profileError || !profile) {
        console.error('❌ Profile query error:', profileError);
        return;
      }

      setUserProfile(profile);

      const { data: tournamentStats } = await supabase
        .from('tournament_participants')
        .select('tournament_id, final_score, has_completed, completed_at')
        .eq('user_id', userId)
        .eq('has_completed', true)
        .order('completed_at', { ascending: false });

      const totalTournamentsPlayed = tournamentStats?.length || 0;

      if (tournamentStats && tournamentStats.length > 0) {
        const lastTournament = tournamentStats[0];
        
        const { data: lastTournamentParticipants } = await supabase
          .from('tournament_participants')
          .select('user_id, final_score, time_taken')
          .eq('tournament_id', lastTournament.tournament_id)
          .eq('has_completed', true)
          .order('final_score', { ascending: false })
          .order('time_taken', { ascending: true });

        if (lastTournamentParticipants) {
          const userRankIndex = lastTournamentParticipants.findIndex(p => p.user_id === userId);
          const lastRank = userRankIndex + 1;
          setLastTournamentRank(lastRank);
          setLastTournamentDate(new Date(lastTournament.completed_at));
        }
      }

      let top10Count = 0;
      if (tournamentStats && tournamentStats.length > 0) {
        for (const tournament of tournamentStats) {
          const { data: participants } = await supabase
            .from('tournament_participants')
            .select('user_id, final_score, time_taken')
            .eq('tournament_id', tournament.tournament_id)
            .eq('has_completed', true)
            .order('final_score', { ascending: false })
            .order('time_taken', { ascending: true });

          if (participants) {
            const userRankIndex = participants.findIndex(p => p.user_id === userId);
            const rank = userRankIndex + 1;
            if (rank > 0 && rank <= 10) {
              top10Count++;
            }
          }
        }
      }

      const calculatedWinRate = totalTournamentsPlayed > 0 
        ? Math.round((top10Count / totalTournamentsPlayed) * 100) 
        : 0;
      
      setWinRate(calculatedWinRate);
      setTotalTournaments(totalTournamentsPlayed);

      const { data: allProfiles } = await supabase
        .from('profiles')
        .select('id, total_points')
        .order('total_points', { ascending: false });

      const userRank = allProfiles?.findIndex(p => p.id === userId) + 1 || 0;
      setCurrentRank(userRank);

      const gamesPlayed = profile?.games_played || 0;
      const gamesWon = profile?.games_won || 0;
      const winRatePercentage = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

      const updatedStats = {
        gamesPlayed: totalTournamentsPlayed,
        totalWinnings: profile?.wallet_balance || 0,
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

  const loadRecentGames = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('quiz_results')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && data) {
        setRecentGames(data);
      }
    } catch (error) {
      console.error('Error loading recent games:', error);
    }
  };

  const loadNotifications = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_notifications')
        .select(`
          *,
          notifications (*)
        `)
        .eq('user_id', userId)
        .eq('is_read', false)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && data) {
        setNotifications(data);
        setUnreadCount(data.length);
      }
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const loadGames = async () => {
    try {
      const { data, error } = await supabase
        .from('game_types')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (!error && data) {
        const uniqueGames = data.filter((game, index, self) => 
          index === self.findIndex((g) => g.name === game.name)
        );
        
        setGames(uniqueGames.slice(0, 3));
      }
    } catch (error) {
      console.error('Error loading games:', error);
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
                    <span className="text-white font-bold text-sm sm:text-base">{userProfile?.full_name?.charAt(0) || 'U'}</span>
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
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                          <i className="ri-user-line text-blue-600"></i>
                        </div>
                        <span className="font-medium">Profile</span>
                      </Link>

                      <Link 
                        to="/wallet" 
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                          <i className="ri-wallet-line text-green-600"></i>
                        </div>
                        <div className="flex-1">
                          <div className="font-medium">Wallet</div>
                          <div className="text-xs text-green-600 font-semibold">₦{userProfile?.wallet_balance?.toLocaleString() || '0'}</div>
                        </div>
                      </Link>

                      <Link 
                        to="/kyc" 
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                          <i className="ri-shield-check-line text-purple-600"></i>
                        </div>
                        <span className="font-medium">KYC Verification</span>
                      </Link>

                      {userProfile?.is_admin && (
                        <>
                          <div className="border-t border-gray-100 my-2"></div>
                          <Link 
                            to="/admin" 
                            onClick={() => setShowProfileMenu(false)}
                            className="flex items-center px-4 py-3 text-purple-600 hover:bg-purple-50 transition-colors"
                          >
                            <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                              <i className="ri-admin-line text-purple-600"></i>
                            </div>
                            <span className="font-medium">Admin Panel</span>
                          </Link>
                        </>
                      )}

                      <div className="border-t border-gray-100 my-2"></div>

                      <button 
                        onClick={() => {
                          setShowProfileMenu(false);
                          handleSignOut();
                        }}
                        className="w-full flex items-center px-4 py-3 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      >
                        <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center mr-3">
                          <i className="ri-logout-box-line text-red-600"></i>
                        </div>
                        <span className="font-medium">Sign Out</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {upcomingTournament && timeRemaining && (
          <div className="lg:hidden mb-6 bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-6 text-white shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                  <i className="ri-trophy-line text-2xl"></i>
                </div>
                <div>
                  <div className="text-xs opacity-90 mb-1">Next Tournament</div>
                  <div className="font-bold text-lg">{upcomingTournament.title || upcomingTournament.name}</div>
                </div>
              </div>
            </div>
            
            <div className="bg-white/10 rounded-xl p-4 backdrop-blur-sm">
              <div className="text-xs opacity-90 mb-2">Starts in</div>
              <div className="text-3xl font-bold mb-3">{timeRemaining}</div>
              <div className="flex items-center justify-between text-sm">
                <div>
                  <div className="opacity-80">Prize Pool</div>
                  <div className="font-bold">₦{upcomingTournament.prize_pool?.toLocaleString()}</div>
                </div>
                <div>
                  <div className="opacity-80">Entry Fee</div>
                  <div className="font-bold">₦{upcomingTournament.entry_fee?.toLocaleString()}</div>
                </div>
                <div>
                  <div className="opacity-80">Players</div>
                  <div className="font-bold">{upcomingTournament.current_participants || 0}/{upcomingTournament.max_participants}</div>
                </div>
              </div>
            </div>
            
            <button
              onClick={() => navigate('/')}
              className="w-full mt-4 bg-white text-orange-600 px-6 py-3 rounded-xl font-bold hover:bg-gray-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Join Now
            </button>
          </div>
        )}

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
              ₦{userProfile?.wallet_balance?.toLocaleString() || '0'}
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

        <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-xl p-6 mb-8 text-white">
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
                ₦{(userProfile?.wallet_balance ?? 0).toLocaleString()}
              </div>
              <div className="text-xs opacity-75 mb-4">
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
                  <div className="flex items-center space-x-3 min-w-0 flex-1">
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
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Upcoming Tournaments</h2>
              <Link to="/" className="text-sm sm:text-base text-teal-600 hover:text-teal-700 font-semibold">
                View All →
              </Link>
            </div>

            {activeTournaments.length === 0 ? (
              <div className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 p-8 sm:p-12 text-center">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-calendar-line text-3xl sm:text-4xl text-gray-400"></i>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">No Upcoming Tournaments</h3>
                <p className="text-sm sm:text-base text-gray-600 mb-6">Check back soon for new tournaments!</p>
                <Link
                  to="/"
                  className="inline-block bg-gradient-to-r from-teal-600 to-purple-600 text-white px-6 py-3 rounded-xl font-semibold hover:shadow-lg transition-all text-sm sm:text-base whitespace-nowrap"
                >
                  Browse Games
                </Link>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
                {activeTournaments.map((tournament) => {
                  const nowUTC = Date.now();
                  
                  let startTimeUTC;
                  if (tournament.start_time.includes('Z') || tournament.start_time.includes('+')) {
                    startTimeUTC = new Date(tournament.start_time).getTime();
                  } else {
                    startTimeUTC = new Date(tournament.start_time + 'Z').getTime();
                  }
                  
                  const distance = startTimeUTC - nowUTC;
                  
                  let statusBadge = 'Starting Soon';
                  let statusColor = 'bg-blue-100 text-blue-600';
                  
                  if (distance > 0) {
                    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
                    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
                    const seconds = Math.floor((distance % (1000 * 60)) / 1000);
                    
                    if (days > 0) {
                      statusBadge = `Starts in ${days}d`;
                      statusColor = 'bg-purple-100 text-purple-600';
                    } else if (hours > 0) {
                      statusBadge = `Starts in ${hours}h`;
                      statusColor = 'bg-orange-100 text-orange-600';
                    } else if (minutes > 0) {
                      statusBadge = `Starts in ${minutes}m`;
                      statusColor = 'bg-yellow-100 text-yellow-600';
                    } else {
                      statusBadge = 'Starting Now!';
                      statusColor = 'bg-red-100 text-red-600 animate-pulse';
                    }
                  } else {
                    statusBadge = 'Live Now!';
                    statusColor = 'bg-red-100 text-red-600 animate-pulse';
                  }
                  
                  const startDate = new Date(tournament.start_time);
                  const formattedDate = startDate.toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric',
                    year: 'numeric'
                  });
                  const formattedTime = startDate.toLocaleTimeString('en-US', { 
                    hour: '2-digit', 
                    minute: '2-digit',
                    hour12: true
                  });

                  return (
                    <div key={tournament.id} className="bg-white rounded-xl sm:rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 hover:shadow-lg transition-shadow">
                      <div className="flex items-start justify-between mb-4">
                        <h3 className="text-base sm:text-lg font-bold text-gray-900">
                          {tournament.title || tournament.name || 'Tournament'}
                        </h3>
                        <span className={`${statusColor} px-2 sm:px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap`}>
                          {statusBadge}
                        </span>
                      </div>

                      <div className="bg-gray-50 rounded-lg p-3 mb-4 border border-gray-200">
                        <div className="flex items-center gap-2 text-xs text-gray-600 mb-1">
                          <i className="ri-calendar-line"></i>
                          <span>Tournament Start Time</span>
                        </div>
                        <div className="font-bold text-gray-900 text-sm">
                          {formattedDate} at {formattedTime}
                        </div>
                      </div>

                      <div className="space-y-3 mb-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Prize Pool</span>
                          <span className="font-bold text-green-600">₦{tournament.prize_pool?.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Entry Fee</span>
                          <span className="font-bold text-gray-900">₦{tournament.entry_fee?.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Participants</span>
                          <span className="font-bold text-gray-900">{tournament.current_participants || 0} / {tournament.max_participants}</span>
                        </div>
                      </div>

                      <div className="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-3 mb-4">
                        <div className="text-xs text-gray-600 mb-1">Time Until Start</div>
                        <div className="text-lg font-bold text-gray-900">{(() => {
                          const now = Date.now() + serverTimeOffset;
                          const startTime = new Date(tournament.start_time).getTime();
                          const distance = startTime - now;

                          if (distance < 0) {
                            return 'Starting soon!';
                          }

                          const days = Math.floor(distance / (1000 * 60 * 60 * 24));
                          const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                          const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
                          const seconds = Math.floor((distance % (1000 * 60)) / 1000);

                          if (days > 0) {
                            return `${days}d ${hours}h ${minutes}m`;
                          } else if (hours > 0) {
                            return `${hours}h ${minutes}m ${seconds}s`;
                          } else {
                            return `${minutes}m ${seconds}s`;
                          }
                        })()}</div>
                      </div>

                      <button
                        onClick={() => {
                          navigate('/');
                          setTimeout(() => {
                            const tournamentSection = document.getElementById('tournaments-section');
                            if (tournamentSection) {
                              tournamentSection.scrollIntoView({ behavior: 'smooth' });
                            }
                          }, 100);
                        }}
                        className="block w-full bg-gradient-to-r from-teal-600 to-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all text-sm sm:text-base whitespace-nowrap cursor-pointer"
                      >
                        Join Tournament
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="mb-6 sm:mb-8">
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 sm:mb-6">Available Games</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {games.map((game) => (
              <div
                key={game.id}
                onClick={() => handleGameSelect(game)}
                className={`bg-white rounded-2xl border-2 p-6 transition-all relative ${
                  game.is_locked 
                    ? 'border-red-300 bg-red-50 opacity-75 cursor-not-allowed' 
                    : 'border-blue-200 hover:border-blue-400 hover:shadow-xl hover:scale-105 cursor-pointer'
                }`}
              >
                {game.is_locked && (
                  <div className="absolute top-4 right-4 w-10 h-10 bg-red-600 rounded-full flex items-center justify-center shadow-lg">
                    <i className="ri-lock-fill text-white text-xl"></i>
                  </div>
                )}

                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${
                  game.is_locked ? 'bg-red-100' : 'bg-blue-100'
                }`}>
                  <i className={`${game.icon || 'ri-gamepad-line'} text-3xl ${
                    game.is_locked ? 'text-red-600' : 'text-blue-600'
                  }`}></i>
                </div>
                <h3 className={`text-xl font-bold mb-2 ${
                  game.is_locked ? 'text-red-900' : 'text-gray-900'
                }`}>
                  {game.name}
                </h3>
                <p className={`text-sm mb-4 ${
                  game.is_locked ? 'text-red-700' : 'text-gray-600'
                }`}>
                  {game.is_locked ? game.lock_reason || 'Currently unavailable' : game.description}
                </p>
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold ${
                    game.is_locked ? 'text-red-600' : 'text-green-600'
                  }`}>
                    {game.is_locked ? '🔒 Locked by Admin' : `₦${game.entry_fee || 0} to play`}
                  </span>
                  {!game.is_locked && (
                    <i className="ri-arrow-right-line text-blue-600 text-xl"></i>
                  )}
                </div>
              </div>
            ))}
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
                  <div className="text-2xl font-bold text-gray-900">₦{userProfile?.wallet_balance?.toLocaleString() || '0'}</div>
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
                <i className="ri-notification-3-line text-3xl text-white"></i>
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