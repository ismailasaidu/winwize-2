import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, authHelpers } from '../../lib/supabase';
import SEOHead from '../../components/SEOHead';
import { tournamentNotifications } from '../../utils/tournamentNotifications';
import { AlertModal } from '../../components/Modal';

export default function HomePage() {
  const navigate = useNavigate();
  const [activeTournaments, setActiveTournaments] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [games, setGames] = useState<any[]>([]);

  const [activeTournament, setActiveTournament] = useState<any>(null);
  const [tournamentStatus, setTournamentStatus] = useState<'not_started' | 'active' | 'ended'>('not_started');
  const [timeLeft, setTimeLeft] = useState({ hours: 0, minutes: 0, seconds: 0 });
  const [hasJoinedTournament, setHasJoinedTournament] = useState(false);
  const [hasPlayedTournament, setHasPlayedTournament] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [showJoinSuccess, setShowJoinSuccess] = useState(false);
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);
  const [showKycRequired, setShowKycRequired] = useState(false);
  const [showLifelinesPurchase, setShowLifelinesPurchase] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showTournamentBanner, setShowTournamentBanner] = useState(false);
  const [shouldRedirectToWaiting, setShouldRedirectToWaiting] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [upcomingTournament, setUpcomingTournament] = useState<any>(null);
  const [activeGames, setActiveGames] = useState<any[]>([]);
  const [isLoadingGames, setIsLoadingGames] = useState(true);
  const [gameTypes, setGameTypes] = useState<any[]>([]);
  const [topPlayers, setTopPlayers] = useState<any[]>([]);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(true);
  const [isLoadingTournament, setIsLoadingTournament] = useState(true);
  const [tournamentParticipants, setTournamentParticipants] = useState<any[]>([]);
  const [connectionError, setConnectionError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showDemoMenu, setShowDemoMenu] = useState(false);
  
  // ✅ FIX: Add state for real-time participant count
  const [participantCount, setParticipantCount] = useState(0);
  
  // ✅ ADD: Debug logging for participant count changes
  useEffect(() => {
    console.log('🔢 PARTICIPANT COUNT CHANGED:', participantCount);
  }, [participantCount]);

  // ✅ FIX: Add missing scrolled state
  const [scrolled, setScrolled] = useState(false);
  
  // ✅ FIX: Add missing state variables for tournament description modal
  const [showDescriptionModal, setShowDescriptionModal] = useState(false);
  const [descriptionContent, setDescriptionContent] = useState('');
  
  // ✅ ADD: State for lifeline purchase modal
  const [showLifelineModal, setShowLifelineModal] = useState(false);
  const [userLifelines, setUserLifelines] = useState<any>({});
  const [lifelinePrices, setLifelinePrices] = useState<any>({
    fifty_fifty: 100,
    skip: 150,
    extra_time: 120,
    hint: 80
  });
  const [isPurchasing, setIsPurchasing] = useState(false);

  // ✅ FIX: Add scroll event listener
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    loadData();
    checkAuth();
    loadActiveGames();
    loadTopPlayers(); // ✅ ADD: Load leaderboard on mount
  }, []);

  const loadData = async () => {
    try {
      // ✅ FIX: Load games FIRST - ALWAYS show games regardless of auth status
      await loadGames();
      
      // Check if user is logged in (optional)
      const user = await authHelpers.getCurrentUser();
      if (user) {
        setUserId(user.id);
        const profile = await authHelpers.getProfile(user.id);
        setUserProfile(profile);
        
        // ✅ ADD: Load user lifelines
        await loadUserLifelines(user.id);
      }

      // Load active tournaments
      const { data: tournaments } = await supabase
        .from('tournaments')
        .select('*')
        .eq('is_active', true)
        .order('start_time', { ascending: true });

      if (tournaments) {
        setActiveTournaments(tournaments);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadGames = async () => {
    try {
      // ✅ FIX: Always load games, don't wait for authentication
      const { data, error } = await supabase
        .from('game_types')
        .select('*')
        .in('game_type', ['trivia', 'trivia_quiz', 'word_puzzle', 'pattern_master', 'number_dash'])
        .order('display_order', { ascending: true }); // ✅ FIX: Order by display_order to prevent reordering

      if (error) {
        console.error('Error loading games:', error);
        // ✅ Set default games if database fails - ONLY 3 GAMES
        setGames([
          { 
            id: '1', 
            name: 'Trivia Quiz', 
            game_type: 'trivia', 
            icon: 'ri-question-line', 
            description: 'Answer Nigerian trivia questions',
            is_locked: false,
            display_order: 1
          },
          { 
            id: '2', 
            name: 'Word Puzzle', 
            game_type: 'word_puzzle', 
            icon: 'ri-text', 
            description: 'Solve word puzzles and earn rewards',
            is_locked: false,
            display_order: 2
          },
          { 
            id: '3', 
            name: 'Number Dash', 
            game_type: 'pattern_master', 
            icon: 'ri-hashtag', 
            description: 'Tap numbers in sequential order as fast as you can',
            is_locked: false,
            display_order: 3
          }
        ]);
      } else if (data && data.length > 0) {
        // ✅ FIX: Filter to only show 3 games - Trivia, Word Puzzle, Number Dash
        const filteredGames = data.filter(game => 
          ['trivia', 'trivia_quiz', 'word_puzzle', 'pattern_master', 'number_dash'].includes(game.game_type)
        ).slice(0, 3); // ✅ Limit to 3 games only
        
        setGames(filteredGames);
      } else {
        // ✅ Set default games if no data - ONLY 3 GAMES
        setGames([
          { 
            id: '1', 
            name: 'Trivia Quiz', 
            game_type: 'trivia', 
            icon: 'ri-question-line', 
            description: 'Answer Nigerian trivia questions',
            is_locked: false,
            display_order: 1
          },
          { 
            id: '2', 
            name: 'Word Puzzle', 
            game_type: 'word_puzzle', 
            icon: 'ri-text', 
            description: 'Solve word puzzles and earn rewards',
            is_locked: false,
            display_order: 2
          },
          { 
            id: '3', 
            name: 'Number Dash', 
            game_type: 'pattern_master', 
            icon: 'ri-hashtag', 
            description: 'Tap numbers in sequential order as fast as you can',
            is_locked: false,
            display_order: 3
          }
        ]);
      }
    } catch (error) {
      console.error('Error loading games:', error);
      // ✅ Set default games on error - ONLY 3 GAMES
      setGames([
        { 
          id: '1', 
          name: 'Trivia Quiz', 
          game_type: 'trivia', 
          icon: 'ri-question-line', 
          description: 'Answer Nigerian trivia questions',
          is_locked: false,
          display_order: 1
        },
        { 
          id: '2', 
          name: 'Word Puzzle', 
          game_type: 'word_puzzle', 
          icon: 'ri-text', 
          description: 'Solve word puzzles and earn rewards',
          is_locked: false,
          display_order: 2
        },
        { 
          id: '3', 
          name: 'Number Dash', 
          game_type: 'pattern_master', 
          icon: 'ri-hashtag', 
          description: 'Tap numbers in sequential order as fast as you can',
          is_locked: false,
          display_order: 3
        }
      ]);
    }
  };

  const handleGameClick = (game: any) => {
    if (game.is_locked) {
      setDescriptionContent(`🔒 ${game.name} is currently locked by admin.\n\nReason: ${game.lock_reason || 'Under maintenance'}\n\nPlease try again later.`);
      setShowDescriptionModal(true);
      return;
    }

    if (!userId) {
      navigate('/login');
      return;
    }

    // ✅ Then check authentication
    if (!userId) {
      navigate('/login');
      return;
    }

    // ✅ FIX: Navigate to correct game based on game_type - ENSURE NO MIXING
    const gameType = game.game_type || game.name.toLowerCase();
    
    // ✅ Clear any previous game state before navigation
    sessionStorage.removeItem('currentGame');
    sessionStorage.setItem('currentGame', gameType);
    
    if (gameType === 'trivia' || gameType === 'trivia_quiz') {
      navigate('/quiz');
    } else if (gameType === 'word_puzzle') {
      navigate('/word-puzzle');
    } else if (gameType === 'pattern_master' || gameType === 'number_dash') {
      navigate('/pattern-master');
    } else {
      // Default fallback
      navigate('/quiz');
    }
  };

  const testimonials = [
    {
      name: 'Chinedu Okafor',
      location: 'Lagos, Nigeria',
      image: 'https://readdy.ai/api/search-image?query=professional%20young%20Nigerian%20man%20smiling%20confident%20business%20casual%20attire%20modern%20office%20background%20natural%20lighting%20portrait%20photography&width=100&height=100&seq=testimonial1&orientation=squarish',
      rating: 5,
      text: 'I won ₦50,000 in my first week! The questions are fair and the payout is instant. Best trivia platform in Nigeria!',
      earnings: '₦127,500'
    },
    {
      name: 'Amina Bello',
      location: 'Abuja, Nigeria',
      image: 'https://readdy.ai/api/search-image?query=professional%20young%20Nigerian%20woman%20smiling%20confident%20business%20attire%20modern%20office%20background%20natural%20lighting%20portrait%20photography&width=100&height=100&seq=testimonial2&orientation=squarish',
      rating: 5,
      text: 'Finally, a platform that actually pays! I have withdrawn over ₦200,000 so far. Highly recommended!',
      earnings: '₦234,800'
    },
    {
      name: 'Emeka Nwosu',
      location: 'Port Harcourt, Nigeria',
      image: 'https://readdy.ai/api/search-image?query=professional%20young%20Nigerian%20man%20smiling%20happy%20casual%20shirt%20modern%20background%20natural%20lighting%20portrait%20photography&width=100&height=100&seq=testimonial3&orientation=squarish',
      rating: 5,
      text: 'The tournaments are exciting and competitive. I love that I can play anytime and win real money!',
      earnings: '₦89,300'
    }
  ];

  // ✅ FIX: Define getGameDisplay function to get game icon and name
  const getGameDisplay = () => {
    if (!activeTournament) {
      return { icon: 'ri-gamepad-line', name: 'Trivia Challenge' };
    }

    const gameType = activeTournament.game_type || 'trivia';
    
    if (gameType.includes('trivia') || gameType.includes('quiz')) {
      return { icon: 'ri-question-line', name: 'Trivia Quiz' };
    } else if (gameType.includes('word') || gameType.includes('puzzle')) {
      return { icon: 'ri-text', name: 'Word Puzzle' };
    } else if (gameType.includes('pattern') || gameType.includes('number') || gameType.includes('dash')) {
      return { icon: 'ri-hashtag', name: 'Number Dash' };
    }
    
    return { icon: 'ri-gamepad-line', name: 'Trivia Challenge' };
  };

  const gameDisplay = getGameDisplay();

  const checkAuth = async () => {
    try {
      setConnectionError(false);
      
      const { data: { session }, error } = await supabase.auth.getSession();
      
      if (error) {
        console.error('Auth check error:', error);
        if (error.message?.includes('Failed to fetch') || error.message?.includes('fetch')) {
          setConnectionError(true);
        }
      }
      
      setIsAuthenticated(!!session);

      if (session?.user) {
        const profile = await authHelpers.getProfile(session.user.id);
        setUserProfile(profile);
        setIsAdmin(profile?.is_admin || false);
      }
    } catch (err: any) {
      console.error('Auth check failed:', err);
      if (err.message?.includes('Failed to fetch') || err.message?.includes('fetch') || err.message?.includes('CONNECTION_ERROR')) {
        setConnectionError(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const retryConnection = () => {
    setLoading(true);
    checkAuth();
    checkActiveTournament();
  };

  // ✅ LOAD ACTIVE TOURNAMENT (UPCOMING OR IN-PROGRESS)
  useEffect(() => {
    const loadActiveTournament = async () => {
      console.log('🔄 Loading active tournament...');
      setIsLoadingTournament(true); // ✅ Set loading to true at start
      
      try {
        // ✅ FIX: Add proper headers and use single() instead of limit(1)
        const now = new Date().toISOString();
        
        const { data, error } = await supabase
          .from('tournaments')
          .select('*')
          .in('status', ['active', 'upcoming', 'scheduled'])
          .gte('start_time', now)
          .order('start_time', { ascending: true })
          .maybeSingle(); // ✅ Changed from .limit(1).single() to .maybeSingle()

        console.log('📊 Tournament query result:', { data, error });

        if (error) {
          // ✅ If no tournament found, that's okay - just log it
          if (error.code === 'PGRST116') {
            console.log('ℹ️ No active tournament found (expected)');
          } else {
            console.log('ℹ️ Tournament query error:', error.message);
          }
          setActiveTournament(null);
          return;
        }

        if (data) {
          // ✅ CRITICAL: Validate tournament times before displaying
          const nowTime = new Date();
          const startTime = new Date(data.start_time);
          const endTime = new Date(data.end_time);

          console.log('⏰ Tournament times:', {
            now: nowTime.toLocaleString(),
            startTime: startTime.toLocaleString(),
            endTime: endTime.toLocaleString(),
            status: data.status
          });

          // ❌ Don't show if tournament has ended
          if (endTime < nowTime) {
            console.log('⏰ Tournament has ended, not displaying:', data.name);
            setActiveTournament(null);
            return;
          }

          // ❌ Don't show if tournament is marked as upcoming but start time has passed by more than 1 hour
          if ((data.status === 'upcoming' || data.status === 'scheduled') && startTime < new Date(nowTime.getTime() - 60 * 60 * 1000)) {
            console.log('⏰ Tournament start time has passed, not displaying:', data.name);
            setActiveTournament(null);
            return;
          }

          // ✅ Valid tournament - display it
          console.log('✅ Active tournament loaded:', data.name, 'Status:', data.status);
          setActiveTournament(data);
          
          // ✅ FIX: Load real participant count from database
          await loadParticipantCount(data.id);
          
          // ✅ Check if user has joined this tournament
          if (userId) {
            await checkTournamentJoinStatus(data.id, userId);
            await checkIfUserPlayedTournament(data.id, userId);
            await loadTournamentParticipants(data.id);
          }
        } else {
          console.log('ℹ️ No tournament data returned');
          setActiveTournament(null);
        }
      } catch (err) {
        console.error('❌ Error loading tournament:', err);
        setActiveTournament(null);
      } finally {
        // ✅ CRITICAL FIX: Always set loading to false in finally block
        console.log('✅ Setting isLoadingTournament to false');
        setIsLoadingTournament(false);
      }
    };

    // ✅ FIX: Call immediately on mount
    loadActiveTournament();

    // ✅ Refresh every 30 seconds to check for status changes
    const interval = setInterval(loadActiveTournament, 30000);
    return () => clearInterval(interval);
  }, [userId]);

  // ✅ FIX: Add function to load participant count from database
  const loadParticipantCount = async (tournamentId: string) => {
    console.log('🔄 Loading participant count for tournament:', tournamentId);
    try {
      const { count, error } = await supabase
        .from('tournament_participants')
        .select('*', { count: 'exact', head: true })
        .eq('tournament_id', tournamentId);

      console.log('📊 DATABASE QUERY RESULT:', { count, error, tournamentId });

      if (error) {
        console.error('❌ Error loading participant count:', error);
        return;
      }

      console.log('✅ Setting participantCount to:', count || 0);
      setParticipantCount(count || 0);
    } catch (error) {
      console.error('❌ Exception loading participant count:', error);
    }
  };

  // ✅ FIX: Add real-time subscription for participant count updates
  useEffect(() => {
    if (!activeTournament?.id) return;

    console.log('🔔 Setting up real-time subscription for tournament:', activeTournament.id);

    // ✅ CRITICAL: Load immediately on mount
    loadParticipantCount(activeTournament.id);

    // ✅ FIX: Poll every 1 second for ultra-fast updates
    const pollInterval = setInterval(() => {
      console.log('⏰ Polling participant count...');
      loadParticipantCount(activeTournament.id);
    }, 1000); // ✅ Changed from 2000ms to 1000ms for faster updates

    // Subscribe to changes
    const subscription = supabase
      .channel(`tournament_participants_${activeTournament.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tournament_participants',
          filter: `tournament_id=eq.${activeTournament.id}`
        },
        (payload) => {
          console.log('🔔 Participant change detected:', payload);
          // ✅ FIX: Reload participant count immediately
          loadParticipantCount(activeTournament.id);
          
          // ✅ FIX: Also reload tournament data to update current_participants field
          const reloadTournament = async () => {
            const { data, error } = await supabase
              .from('tournaments')
              .select('*')
              .eq('id', activeTournament.id)
              .single();
            
            if (!error && data) {
              console.log('🔄 Reloaded tournament data:', data);
              setActiveTournament(data);
            }
          };
          reloadTournament();
        }
      )
      .subscribe();

    return () => {
      console.log('🔕 Unsubscribing from tournament participants');
      clearInterval(pollInterval);
      subscription.unsubscribe();
    };
  }, [activeTournament?.id]);

  // ✅ FIX: Check if user has joined tournament before loading participants
  const checkTournamentJoinStatus = async (tournamentId: string, userId: string) => {
    try {
      const { data, error } = await supabase
        .from('tournament_participants')
        .select('id')
        .eq('tournament_id', tournamentId)
        .eq('user_id', userId)
        .maybeSingle();

      if (!error && data) {
        setHasJoinedTournament(true);
      } else {
        setHasJoinedTournament(false);
      }
    } catch (error) {
      console.error('Error checking join status:', error);
      setHasJoinedTournament(false);
    }
  };

  // ✅ FIX: Check if user has played tournament before loading results
  const checkIfUserPlayedTournament = async (tournamentId: string, userId: string) => {
    try {
      const { data, error } = await supabase
        .from('quiz_results')
        .select('id')
        .eq('tournament_id', tournamentId)
        .eq('user_id', userId)
        .eq('completed', true)
        .maybeSingle();

      if (!error && data) {
        setHasPlayedTournament(true);
      } else {
        setHasPlayedTournament(false);
      }
    } catch (error) {
      console.error('Error checking play status:', error);
      setHasPlayedTournament(false);
    }
  };

  const loadTournamentParticipants = async (tournamentId: string) => {
    try {
      const { data, error } = await supabase
        .from('tournament_participants')
        .select('*, profiles(full_name)')
        .eq('tournament_id', tournamentId)
        .order('joined_at', { ascending: false })
        .limit(10);

      if (!error && data) {
        setTournamentParticipants(data);
      }
    } catch (error) {
      console.error('Error loading participants:', error);
    }
  };

  // ✅ FIX: Add function to manually refresh participant count
  const refreshParticipantCount = async () => {
    if (!activeTournament?.id) return;
    await loadParticipantCount(activeTournament.id);
  };

  // ✅ ADD: State for server time offset
  const [serverTimeOffset, setServerTimeOffset] = useState(0);

  // ✅ ADD: Load server time offset on mount
  useEffect(() => {
    const loadServerTime = async () => {
      try {
        // Get server time from Supabase
        const { data, error } = await supabase.rpc('get_server_time');
        
        if (!error && data) {
          const serverTime = new Date(data).getTime();
          const clientTime = Date.now();
          const offset = serverTime - clientTime;
          
          console.log('⏰ Server time offset calculated:', offset, 'ms');
          setServerTimeOffset(offset);
        }
      } catch (error) {
        console.error('❌ Error loading server time:', error);
      }
    };

    loadServerTime();
  }, []);

  // Countdown timer effect
  useEffect(() => {
    if (!activeTournament || hasPlayedTournament) {
      setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
      return;
    }

    const updateCountdown = () => {
      // ✅ FIX: Use server time instead of device time
      const now = Date.now() + serverTimeOffset;
      const startTime = new Date(activeTournament.start_time).getTime();
      const diff = startTime - now;

      if (diff <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0 });
        if (isAuthenticated && !hasJoinedTournament && !hasPlayedTournament && shouldRedirectToWaiting) {
          navigate('/tournament-waiting');
        }
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ hours, minutes, seconds });
    };

    // ✅ FIX: Calculate milliseconds until next full second for synchronization
    const now = Date.now() + serverTimeOffset;
    const msUntilNextSecond = 1000 - (now % 1000);
    
    // Update immediately
    updateCountdown();
    
    // Store both timeout and interval IDs
    let syncTimeout: NodeJS.Timeout;
    let countdownInterval: NodeJS.Timeout;
    
    // Wait until the next full second, then start interval
    syncTimeout = setTimeout(() => {
      updateCountdown(); // Update at the exact second boundary
      countdownInterval = setInterval(updateCountdown, 1000); // Then update every second
    }, msUntilNextSecond);

    return () => {
      clearTimeout(syncTimeout);
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
    };
  }, [activeTournament, hasPlayedTournament, isAuthenticated, shouldRedirectToWaiting, navigate, serverTimeOffset]);

  const handleJoinTournament = async () => {
    // ✅ Step 1: Check if user is authenticated
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    // ✅ Step 2: Validate tournament and profile exist
    if (!activeTournament || !userProfile) {
      alert('Unable to join tournament. Please refresh the page and try again.');
      return;
    }

    // ✅ Step 3: Check if user has already joined
    if (hasJoinedTournament) {
      alert('You have already joined this tournament!');
      return;
    }

    // ✅ REMOVED: KYC check - users can join tournaments without KYC
    // KYC is ONLY required for withdrawals, NOT for tournament registration

    // ✅ Step 4: Check if user has sufficient balance
    try {
      const availableBalance = userProfile?.total_winnings || 0;
      const entryFee = activeTournament.entry_fee || 0;

      if (entryFee > availableBalance) {
        setShowInsufficientFunds(true);
        return;
      }

      // ✅ Step 5: Show loading state
      setIsJoining(true);

      console.log('🎯 Joining tournament:', {
        tournamentId: activeTournament.id,
        userId: userProfile.id,
        entryFee,
        balance: availableBalance
      });

      // ✅ Step 6: Call join tournament edge function
      const { data, error } = await supabase.functions.invoke('join-tournament', {
        body: { 
          tournamentId: activeTournament.id,
          userId: userProfile.id
        }
      });

      console.log('📥 Join tournament response:', { data, error });

      if (error) {
        console.error('❌ Join tournament error:', error);
        
        // Handle specific error cases
        if (error.message?.includes('Insufficient balance')) {
          setShowInsufficientFunds(true);
        } else if (error.message?.includes('Already joined')) {
          alert('You have already joined this tournament!');
          setHasJoinedTournament(true);
        } else if (error.message?.includes('Tournament is full')) {
          alert('Sorry, this tournament is full! Please wait for the next one.');
        } else if (error.message?.includes('Tournament has ended')) {
          alert('This tournament has already ended. Please join the next one!');
        } else {
          alert(`Failed to join tournament: ${error.message || 'Please try again.'}`);
        }
        return;
      }

      // ✅ FIX: Check if response indicates failure
      if (data && !data.success) {
        console.error('❌ Tournament join failed:', data.error);
        
        // Handle specific error cases from response
        if (data.error?.includes('Insufficient balance')) {
          setShowInsufficientFunds(true);
        } else if (data.error?.includes('Already joined')) {
          alert('You have already joined this tournament!');
          setHasJoinedTournament(true);
        } else if (data.error?.includes('Tournament is full')) {
          alert('Sorry, this tournament is full! Please wait for the next one.');
        } else if (data.error?.includes('Tournament has ended')) {
          alert('This tournament has already ended. Please join the next one!');
        } else {
          alert(`Failed to join tournament: ${data.error || 'Please try again.'}`);
        }
        return;
      }

      // ✅ Step 7: Handle successful join
      if (data?.success) {
        console.log('✅ Successfully joined tournament!');
        
        // Update local state
        setHasJoinedTournament(true);
        
        // ✅ Step 8: Reload user profile to get updated balance
        const user = await authHelpers.getCurrentUser();
        if (user) {
          const updatedProfile = await authHelpers.getProfile(user.id);
          setUserProfile(updatedProfile);
        }
        
        // ✅ Step 9: Reload tournament participants
        await loadTournamentParticipants(activeTournament.id);
        
        // ✅ FIX: Check if it's time to go to waiting room (within 5 minutes)
        const now = Date.now() + serverTimeOffset;
        const startTime = new Date(activeTournament.start_time).getTime();
        const timeUntilStart = startTime - now;
        const waitingThreshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;

        console.log('⏰ Time check:', {
          timeUntilStart: timeUntilStart / 1000 / 60,
          waitingThreshold: waitingThreshold / 1000 / 60,
          shouldGoToWaiting: timeUntilStart <= waitingThreshold && timeUntilStart > 0
        });

        // ✅ Only navigate to waiting room if within threshold
        if (timeUntilStart <= waitingThreshold && timeUntilStart > 0) {
          console.log('🎯 Within waiting threshold - redirecting to waiting room');
          navigate(`/tournament-waiting?tournamentId=${activeTournament.id}`);
        } else {
          console.log('⏰ Not yet time for waiting room - staying on homepage');
          // Show success message but stay on homepage
          setShowJoinSuccess(true);
        }
      } else {
        console.error('❌ Unexpected response format:', data);
        alert('Failed to join tournament. Please try again.');
      }
    } catch (error: any) {
      console.error('❌ Join tournament request error:', error);
      
      if (error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError')) {
        alert('Network error. Please check your connection and try again.');
      } else {
        alert(`An unexpected error occurred: ${error.message || 'Please try again.'}`);
      }
    } finally {
      // ✅ Step 10: Always hide loading state
      setIsJoining(false);
    }
  };

  const handleSignOut = async () => {
    try {
      console.log('🚪 SIGN OUT INITIATED...');
      await supabase.auth.signOut();
      console.log('✅ Sign out successful!');
      
      // Clear local state
      setIsAuthenticated(false);
      setUserProfile(null);
      setUserId(null);
      
      // Triple redirect approach for guaranteed navigation
      window.location.href = '/';
      setTimeout(() => {
        window.location.replace('/');
      }, 100);
      setTimeout(() => {
        navigate('/', { replace: true });
      }, 200);
    } catch (error) {
      console.error('❌ Sign out error:', error);
      // Even if there's an error, try to redirect
      window.location.href = '/';
    }
  };

  const handlePlayNow = () => {
    if (!isAuthenticated) {
      navigate('/signup');
      return;
    }

    // ✅ Navigate to leaderboard to see rankings and tournaments
    navigate('/leaderboard');
  };

  const handleDemoClick = () => {
    setShowDemoMenu(true);
  };

  const handleDemoGameSelect = (gameType: string, gameName: string) => {
    setShowDemoMenu(false);
    // ✅ FIX: Navigate to correct demo routes
    if (gameType === 'quiz' || gameName === 'Trivia') {
      navigate('/demo-trivia');
    } else if (gameType === 'word-puzzle' || gameName === 'Word Puzzle') {
      navigate('/demo-word-puzzle');
    }
  };

  const handlePlayGame = (gameType: string) => {
    const gameSlug = gameType.toLowerCase().replace(/\s+/g, '_');
    
    if (!isGameActive(gameSlug)) {
      alert('⚠️ This game is currently locked by admin. Please try again later.');
      return;
    }

    if (gameType === 'trivia') {
      navigate('/quiz');
    } else if (gameType === 'word_puzzle') {
      navigate('/word-puzzle');
    } else if (gameType === 'pattern_master') {
      navigate('/pattern-master');
    }
  };

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/dashboard');
    } else {
      navigate('/signup');
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showProfileMenu && !target.closest('.profile-menu-container')) {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showProfileMenu]);

  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://winwize.ng';

  const schema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "WinWize",
    "url": siteUrl,
    "description": "Nigeria's most trusted trivia platform. Test your knowledge, win real cash prizes through daily tournaments.",
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": `${siteUrl}/search?q={search_term_string}`
      },
      "query-input": "required name=search_term_string"
    },
    "publisher": {
      "@type": "Organization",
      "name": "WinWize",
      "logo": {
        "@type": "ImageObject",
        "url": `${siteUrl}/logo.png`
      }
    }
  };

  const handlePlayTournament = () => {
    if (!activeTournament) return;
    
    // ✅ FIX: Check if it's time for waiting page
    const now = new Date().getTime();
    const startTime = new Date(activeTournament.start_time).getTime();
    const timeUntilStart = startTime - now;
    const waitingThreshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;

    // If within waiting threshold, go to waiting page
    if (timeUntilStart <= waitingThreshold && timeUntilStart > 0) {
      navigate(`/tournament-waiting?tournamentId=${activeTournament.id}`);
      return;
    }

    // If tournament is active, go directly to game
    if (tournamentStatus === 'active') {
      const gameType = activeTournament.game_type || 'trivia';
      if (gameType === 'word_puzzle') {
        navigate(`/word-puzzle?tournamentId=${activeTournament.id}&autoStart=true`);
      } else if (gameType === 'pattern_master' || gameType === 'number_dash') {
        navigate(`/pattern-master?tournamentId=${activeTournament.id}&autoStart=true`);
      } else {
        navigate(`/quiz?tournamentId=${activeTournament.id}&autoStart=true`);
      }
    } else {
      // Otherwise, show message
      alert('Tournament has not started yet. Please wait for the countdown to finish.');
    }
  };

  useEffect(() => {
    if (!activeTournament || !hasJoinedTournament || !isAuthenticated) {
      setShowTournamentBanner(false);
      return;
    }

    const now = new Date().getTime();
    const startTime = new Date(activeTournament.start_time).getTime();
    const timeUntilStart = startTime - now;
    const threshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;

    if (timeUntilStart > 0 && timeUntilStart <= threshold) {
      setShowTournamentBanner(true);
    } else {
      setShowTournamentBanner(false);
    }
  }, [activeTournament, hasJoinedTournament, isAuthenticated, timeLeft]);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    fetchUpcomingTournament();
  }, []);

  const fetchUpcomingTournament = async () => {
    try {
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .eq('status', 'upcoming')
        .gte('start_time', new Date().toISOString())
        .order('start_time', { ascending: true })
        .limit(1)
        .single();

      if (!error && data) {
        setUpcomingTournament(data);
      }
    } catch (error) {
      console.error('Error fetching tournament:', error);
    }
  };

  const getTimeUntilTournament = () => {
    if (!upcomingTournament) return null;
    
    const now = new Date().getTime();
    const start = new Date(upcomingTournament.start_time).getTime();
    const diff = start - now;
    
    if (diff <= 0) return null;
    
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const isGameActive = (gameSlug: string) => {
    if (isLoadingGames) return true;
    if (activeGames.length === 0) return true;
    
    const isActive = activeGames.some(game => {
      const gameNameLower = game.name.toLowerCase();
      const gameSlugLower = gameSlug.toLowerCase();
      
      return game.slug === gameSlug || 
             gameNameLower.includes(gameSlugLower) ||
             gameSlugLower.includes(gameNameLower);
    });
    
    return isActive;
  };

  const loadActiveGames = async () => {
    try {
      const { data, error } = await supabase
        .from('game_types')
        .select('*')
        .order('created_at', { ascending: true });

      if (!error && data) {
        setActiveGames(data);
      }
    } catch (error) {
      console.error('Error loading games:', error);
    } finally {
      setIsLoadingGames(false);
    }
  };

  // Load top players for leaderboard preview
  const loadTopPlayers = async () => {
    try {
      console.log('🏆 Loading top 3 tournament winners...');
      setIsLoadingLeaderboard(true);
      
      // ✅ FIX: Load ALL tournament winners, then group and sort
      const { data, error } = await supabase
        .from('tournament_winners')
        .select(`
          *,
          profiles!tournament_winners_user_id_fkey(full_name)
        `)
        .order('prize_amount', { ascending: false });

      if (error) {
        console.error('❌ Error loading tournament winners:', error);
        setTopPlayers([]);
        return;
      }

      if (data && data.length > 0) {
        console.log('✅ Tournament winners loaded:', data.length, 'records');
        
        // ✅ Group by user and sum their total winnings
        const winnerMap = new Map();
        
        data.forEach((winner: any) => {
          const userId = winner.user_id;
          const userName = winner.profiles?.full_name || 'Anonymous Winner';
          const prizeAmount = winner.prize_amount || 0;
          
          if (winnerMap.has(userId)) {
            const existing = winnerMap.get(userId);
            existing.earnings += prizeAmount;
            existing.gamesWon += 1;
          } else {
            winnerMap.set(userId, {
              name: userName,
              earnings: prizeAmount,
              gamesWon: 1
            });
          }
        });
        
        // ✅ Convert to array, sort by earnings, and take top 3 UNIQUE players
        const formattedPlayers = Array.from(winnerMap.values())
          .sort((a, b) => b.earnings - a.earnings)
          .slice(0, 3) // ✅ NOW this correctly limits to top 3 UNIQUE winners
          .map((player, index) => ({
            rank: index + 1,
            name: player.name,
            gamesWon: player.gamesWon,
            earnings: player.earnings
          }));
        
        console.log('✅ Top 3 unique winners:', formattedPlayers);
        setTopPlayers(formattedPlayers);
      } else {
        console.log('ℹ️ No tournament winners found yet');
        setTopPlayers([]);
      }
    } catch (err) {
      console.error('❌ Exception loading tournament winners:', err);
      setTopPlayers([]);
    } finally {
      setIsLoadingLeaderboard(false);
    }
  };

  useEffect(() => {
    const fetchGameTypes = async () => {
      try {
        const { data, error } = await supabase
          .from('game_types')
          .select('*')
          .order('display_order');

        if (error) throw error;
        if (data) {
          setGameTypes(data);
        }
      } catch (error) {
        console.error('Error fetching game types:', error);
      }
    };

    fetchGameTypes();
    const interval = setInterval(fetchGameTypes, 5000);
    return () => clearInterval(interval);
  }, []);

  const isGameLocked = (gameSlug: string) => {
    const game = activeGames.find(g => g.slug === gameSlug);
    return game?.is_locked === true;
  };

  const getGameStatus = (game: any) => {
    // ✅ FIX: Always return a valid status, default to available
    if (!game) {
      return { status: 'AVAILABLE', color: 'bg-green-500', available: true };
    }
    
    // ✅ Check if game is explicitly locked (must be true, not just truthy)
    if (game.is_locked === true) {
      return { status: 'LOCKED', color: 'bg-red-500', available: false };
    }
    
    // ✅ Default to available
    return { status: 'AVAILABLE', color: 'bg-green-500', available: true };
  };

  const [nextTournament, setNextTournament] = useState<any>(null);
  const [tournamentCountdown, setTournamentCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [showTournamentDetails, setShowTournamentDetails] = useState<string | null>(null);

  useEffect(() => {
    loadNextTournament();
    const interval = setInterval(loadNextTournament, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadNextTournament = async () => {
    try {
      const { data } = await supabase
        .from('tournaments')
        .select('*')
        .eq('status', 'scheduled')
        .gte('start_time', new Date().toISOString())
        .order('start_time', { ascending: true })
        .limit(1)
        .single();

      if (data) {
        setNextTournament(data);
        
        const now = new Date().getTime();
        const startTime = new Date(data.start_time).getTime();
        const distance = startTime - now;

        if (distance > 0) {
          const days = Math.floor(distance / (1000 * 60 * 60 * 24));
          const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
          const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
          const seconds = Math.floor((distance % (1000 * 60)) / 1000);
          
          setTournamentCountdown({ days, hours, minutes, seconds });
        }
      }
    } catch (error) {
      console.error('Error loading next tournament:', error);
    }
  };

  // ✅ ADD: Load user lifelines function (kept, duplicate removed earlier)
  const loadUserLifelines = async (userId: string) => {
    try {
      console.log('🔍 LOADING USER LIFELINES FROM DATABASE...');
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId);

      if (!error && data) {
        console.log('✅ USER LIFELINES LOADED:', data);
        // ✅ FIX: Convert array to object with quantities
        const lifelinesObj: any = {
          fifty_fifty: 0,
          skip: 0,
          extra_time: 0,
          hint: 0
        };
        
        data.forEach((lifeline: any) => {
          const type = lifeline.lifeline_type;
          lifelinesObj[type] = lifeline.quantity || 0;
        });
        
        console.log('✅ LIFELINES OBJECT:', lifelinesObj);
        setUserLifelines(lifelinesObj);
      } else {
        console.log('⚠️ NO LIFELINES FOUND OR ERROR:', error);
        setUserLifelines({
          fifty_fifty: 0,
          skip: 0,
          extra_time: 0,
          hint: 0
        });
      }
    } catch (error) {
      console.error('❌ Error loading lifelines:', error);
      setUserLifelines({
        fifty_fifty: 0,
        skip: 0,
        extra_time: 0,
        hint: 0
      });
    }
  };

  // ✅ ADD: Purchase lifeline function (kept)
  const handlePurchaseLifeline = async (lifelineType: string, price: number) => {
    if (!userProfile || !userId) {
      navigate('/login');
      return;
    }

    console.log('💰 ATTEMPTING TO PURCHASE LIFELINE:', lifelineType, 'Price:', price);
    console.log('💰 USER BALANCE:', userProfile.total_winnings);

    if (userProfile.total_winnings < price) {
      setDescriptionContent(`Insufficient balance! You need ₦${price.toLocaleString()} to purchase this lifeline.\n\nYour current balance: ₦${userProfile.total_winnings?.toLocaleString() || '0'}`);
      setShowDescriptionModal(true);
      return;
    }

    setIsPurchasing(true);

    try {
      // Deduct balance
      const newBalance = userProfile.total_winnings - price;
      console.log('💰 NEW BALANCE AFTER PURCHASE:', newBalance);
      
      const { error: balanceError } = await supabase
        .from('profiles')
        .update({ total_winnings: newBalance })
        .eq('id', userId);

      if (balanceError) throw balanceError;

      // ✅ FIX: Check if user already has this lifeline type
      const { data: existingLifeline, error: checkError } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId)
        .eq('lifeline_type', lifelineType)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      console.log('🔍 EXISTING LIFELINE:', existingLifeline);

      // ✅ FIX: Update or insert lifeline with correct structure
      if (existingLifeline) {
        // Update existing lifeline quantity
        console.log('📝 UPDATING EXISTING LIFELINE...');
        const { error: updateError } = await supabase
          .from('user_lifelines')
          .update({
            quantity: existingLifeline.quantity + 1,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingLifeline.id);

        if (updateError) throw updateError;
        console.log('✅ LIFELINE UPDATED SUCCESSFULLY');
      } else {
        // Insert new lifeline
        console.log('📝 INSERTING NEW LIFELINE...');
        const { error: insertError } = await supabase
          .from('user_lifelines')
          .insert({
            user_id: userId,
            lifeline_type: lifelineType,
            quantity: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          });

        if (insertError) throw insertError;
        console.log('✅ LIFELINE INSERTED SUCCESSFULLY');
      }

      // Record transaction
      await supabase.from('transactions').insert({
        user_id: userId,
        type: 'lifeline_purchase',
        amount: -price,
        description: `Purchased ${lifelineType.replace('_', ' ')} lifeline`,
        status: 'completed'
      });

      // Reload data
      console.log('🔄 RELOADING USER DATA...');
      const updatedProfile = await authHelpers.getProfile(userId);
      setUserProfile(updatedProfile);
      await loadUserLifelines(userId);
      console.log('✅ USER DATA RELOADED');

      setDescriptionContent(`✅ Successfully purchased ${lifelineType.replace('_', ' ')} lifeline!\n\nNew balance: ₦${newBalance.toLocaleString()}`);
      setShowDescriptionModal(true);
    } catch (error) {
      console.error('❌ Purchase error:', error);
      setDescriptionContent('Failed to purchase lifeline. Please try again.');
      setShowDescriptionModal(true);
    } finally {
      setIsPurchasing(false);
    }
  };

  const loadAvailableLifelines = async () => {
    try {
      console.log('🔍 LOADING LIFELINE PRICES FOR PURCHASE MODAL...');
      
      const gameType = tournament?.game_type || 'trivia';
      console.log('   Game Type:', gameType);
      
      // ✅ FIX: Load prices from admin_settings table
      const { data: settingsData, error: settingsError } = await supabase
        .from('admin_settings')
        .select('setting_value')
        .eq('setting_key', 'lifeline_prices')
        .single();

      let prices;
      if (settingsError || !settingsData) {
        console.error('❌ ERROR LOADING LIFELINE PRICES:', settingsError);
        console.log('⚠️ USING DEFAULT PRICES');
        // Use defaults if database fails
        prices = {
          trivia: {
            'fifty_fifty': { price: 500 },
            'extra_time': { price: 400, time_bonus: 5 },
            'hint': { price: 600 },
            'skip': { price: 300 }
          },
          word_puzzle: {
            'hint': { price: 600 },
            'skip': { price: 300 },
            'extra_time': { price: 400, time_bonus: 5 }
          },
          pattern_master: {
            'extra_time': { price: 400, time_bonus: 10 },
            'highlight_next': { price: 500 }
          }
        };
      } else {
        prices = settingsData.setting_value;
        console.log('✅ LIFELINE PRICES LOADED FROM DATABASE:');
        console.log(JSON.stringify(prices, null, 2));
      }
      
      // ✅ FIX: Use prices from database
      let lifelines: any[] = [];
      
      if (gameType === 'word_puzzle') {
        lifelines = [
          { id: 'hint', name: 'Hint', price: prices.word_puzzle?.hint?.price || 600, icon: 'ri-lightbulb-line' },
          { id: 'skip', name: 'Skip Word', price: prices.word_puzzle?.skip?.price || 300, icon: 'ri-skip-forward-line' },
          { id: 'extra_time', name: 'Extra Time', price: prices.word_puzzle?.extra_time?.price || 400, icon: 'ri-time-line' }
        ];
        console.log('📊 WORD PUZZLE LIFELINES:');
      } else if (gameType === 'pattern_master' || gameType === 'number_dash') {
        lifelines = [
          { id: 'extra_time', name: 'Extra Time (+10s)', price: prices.pattern_master?.extra_time?.price || 400, icon: 'ri-time-line' },
          { id: 'hint', name: 'Hint', price: prices.pattern_master?.highlight_next?.price || 500, icon: 'ri-lightbulb-line' }
        ];
        console.log('📊 PATTERN MASTER LIFELINES:');
      } else {
        lifelines = [
          { id: 'fifty_fifty', name: '50:50', price: prices.trivia?.fifty_fifty?.price || 500, icon: 'ri-delete-bin-line' },
          { id: 'extra_time', name: 'Extra Time', price: prices.trivia?.extra_time?.price || 400, icon: 'ri-time-line' },
          { id: 'hint', name: 'Hint', price: prices.trivia?.hint?.price || 600, icon: 'ri-lightbulb-line' },
          { id: 'skip', name: 'Skip Question', price: prices.trivia?.skip?.price || 300, icon: 'ri-skip-forward-line' }
        ];
        console.log('📊 TRIVIA LIFELINES:');
      }

      lifelines.forEach(lifeline => {
        console.log(`   ${lifeline.name}: ₦${lifeline.price}`);
      });

      setAvailableLifelines(lifelines);
      console.log('✅✅✅ LIFELINE PRICES LOADED FOR PURCHASE MODAL!');
    } catch (error) {
      console.error('❌ EXCEPTION LOADING LIFELINES:', error);
    }
  };

  // ✅ ADD: Load lifeline prices from database
  useEffect(() => {
    const loadLifelinePrices = async () => {
      try {
        console.log('🔍 LOADING LIFELINE PRICES FROM DATABASE FOR HOMEPAGE MODAL...');
        
        const { data, error } = await supabase
          .from('admin_settings')
          .select('setting_key, setting_value')
          .in('setting_key', [
            'lifeline_fifty_fifty_price',
            'lifeline_skip_price',
            'lifeline_extra_time_price',
            'lifeline_hint_price'
          ]);

        if (error) {
          console.error('❌ Error loading lifeline prices:', error);
          return;
        }

        if (data && data.length > 0) {
          const prices: any = {};
          data.forEach((setting: any) => {
            const lifelineId = setting.setting_key.replace('lifeline_', '').replace('_price', '');
            prices[lifelineId] = parseInt(setting.setting_value);
            console.log(`📊 ${lifelineId}: ₦${setting.setting_value}`);
          });
          
          setLifelinePrices(prices);
          console.log('✅✅✅ LIFELINE PRICES LOADED FOR HOMEPAGE MODAL!');
        }
      } catch (error) {
        console.error('❌ Error loading lifeline prices:', error);
      }
    };

    loadLifelinePrices();
  }, []);

  const userBalance = userProfile?.total_winnings || 0;

  // ✅ ADD: Force redirect to waiting room when it's 5 minutes before tournament (excluding admin)
  useEffect(() => {
    if (!activeTournament || !hasJoinedTournament || !isAuthenticated || isAdmin) {
      return;
    }

    const checkWaitingRoomRedirect = () => {
      const now = Date.now() + serverTimeOffset;
      const startTime = new Date(activeTournament.start_time).getTime();
      const timeUntilStart = startTime - now;
      const waitingThreshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;

      // ✅ Force redirect if within 5 minutes and not already on waiting page
      if (timeUntilStart <= waitingThreshold && timeUntilStart > 0) {
        console.log('🚨 FORCING REDIRECT TO WAITING ROOM - 5 MINUTES OR LESS!');
        navigate(`/tournament-waiting?tournamentId=${activeTournament.id}`);
      }
    };

    // Check immediately
    checkWaitingRoomRedirect();

    // Check every second
    const interval = setInterval(checkWaitingRoomRedirect, 1000);

    return () => clearInterval(interval);
  }, [activeTournament, hasJoinedTournament, isAuthenticated, isAdmin, serverTimeOffset, navigate]);

  return (
    <div className="min-h-screen bg-white">
      <SEOHead
        title="WinWize - Win Real Cash Playing Trivia Games in Nigeria"
        description="Nigeria's most trusted trivia platform. Test your knowledge, win real cash prizes through daily tournaments."
        keywords="trivia, quiz, win money, cash prizes, Nigeria, tournaments, games"
        ogImage={`${siteUrl}/og-image.png`}
        schema={schema}
      />

      {/* Navigation */}
      <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'bg-white shadow-md' : 'bg-transparent'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                <h1 className="sr-only">WinWize</h1>
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">WinWize</span>
            </Link>
            
            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center gap-6">
              <Link to="/how-it-works" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer">How It Works</Link>
              <Link to="/leaderboard" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer">Leaderboard</Link>
              <Link to="/faq" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer">FAQ</Link>
              <Link to="/contact" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer">Contact</Link>
              {isAdmin && isAuthenticated && (
                <Link to="/admin" className="text-purple-600 hover:text-purple-700 font-medium transition-colors whitespace-nowrap cursor-pointer flex items-center gap-2">
                  <i className="ri-settings-3-line"></i>
                  Admin Panel
                </Link>
              )}
            </div>
            
            <div className="flex items-center gap-4">
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard" className="hidden md:block bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-2 rounded-lg font-semibold hover:shadow-lg transition-all whitespace-nowrap">Dashboard</Link>
                  <button
                    onClick={handleSignOut}
                    className="hidden md:block text-gray-700 hover:text-red-600 font-medium whitespace-nowrap cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="hidden md:block text-gray-700 hover:text-blue-600 font-medium whitespace-nowrap">Sign In</Link>
                  <Link to="/signup" className="hidden md:block bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-2 rounded-lg font-semibold hover:shadow-lg transition-all whitespace-nowrap">Sign Up</Link>
                </>
              )}
              
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setShowProfileMenu(!showProfileMenu);
                }}
                className="md:hidden w-10 h-10 flex items-center justify-center text-gray-700 hover:text-blue-600 cursor-pointer profile-menu-container"
              >
                <i className="ri-menu-line text-2xl"></i>
              </button>
            </div>
          </div>
          
          {/* Mobile Menu */}
          {showProfileMenu && (
            <div className="md:hidden absolute top-16 left-0 right-0 bg-white shadow-2xl border-t border-gray-200 z-50 profile-menu-container">
              <div className="px-4 py-3">
                {isAuthenticated ? (
                  <>
                    <div className="border-b border-gray-200 pb-3 mb-3">
                      <div className="font-bold text-gray-900">{userProfile?.full_name || 'User'}</div>
                      <div className="text-sm text-gray-500">{userProfile?.email || ''}</div>
                      <div className="mt-2 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg p-2">
                        <div className="text-xs text-gray-600">Balance</div>
                        <div className="text-lg font-bold text-gray-900">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</div>
                      </div>
                    </div>
                    
                    <Link
                      to="/dashboard"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-3 py-3 hover:bg-gray-50 rounded-lg px-2 cursor-pointer"
                    >
                      <i className="ri-dashboard-line text-2xl text-blue-600"></i>
                      <span className="text-gray-900 font-medium">Dashboard</span>
                    </Link>
                    
                    <Link
                      to="/how-it-works"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-3 py-3 hover:bg-gray-50 rounded-lg px-2 cursor-pointer"
                    >
                      <i className="ri-information-line text-2xl text-gray-600"></i>
                      <span className="text-gray-900 font-medium">How It Works</span>
                    </Link>
                    
                    <Link
                      to="/leaderboard"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-3 py-3 hover:bg-gray-50 rounded-lg px-2 cursor-pointer"
                    >
                      <i className="ri-trophy-line text-2xl text-gray-600"></i>
                      <span className="text-gray-900 font-medium">Leaderboard</span>
                    </Link>
                    
                    <Link
                      to="/faq"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-3 py-3 hover:bg-gray-50 rounded-lg px-2 cursor-pointer"
                    >
                      <i className="ri-question-line text-2xl text-gray-600"></i>
                      <span className="text-gray-900 font-medium">FAQ</span>
                    </Link>
                    
                    <Link
                      to="/contact"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-3 py-3 hover:bg-gray-50 rounded-lg px-2 cursor-pointer"
                    >
                      <i className="ri-mail-line text-2xl text-gray-600"></i>
                      <span className="text-gray-900 font-medium">Contact</span>
                    </Link>
                    
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setShowProfileMenu(false)}
                        className="flex items-center gap-3 py-3 hover:bg-gray-50 rounded-lg px-2 cursor-pointer"
                      >
                        <i className="ri-settings-3-line text-2xl text-purple-600"></i>
                        <span className="text-gray-900 font-medium">Admin Panel</span>
                      </Link>
                    )}
                    
                    <div className="border-t border-gray-200 mt-3 pt-3">
                      <button
                        onClick={() => {
                          setShowProfileMenu(false);
                          handleSignOut();
                        }}
                        className="flex items-center gap-3 py-3 hover:bg-red-50 rounded-lg px-2 cursor-pointer w-full text-left"
                      >
                        <i className="ri-logout-box-line text-2xl text-red-600"></i>
                        <span className="text-red-600 font-medium">Sign Out</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <Link
                      to="/how-it-works"
                      onClick={() => setShowProfileMenu(false)}
                      className="block py-3 text-gray-700 hover:text-blue-600 font-medium cursor-pointer"
                    >
                      How It Works
                    </Link>
                    <Link
                      to="/leaderboard"
                      onClick={() => setShowProfileMenu(false)}
                      className="block py-3 text-gray-700 hover:text-blue-600 font-medium cursor-pointer"
                    >
                      Leaderboard
                    </Link>
                    <Link
                      to="/faq"
                      onClick={() => setShowProfileMenu(false)}
                      className="block py-3 text-gray-700 hover:text-blue-600 font-medium cursor-pointer"
                    >
                      FAQ
                    </Link>
                    <Link
                      to="/contact"
                      onClick={() => setShowProfileMenu(false)}
                      className="block py-3 text-gray-700 hover:text-blue-600 font-medium cursor-pointer"
                    >
                      Contact
                    </Link>
                    <div className="border-t border-gray-200 mt-3 pt-3 space-y-2">
                      <Link
                        to="/login"
                        onClick={() => setShowProfileMenu(false)}
                        className="block w-full text-center bg-white border-2 border-blue-600 text-blue-600 px-6 py-3 rounded-lg font-semibold hover:bg-blue-50 transition-all cursor-pointer"
                      >
                        Sign In
                      </Link>
                      <Link
                        to="/signup"
                        onClick={() => setShowProfileMenu(false)}
                        className="block w-full text-center bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-lg font-semibold hover:shadow-lg transition-all cursor-pointer"
                      >
                        Sign Up
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Hero Section - Tournament Card */}
      <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-24 md:pt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div className="text-left">
              <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full font-semibold text-sm mb-6">
                <i className="ri-trophy-line"></i>
                <span>Win Real Cash Prizes</span>
              </div>
              
              <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 mb-6 leading-tight">
                Test Your Knowledge,<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600">
                  Win Real Money
                </span>
              </h1>
              
              <p className="text-xl text-gray-600 mb-8 leading-relaxed">
                Join thousands of players competing in daily trivia tournaments. Answer questions correctly and win cash prizes instantly!
              </p>

              <div className="flex flex-wrap gap-4 mb-8">
                {activeTournament && tournamentStatus === 'active' && hasJoinedTournament && !hasPlayedTournament ? (
                  <button 
                    onClick={handlePlayTournament}
                    className="bg-gradient-to-r from-green-600 to-green-700 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-2"
                  >
                    <i className="ri-trophy-line text-2xl"></i>
                    Play Now!
                  </button>
                ) : activeTournament && hasJoinedTournament && !hasPlayedTournament && (() => {
                  const now = new Date().getTime();
                  const startTime = new Date(activeTournament.start_time).getTime();
                  const timeUntilStart = startTime - now;
                  const waitingThreshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;
                  return timeUntilStart <= waitingThreshold && timeUntilStart > 0;
                })() ? (
                  <button 
                    onClick={() => navigate(`/tournament-waiting?tournamentId=${activeTournament.id}`)}
                    className="bg-gradient-to-r from-orange-600 to-red-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 animate-pulse"
                  >
                    <i className="ri-trophy-line text-2xl"></i>
                    Go to Waiting Room
                  </button>
                ) : (
                  <>
                    <button 
                      onClick={handlePlayNow}
                      className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer flex items-center gap-2"
                    >
                      <i className="ri-trophy-line text-2xl"></i>
                      {isAuthenticated ? 'View Leaderboard' : 'Sign Up & Play'}
                    </button>
                    <button 
                      onClick={handleDemoClick}
                      className="bg-gradient-to-r from-green-600 to-green-700 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer flex items-center gap-2"
                    >
                      <i className="ri-play-circle-line text-2xl"></i>
                      Try Demo (No Login)
                    </button>
                  </>
                )}
                <button 
                  onClick={() => navigate('/how-it-works')}
                  className="bg-white text-gray-900 px-8 py-4 rounded-xl font-bold text-lg border-2 border-gray-200 hover:border-blue-600 transition-all cursor-pointer whitespace-nowrap"
                >
                  How It Works
                </button>
              </div>

              <div className="flex items-center gap-8">
                <div>
                  <div className="text-3xl font-bold text-gray-900">₦{activeTournament?.prize_pool?.toLocaleString() || '10,000'}</div>
                  <div className="text-sm text-gray-600">Prize Pool</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-gray-900">
                    {(() => {
                      console.log('🎯 RENDERING PARTICIPANT COUNT:', participantCount, 'Tournament ID:', activeTournament?.id);
                      return participantCount;
                    })()}/{activeTournament?.max_participants || 100}
                  </div>
                  <div className="text-sm text-gray-600">Players Joined</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-gray-900">100+</div>
                  <div className="text-sm text-gray-600">Weekly Winners</div>
                </div>
              </div>
            </div>

            {/* Right - Tournament Card */}
            <div className="relative">
              {isLoadingTournament ? (
                <div className="bg-white rounded-3xl shadow-2xl p-8 text-center">
                  <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin mb-4"></i>
                  <p className="text-gray-600 mt-4">Loading tournament...</p>
                </div>
              ) : activeTournament ? (
                <div className="relative z-10">
                  {/* Background card layer - slightly rotated to the right */}
                  <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-gray-900 rounded-3xl transform rotate-2 scale-105 opacity-40"></div>
                  
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-purple-600 rounded-3xl blur-2xl opacity-30 transform scale-105"></div>
                  
                  {/* ✅ DYNAMIC CARD BASED ON GAME TYPE */}
                  {(() => {
                    const gameType = activeTournament.game_type || 'trivia';
                    
                    // ✅ TRIVIA GAME CARD - Looks like quiz interface
                    if (gameType.includes('trivia') || gameType.includes('quiz')) {
                      return (
                        <div className="relative bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-500 rounded-3xl shadow-2xl p-6 sm:p-8 transform hover:scale-105 transition-transform">
                          {/* Header */}
                          <div className="flex justify-between items-center mb-6">
                            <div className="flex items-center gap-3">
                              {activeTournament.description && (
                                <button
                                  onClick={() => {
                                    setDescriptionContent(activeTournament.description);
                                    setShowDescriptionModal(true);
                                  }}
                                  className="w-8 h-8 bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center hover:bg-white/30 transition-colors cursor-pointer flex-shrink-0 shadow-lg"
                                  aria-label="View tournament hint"
                                >
                                  <i className="ri-question-line text-lg"></i>
                                </button>
                              )}
                              <div className="flex items-center gap-2">
                                <i className="ri-question-answer-line text-2xl text-white"></i>
                                <h3 className="text-xl sm:text-2xl font-bold text-white">{activeTournament.title || activeTournament.name || 'Tournament'}</h3>
                              </div>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              activeTournament.status === 'active' 
                                ? 'bg-green-400 text-green-900' 
                                : 'bg-yellow-400 text-yellow-900'
                            }`}>
                              {activeTournament.status === 'active' ? 'Live Now' : 'Starting Soon'}
                            </span>
                          </div>

                          {/* Sample Question Card */}
                          <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-6 mb-6 shadow-xl">
                            <div className="bg-gradient-to-r from-indigo-500 to-blue-500 text-white px-4 py-2 rounded-lg mb-4 font-semibold">
                              Sample Question: What is the capital of Nigeria?
                            </div>
                            <div className="space-y-3">
                              {['Lagos', 'Abuja', 'Kano', 'Port Harcourt'].map((option, idx) => (
                                <div key={idx} className="flex items-center gap-3 p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer border border-gray-200">
                                  <span className="w-8 h-8 bg-indigo-500 text-white rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0">
                                    {String.fromCharCode(65 + idx)}
                                  </span>
                                  <span className="text-gray-800 font-medium">{option}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Countdown Timer */}
                          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 mb-6">
                            <div className="text-white/90 text-sm mb-2 font-medium">
                              {activeTournament.status === 'active' ? 'Tournament Ends In' : 'Tournament Starts In'}
                            </div>
                            <div className="flex gap-2 justify-center">
                              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                                <div className="text-2xl font-bold text-white">{timeLeft.hours.toString().padStart(2, '0')}</div>
                                <div className="text-xs text-white/80">Hours</div>
                              </div>
                              <div className="text-2xl font-bold text-white self-center">:</div>
                              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                                <div className="text-2xl font-bold text-white">{timeLeft.minutes.toString().padStart(2, '0')}</div>
                                <div className="text-xs text-white/80">Minutes</div>
                              </div>
                              <div className="text-2xl font-bold text-white self-center">:</div>
                              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                                <div className="text-2xl font-bold text-white">{timeLeft.seconds.toString().padStart(2, '0')}</div>
                                <div className="text-xs text-white/80">Seconds</div>
                              </div>
                            </div>
                            <div className="text-white/70 text-xs mt-3 text-center">
                              Starts: {new Date(activeTournament.start_time).toLocaleString('en-US', { 
                                weekday: 'short', 
                                month: 'short', 
                                day: 'numeric', 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </div>
                          </div>

                          {/* Tournament Details */}
                          <div className="grid grid-cols-2 gap-4 mb-6">
                            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                              <div className="text-white/80 text-sm mb-1">Entry Fee</div>
                              <div className="text-white text-xl font-bold">₦{activeTournament.entry_fee?.toLocaleString()}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                              <div className="text-white/80 text-sm mb-1">Prize Pool</div>
                              <div className="text-white text-xl font-bold">₦{activeTournament.prize_pool?.toLocaleString()}</div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          {hasJoinedTournament ? (
                            <div className="space-y-3">
                              <div className="bg-emerald-500 text-white py-4 rounded-xl text-center font-bold shadow-lg">
                                <i className="ri-checkbox-circle-line mr-2"></i>
                                You're Registered! Tournament starts at {new Date(activeTournament.start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                              </div>
                              <button
                                onClick={() => setShowLifelineModal(true)}
                                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl cursor-pointer"
                              >
                                <i className="ri-heart-3-fill mr-2"></i>
                                Buy Lifelines for Tournament
                              </button>
                              {(() => {
                                const now = Date.now() + serverTimeOffset;
                                const startTime = new Date(activeTournament.start_time).getTime();
                                const timeUntilStart = startTime - now;
                                const waitingThreshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;
                                
                                // Show "Go to Waiting Room" button only if within threshold
                                if (timeUntilStart <= waitingThreshold && timeUntilStart > 0) {
                                  return (
                                    <button
                                      onClick={() => navigate(`/tournament-waiting?tournamentId=${activeTournament.id}`)}
                                      className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl cursor-pointer animate-pulse"
                                    >
                                      <i className="ri-door-open-line mr-2"></i>
                                      Go to Waiting Room
                                    </button>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          ) : activeTournament.status === 'in_progress' ? (
                            <div className="space-y-3">
                              <div className="bg-orange-500 text-white py-4 rounded-xl text-center font-bold shadow-lg">
                                <i className="ri-trophy-line mr-2"></i>
                                Tournament in Progress
                              </div>
                              <div className="bg-yellow-100 border-2 border-yellow-400 rounded-xl p-4 text-center">
                                <p className="text-yellow-800 font-semibold">
                                  Winners will be announced soon!
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <button
                                onClick={handleJoinTournament}
                                disabled={isJoining}
                                className="w-full bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-gray-900 font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {isJoining ? (
                                  <>
                                    <i className="ri-loader-4-line animate-spin mr-2"></i>
                                    Joining Tournament...
                                  </>
                                ) : (
                                  <>
                                    <i className="ri-trophy-line mr-2"></i>
                                    Join Tournament - ₦{activeTournament.entry_fee?.toLocaleString()}
                                  </>
                                )}
                              </button>
                              
                              {/* Buy Lifelines Button - Show for non-registered users too */}
                              <button
                                onClick={() => setShowLifelineModal(true)}
                                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl whitespace-nowrap cursor-pointer"
                              >
                                <i className="ri-heart-3-fill mr-2"></i>
                                Buy Lifelines for Tournament
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }
                    
                    // ✅ WORD PUZZLE GAME CARD - Looks like word puzzle interface
                    if (gameType.includes('word') || gameType.includes('puzzle')) {
                      return (
                        <div className="relative bg-gradient-to-br from-purple-600 via-pink-600 to-rose-500 rounded-3xl shadow-2xl p-6 sm:p-8 transform hover:scale-105 transition-transform">
                          {/* Header */}
                          <div className="flex justify-between items-center mb-6">
                            <div className="flex items-center gap-3">
                              {activeTournament.description && (
                                <button
                                  onClick={() => {
                                    setDescriptionContent(activeTournament.description);
                                    setShowDescriptionModal(true);
                                  }}
                                  className="w-8 h-8 bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center hover:bg-white/30 transition-colors cursor-pointer flex-shrink-0 shadow-lg"
                                  aria-label="View tournament hint"
                                >
                                  <i className="ri-question-line text-lg"></i>
                                </button>
                              )}
                              <div className="flex items-center gap-2">
                                <i className="ri-text text-2xl text-white"></i>
                                <h3 className="text-xl sm:text-2xl font-bold text-white">{activeTournament.title || activeTournament.name || 'Tournament'}</h3>
                              </div>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                              activeTournament.status === 'active' 
                                ? 'bg-green-400 text-green-900' 
                                : 'bg-yellow-400 text-yellow-900'
                            }`}>
                              {activeTournament.status === 'active' ? 'Live Now' : 'Starting Soon'}
                            </span>
                          </div>

                          {/* Sample Word Puzzle Card */}
                          <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-6 mb-6 shadow-xl">
                            <div className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-4 py-2 rounded-lg mb-4 font-semibold text-center">
                              Unscramble these letters
                            </div>
                            <div className="flex justify-center gap-2 mb-4">
                              {['L', 'A', 'G', 'O', 'S'].map((letter, idx) => (
                                <div key={idx} className="w-12 h-12 bg-gradient-to-br from-purple-100 to-pink-100 border-2 border-purple-400 rounded-lg flex items-center justify-center">
                                  <span className="text-2xl font-bold text-purple-700">{letter}</span>
                                </div>
                              ))}
                            </div>
                            <input
                              type="text"
                              placeholder="Type your guess..."
                              className="w-full px-4 py-3 bg-gray-50 border-2 border-purple-300 rounded-lg text-center text-lg font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:border-purple-500"
                              disabled
                            />
                          </div>

                          {/* Countdown Timer */}
                          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 mb-6">
                            <div className="text-white/90 text-sm mb-2 font-medium">
                              {activeTournament.status === 'active' ? 'Tournament Ends In' : 'Tournament Starts In'}
                            </div>
                            <div className="flex gap-2 justify-center">
                              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                                <div className="text-2xl font-bold text-white">{timeLeft.hours.toString().padStart(2, '0')}</div>
                                <div className="text-xs text-white/80">Hours</div>
                              </div>
                              <div className="text-2xl font-bold text-white self-center">:</div>
                              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                                <div className="text-2xl font-bold text-white">{timeLeft.minutes.toString().padStart(2, '0')}</div>
                                <div className="text-xs text-white/80">Minutes</div>
                              </div>
                              <div className="text-2xl font-bold text-white self-center">:</div>
                              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                                <div className="text-2xl font-bold text-white">{timeLeft.seconds.toString().padStart(2, '0')}</div>
                                <div className="text-xs text-white/80">Seconds</div>
                              </div>
                            </div>
                            <div className="text-white/70 text-xs mt-3 text-center">
                              Starts: {new Date(activeTournament.start_time).toLocaleString('en-US', { 
                                weekday: 'short', 
                                month: 'short', 
                                day: 'numeric', 
                                hour: '2-digit', 
                                minute: '2-digit' 
                              })}
                            </div>
                          </div>

                          {/* Tournament Details */}
                          <div className="grid grid-cols-2 gap-4 mb-6">
                            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                              <div className="text-white/80 text-sm mb-1">Entry Fee</div>
                              <div className="text-white text-xl font-bold">₦{activeTournament.entry_fee?.toLocaleString()}</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                              <div className="text-white/80 text-sm mb-1">Prize Pool</div>
                              <div className="text-white text-xl font-bold">₦{activeTournament.prize_pool?.toLocaleString()}</div>
                            </div>
                          </div>

                          {/* Action Buttons */}
                          {hasJoinedTournament ? (
                            <div className="bg-emerald-500 text-white py-4 rounded-xl text-center font-bold shadow-lg">
                              <i className="ri-checkbox-circle-line mr-2"></i>
                              You're Registered! Tournament starts at {new Date(activeTournament.start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <button
                                onClick={handleJoinTournament}
                                disabled={isJoining}
                                className="w-full bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-gray-900 font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {isJoining ? (
                                  <span className="flex items-center justify-center gap-2">
                                    <i className="ri-loader-4-line animate-spin"></i>
                                    Joining...
                                  </span>
                                ) : (
                                  <span className="flex items-center justify-center gap-2">
                                    <i className="ri-trophy-line"></i>
                                    Join Tournament - ₦{activeTournament.entry_fee?.toLocaleString()}
                                  </span>
                                )}
                              </button>
                              
                              {/* Buy Lifelines Button - Show for non-registered users too */}
                              <button
                                onClick={() => setShowLifelineModal(true)}
                                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl whitespace-nowrap cursor-pointer"
                              >
                                <i className="ri-heart-3-fill mr-2"></i>
                                Buy Lifelines for Tournament
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }
                    
                    // ✅ NUMBER DASH GAME CARD - Looks like number dash interface
                    return (
                      <div className="relative bg-gradient-to-br from-orange-600 via-red-600 to-pink-600 rounded-3xl shadow-2xl p-6 sm:p-8 transform hover:scale-105 transition-transform">
                        {/* Header */}
                        <div className="flex justify-between items-center mb-6">
                          <div className="flex items-center gap-3">
                            {activeTournament.description && (
                              <button
                                onClick={() => {
                                  setDescriptionContent(activeTournament.description);
                                  setShowDescriptionModal(true);
                                }}
                                className="w-8 h-8 bg-white/20 backdrop-blur-sm text-white rounded-full flex items-center justify-center hover:bg-white/30 transition-colors cursor-pointer flex-shrink-0 shadow-lg"
                                aria-label="View tournament hint"
                              >
                                <i className="ri-question-line text-lg"></i>
                              </button>
                            )}
                            <div className="flex items-center gap-2">
                              <i className="ri-hashtag text-2xl text-white"></i>
                              <h3 className="text-xl sm:text-2xl font-bold text-white">{activeTournament.title || activeTournament.name || 'Tournament'}</h3>
                            </div>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            activeTournament.status === 'active' 
                              ? 'bg-green-400 text-green-900' 
                              : 'bg-yellow-400 text-yellow-900'
                          }`}>
                            {activeTournament.status === 'active' ? 'Live Now' : 'Starting Soon'}
                          </span>
                        </div>

                        {/* Sample Number Dash Card */}
                        <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-6 mb-6 shadow-xl">
                          <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white px-4 py-2 rounded-lg mb-4 font-semibold text-center">
                            Tap numbers in order: 1 → 10
                          </div>
                          <div className="relative h-40">
                            {[
                              { num: 1, top: '10%', left: '15%' },
                              { num: 2, top: '60%', left: '70%' },
                              { num: 3, top: '30%', left: '45%' },
                              { num: 5, top: '70%', left: '20%' },
                              { num: 7, top: '15%', left: '75%' },
                              { num: 8, top: '50%', left: '50%' }
                            ].map((item, idx) => (
                              <div
                                key={idx}
                                className="absolute w-12 h-12 bg-gradient-to-br from-orange-400 to-red-500 text-white rounded-full flex items-center justify-center font-bold text-xl shadow-lg cursor-pointer hover:scale-110 transition-transform"
                                style={{ top: item.top, left: item.left }}
                              >
                                {item.num}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Countdown Timer */}
                        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 mb-6">
                          <div className="text-white/90 text-sm mb-2 font-medium">
                            {activeTournament.status === 'active' ? 'Tournament Ends In' : 'Tournament Starts In'}
                          </div>
                          <div className="flex gap-2 justify-center">
                            <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                              <div className="text-2xl font-bold text-white">{timeLeft.hours.toString().padStart(2, '0')}</div>
                              <div className="text-xs text-white/80">Hours</div>
                            </div>
                            <div className="text-2xl font-bold text-white self-center">:</div>
                            <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                              <div className="text-2xl font-bold text-white">{timeLeft.minutes.toString().padStart(2, '0')}</div>
                              <div className="text-xs text-white/80">Minutes</div>
                            </div>
                            <div className="text-2xl font-bold text-white self-center">:</div>
                            <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-2 min-w-[60px]">
                              <div className="text-2xl font-bold text-white">{timeLeft.seconds.toString().padStart(2, '0')}</div>
                              <div className="text-xs text-white/80">Seconds</div>
                            </div>
                          </div>
                          <div className="text-white/70 text-xs mt-3 text-center">
                            Starts: {new Date(activeTournament.start_time).toLocaleString('en-US', { 
                              weekday: 'short', 
                              month: 'short', 
                              day: 'numeric', 
                              hour: '2-digit', 
                              minute: '2-digit' 
                            })}
                          </div>
                        </div>

                        {/* Tournament Details */}
                        <div className="grid grid-cols-2 gap-4 mb-6">
                          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                            <div className="text-white/80 text-sm mb-1">Entry Fee</div>
                            <div className="text-white text-xl font-bold">₦{activeTournament.entry_fee?.toLocaleString()}</div>
                          </div>
                          <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                            <div className="text-white/80 text-sm mb-1">Prize Pool</div>
                            <div className="text-white text-xl font-bold">₦{activeTournament.prize_pool?.toLocaleString()}</div>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        {hasJoinedTournament ? (
                          <div className="space-y-3">
                            <div className="bg-emerald-500 text-white py-4 rounded-xl text-center font-bold shadow-lg">
                              <i className="ri-checkbox-circle-line mr-2"></i>
                              You're Registered! Tournament starts at {new Date(activeTournament.start_time).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </div>
                            <button
                              onClick={() => setShowLifelineModal(true)}
                              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl cursor-pointer"
                            >
                              <i className="ri-heart-3-fill mr-2"></i>
                              Buy Lifelines for Tournament
                            </button>
                            {(() => {
                              const now = Date.now() + serverTimeOffset;
                              const startTime = new Date(activeTournament.start_time).getTime();
                              const timeUntilStart = startTime - now;
                              const waitingThreshold = (activeTournament.waiting_page_threshold_minutes || 5) * 60 * 1000;
                              
                              // Show "Go to Waiting Room" button only if within threshold
                              if (timeUntilStart <= waitingThreshold && timeUntilStart > 0) {
                                return (
                                  <button
                                    onClick={() => navigate(`/tournament-waiting?tournamentId=${activeTournament.id}`)}
                                    className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl cursor-pointer animate-pulse"
                                  >
                                    <i className="ri-door-open-line mr-2"></i>
                                    Go to Waiting Room
                                  </button>
                                );
                              }
                              return null;
                            })()}
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <button
                              onClick={handleJoinTournament}
                              disabled={isJoining}
                              className="w-full bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-gray-900 font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isJoining ? (
                                <span className="flex items-center justify-center gap-2">
                                  <i className="ri-loader-4-line animate-spin"></i>
                                  Joining...
                                </span>
                              ) : (
                                <span className="flex items-center justify-center gap-2">
                                  <i className="ri-trophy-line"></i>
                                  Join Tournament - ₦{activeTournament.entry_fee?.toLocaleString()}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={() => setShowLifelineModal(true)}
                              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-4 rounded-xl transition-all shadow-lg hover:shadow-xl cursor-pointer"
                            >
                              <i className="ri-heart-3-fill mr-2"></i>
                              Buy Lifelines for Tournament
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="bg-white rounded-3xl shadow-2xl p-8 text-center">
                  <i className="ri-trophy-line text-5xl text-gray-400 mb-4"></i>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">No Active Tournament</h3>
                  <p className="text-gray-600 mb-4">Check back soon for the next tournament!</p>
                  <button
                    onClick={handlePlayNow}
                    className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer"
                  >
                    Practice Quiz
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Tournament Countdown - Only visible on mobile */}
            {nextTournament && (
              <div className="md:hidden absolute bottom-8 left-4 right-4 bg-white/95 backdrop-blur-sm rounded-2xl p-4 shadow-2xl border-2 border-orange-300">
                <div className="flex items-center gap-3 mb-2">
                  <i className="ri-trophy-line text-2xl text-orange-600"></i>
                  <div>
                    <p className="text-xs font-semibold text-gray-600">Next Tournament</p>
                    <p className="text-sm font-bold text-gray-900">{nextTournament.title}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 bg-orange-100 rounded-lg p-2 text-center">
                    <div className="text-lg font-bold text-orange-600">{tournamentCountdown.days}</div>
                    <div className="text-xs text-gray-600">Days</div>
                  </div>
                  <div className="flex-1 bg-orange-100 rounded-lg p-2 text-center">
                    <div className="text-lg font-bold text-orange-600">{tournamentCountdown.hours}</div>
                    <div className="text-xs text-gray-600">Hours</div>
                  </div>
                  <div className="flex-1 bg-orange-100 rounded-lg p-2 text-center">
                    <div className="text-lg font-bold text-orange-600">{tournamentCountdown.minutes}</div>
                    <div className="text-xs text-gray-600">Mins</div>
                  </div>
                  <div className="flex-1 bg-orange-100 rounded-lg p-2 text-center">
                    <div className="text-lg font-bold text-orange-600">{tournamentCountdown.seconds}</div>
                    <div className="text-xs text-gray-600">Secs</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Demo Modal */}
      {showDemoMenu && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8 border-2 border-green-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-900">Choose Demo Game</h2>
              <button
                onClick={() => setShowDemoMenu(false)}
                className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-2xl text-gray-600"></i>
              </button>
            </div>

            <p className="text-gray-600 mb-8 text-center">
              Try any game for free! No login required, no entry fee.
            </p>

            <div className="grid md:grid-cols-2 gap-4">
              <button
                onClick={() => handleDemoGameSelect('quiz', 'Trivia')}
                className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-300 rounded-2xl p-6 hover:shadow-xl transition-all cursor-pointer text-center"
              >
                <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-question-line text-3xl text-white"></i>
                </div>
                <h3 className="font-bold text-gray-900 text-lg mb-2">Trivia</h3>
                <p className="text-sm text-gray-600">Answer questions</p>
              </button>

              <button
                onClick={() => handleDemoGameSelect('word-puzzle', 'Word Puzzle')}
                className="bg-gradient-to-br from-purple-50 to-purple-100 border-2 border-purple-300 rounded-2xl p-6 hover:shadow-xl transition-all cursor-pointer text-center"
              >
                <div className="w-16 h-16 bg-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-text text-3xl text-white"></i>
                </div>
                <h3 className="font-bold text-gray-900 text-lg mb-2">Word Puzzle</h3>
                <p className="text-sm text-gray-600">Solve word puzzles</p>
              </button>
            </div>

            <div className="mt-6 bg-green-50 border-2 border-green-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <i className="ri-information-line text-green-600 text-xl mt-1"></i>
                <div>
                  <p className="text-sm text-green-800 font-semibold mb-1">Demo Mode Features:</p>
                  <ul className="text-sm text-green-700 space-y-1">
                    <li>✓ Play for free</li>
                    <li>✓ No registration needed</li>
                    <li>✓ No entry fee</li>
                    <li>✓ Practice and learn</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showJoinSuccess && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="ri-checkbox-circle-fill text-3xl text-green-600"></i>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Successfully Joined!</h3>
            <p className="text-gray-600 mb-6">
              You're registered for the tournament. The waiting room will open 5 minutes before the tournament starts!
            </p>
            <div className="space-y-3">
              <button
                onClick={() => {
                  setShowJoinSuccess(false);
                  setShowLifelineModal(true);
                }}
                className="w-full bg-gradient-to-r from-purple-600 to-purple-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer"
              >
                Buy Lifelines
              </button>
              <button
                onClick={() => setShowJoinSuccess(false)}
                className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-xl font-bold transition-all cursor-pointer"
              >
                Stay on Homepage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Insufficient Funds Modal */}
      {showInsufficientFunds && (
        <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="ri-wallet-3-line text-3xl text-red-600"></i>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Insufficient Balance</h3>
            <p className="text-gray-600 mb-4">
              You need ₦{activeTournament?.entry_fee?.toLocaleString() || '0'} to join this tournament. 
              Please add funds to your account.
            </p>
            <Link
              to="/wallet"
              className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer inline-block"
            >
              Add Funds
            </Link>
            <button
              onClick={() => setShowInsufficientFunds(false)}
              className="ml-2 bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-xl font-bold transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Lifelines Purchase Modal */}
      {showLifelinesPurchase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-900">Purchase Lifelines</h2>
              <button
                onClick={() => setShowLifelinesPurchase(false)}
                className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-2xl text-gray-600"></i>
              </button>
            </div>

            {/* Balance Display */}
            <div className="bg-gradient-to-r from-green-50 to-blue-50 rounded-2xl p-4 mb-6">
              <div className="text-sm text-gray-600 mb-1">Your Balance</div>
              <div className="text-3xl font-bold text-gray-900">₦{userProfile?.total_winnings?.toLocaleString() || '0'}</div>
            </div>

            {/* Current Lifelines */}
            <div className="bg-purple-50 rounded-2xl p-4 mb-6">
              <div className="text-sm font-semibold text-gray-700 mb-3">Your Lifelines</div>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center">
                  <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center">
                    <i className="ri-divide-line text-2xl text-white"></i>
                  </div>
                  <div className="text-xs text-gray-600">50/50</div>
                  <div className="text-sm font-bold text-gray-900">{userLifelines.fifty_fifty || 0}</div>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                    <i className="ri-skip-forward-line text-2xl text-white"></i>
                  </div>
                  <div className="text-xs text-gray-600">Skip</div>
                  <div className="text-sm font-bold text-gray-900">{userLifelines.skip_question || 0}</div>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-orange-600 rounded-full flex items-center justify-center">
                    <i className="ri-time-line text-2xl text-white"></i>
                  </div>
                  <div className="text-xs text-gray-600">Extra Time</div>
                  <div className="text-sm font-bold text-gray-900">{userLifelines.extra_time || 0}</div>
                </div>
              </div>
            </div>

            {/* Lifeline Options */}
            <div className="space-y-4">
              {/* 50/50 Lifeline */}
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 border-2 border-purple-300 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-purple-600 rounded-full flex items-center justify-center">
                      <i className="ri-divide-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">50/50</h3>
                      <p className="text-sm text-gray-600">Remove 2 wrong answers</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-purple-600">₦100</div>
                  </div>
                </div>
                <button
                  onClick={() => handlePurchaseLifeline('fifty_fifty', 100)}
                  disabled={isPurchasing}
                  className="w-full bg-gradient-to-r from-purple-600 to-purple-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPurchasing ? 'Processing...' : 'Buy Now'}
                </button>
              </div>

              {/* Skip Question Lifeline */}
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-300 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center">
                      <i className="ri-skip-forward-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">Skip Question</h3>
                      <p className="text-sm text-gray-600">Skip difficult questions</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-blue-600">₦150</div>
                  </div>
                </div>
                <button
                  onClick={() => handlePurchaseLifeline('skip_question', 150)}
                  disabled={isPurchasing}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPurchasing ? 'Processing...' : 'Buy Now'}
                </button>
              </div>

              {/* Extra Time Lifeline */}
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 border-2 border-orange-300 rounded-2xl p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-orange-600 rounded-full flex items-center justify-center">
                      <i className="ri-time-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">Extra Time</h3>
                      <p className="text-sm text-gray-600">Add 10 seconds to timer</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-orange-600">₦120</div>
                  </div>
                </div>
                <button
                  onClick={() => handlePurchaseLifeline('extra_time', 120)}
                  disabled={isPurchasing}
                  className="w-full bg-gradient-to-r from-orange-600 to-orange-700 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isPurchasing ? 'Processing...' : 'Buy Now'}
                </button>
              </div>
            </div>

            <div className="mt-6 bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <i className="ri-information-line text-blue-600 text-xl mt-1"></i>
                <div>
                  <p className="text-sm text-blue-800 font-semibold mb-1">How Lifelines Work:</p>
                  <ul className="text-sm text-blue-700 space-y-1">
                    <li>✓ Use during tournaments to boost your score</li>
                    <li>✓ Each lifeline can be used once per question</li>
                    <li>✓ Purchase multiple lifelines for better chances</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ ADD: Lifeline Purchase Modal */}
      {showLifelineModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold text-gray-900">Purchase Lifelines</h2>
              <button
                onClick={() => setShowLifelineModal(false)}
                className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-2xl text-gray-600"></i>
              </button>
            </div>

            {/* Balance Display */}
            <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-2xl p-6 mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Your Balance</p>
                  <p className="text-3xl font-bold text-gray-900">₦{userBalance.toLocaleString()}</p>
                </div>
                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center">
                  <i className="ri-wallet-3-fill text-3xl text-purple-600"></i>
                </div>
              </div>
            </div>

            {/* Current Lifelines */}
            <div className="bg-gray-50 rounded-2xl p-6 mb-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Your Lifelines</h3>
              <div className="grid grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <i className="ri-delete-bin-line text-xl text-purple-600"></i>
                  </div>
                  <p className="text-xs text-gray-600">50/50</p>
                  <p className="text-sm font-bold text-gray-900">{userLifelines.fifty_fifty || 0}</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <i className="ri-skip-forward-line text-xl text-blue-600"></i>
                  </div>
                  <p className="text-xs text-gray-600">Skip</p>
                  <p className="text-sm font-bold text-gray-900">{userLifelines.skip || 0}</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <i className="ri-time-line text-xl text-green-600"></i>
                  </div>
                  <p className="text-xs text-gray-600">Extra Time</p>
                  <p className="text-sm font-bold text-gray-900">{userLifelines.extra_time || 0}</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <i className="ri-lightbulb-line text-xl text-orange-600"></i>
                  </div>
                  <p className="text-xs text-gray-600">Hint</p>
                  <p className="text-sm font-bold text-gray-900">{userLifelines.hint || 0}</p>
                </div>
              </div>
            </div>

            {/* Available Lifelines */}
            <div className="space-y-4 mb-6">
              <h3 className="text-lg font-bold text-gray-900">Available Lifelines</h3>
              
              {/* 50/50 */}
              <div className="bg-gradient-to-r from-purple-50 to-purple-100 rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-purple-600 rounded-full flex items-center justify-center">
                      <i className="ri-delete-bin-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-gray-900">50/50</h4>
                      <p className="text-sm text-gray-600">Remove 2 wrong answers</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-purple-600">₦{lifelinePrices.fifty_fifty}</p>
                    <button
                      onClick={() => handlePurchaseLifeline('fifty_fifty', lifelinePrices.fifty_fifty)}
                      className="mt-2 px-6 py-2 bg-purple-600 text-white rounded-full hover:bg-purple-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {userLifelines.fifty_fifty > 0 ? 'Buy Another' : 'Buy Now'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Skip */}
              <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-blue-600 rounded-full flex items-center justify-center">
                      <i className="ri-skip-forward-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-gray-900">Skip Question</h4>
                      <p className="text-sm text-gray-600">Skip difficult questions</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-blue-600">₦{lifelinePrices.skip}</p>
                    <button
                      onClick={() => handlePurchaseLifeline('skip', lifelinePrices.skip)}
                      className="mt-2 px-6 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {userLifelines.skip > 0 ? 'Buy Another' : 'Buy Now'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Extra Time */}
              <div className="bg-gradient-to-r from-green-50 to-green-100 rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-green-600 rounded-full flex items-center justify-center">
                      <i className="ri-time-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-gray-900">Extra Time</h4>
                      <p className="text-sm text-gray-600">Add 10 seconds to timer</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-green-600">₦{lifelinePrices.extra_time}</p>
                    <button
                      onClick={() => handlePurchaseLifeline('extra_time', lifelinePrices.extra_time)}
                      className="mt-2 px-6 py-2 bg-green-600 text-white rounded-full hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {userLifelines.extra_time > 0 ? 'Buy Another' : 'Buy Now'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Hint */}
              <div className="bg-gradient-to-r from-orange-50 to-orange-100 rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-orange-600 rounded-full flex items-center justify-center">
                      <i className="ri-lightbulb-line text-2xl text-white"></i>
                    </div>
                    <div>
                      <h4 className="text-lg font-bold text-gray-900">Hint</h4>
                      <p className="text-sm text-gray-600">Get a helpful hint</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-orange-600">₦{lifelinePrices.hint}</p>
                    <button
                      onClick={() => handlePurchaseLifeline('hint', lifelinePrices.hint)}
                      className="mt-2 px-6 py-2 bg-orange-600 text-white rounded-full hover:bg-orange-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {userLifelines.hint > 0 ? 'Buy Another' : 'Buy Now'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Info */}
            <div className="bg-blue-50 rounded-2xl p-6">
              <h4 className="text-sm font-bold text-gray-900 mb-3">How Lifelines Work:</h4>
              <ul className="space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <i className="ri-check-line text-green-600 mt-0.5"></i>
                  <span>Use during tournaments to boost your score</span>
                </li>
                <li className="flex items-start gap-2">
                  <i className="ri-check-line text-green-600 mt-0.5"></i>
                  <span>Each lifeline can be used once per question</span>
                </li>
                <li className="flex items-start gap-2">
                  <i className="ri-check-line text-green-600 mt-0.5"></i>
                  <span>Purchase multiple lifelines to use in different rounds</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Game Types Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Choose Your Game</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Multiple game modes to test your skills and win cash prizes
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {games.map((game) => {
              const status = getGameStatus(game);
              return (
                <div
                  key={game.id}
                  onClick={() => handleGameClick(game)}
                  className={`bg-white p-8 rounded-2xl shadow-lg hover:shadow-xl transition-all border-2 relative group cursor-pointer ${
                    status.available ? 'border-blue-500' : 'border-red-500'
                  }`}
                >
                  {/* Status Badge */}
                  <div className={`absolute -top-3 left-6 ${status.color} text-white px-3 py-1 rounded-full font-bold`}>
                    {status.status}
                  </div>

                  {/* Lock Icon for Locked Games */}
                  {!status.available && (
                    <div className="absolute top-4 right-4 w-10 h-10 bg-red-600 rounded-full flex items-center justify-center shadow-lg">
                      <i className="ri-lock-fill text-white text-xl"></i>
                    </div>
                  )}

                  {/* Game Icon */}
                  <div className={`w-20 h-20 bg-gradient-to-br ${
                    status.available ? 'from-blue-500 to-blue-600' : 'from-red-500 to-red-600'
                  } rounded-2xl flex items-center justify-center mb-6 mx-auto group-hover:scale-110 transition-transform`}>
                    <i className={`${game.icon || 'ri-gamepad-line'} text-4xl text-white`}></i>
                  </div>

                  {/* Game Title */}
                  <h3 className="text-2xl font-bold text-gray-900 mb-3 text-center">{game.name}</h3>

                  {/* Game Description */}
                  <p className="text-gray-600 text-center mb-6 leading-relaxed">
                    {game.is_locked ? (game.lock_reason || 'Currently unavailable') : game.description}
                  </p>

                  {/* Game Details */}
                  <div className="space-y-3 mb-6">
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <i className={`ri-time-line ${status.available ? 'text-blue-600' : 'text-red-600'}`}></i>
                      <span>{game.time_per_question || 5} seconds per question</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <i className={`ri-money-dollar-circle-line ${status.available ? 'text-blue-600' : 'text-red-600'}`}></i>
                      <span>₦{game.prize_per_question || 100} per correct answer</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <i className={`ri-ticket-line ${status.available ? 'text-blue-600' : 'text-red-600'}`}></i>
                      <span>Entry: ₦{game.entry_fee || 200}</span>
                    </div>
                  </div>

                  {/* Play Button or Lock Status */}
                  {status.available ? (
                    <div className="block w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-3 rounded-xl font-bold text-center hover:shadow-lg transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer">
                      {isAuthenticated ? "Play Now" : "Login to Play"}
                    </div>
                  ) : (
                    <div className="block w-full bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-3 rounded-xl font-bold text-center whitespace-nowrap">
                      🔒 Locked by Admin
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="text-center mt-12">
            <button
              onClick={handleDemoClick}
              className="bg-gradient-to-r from-green-600 to-green-700 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
            >
              <i className="ri-play-circle-line text-2xl"></i>
              Try Demo (No Login Required)
            </button>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-20 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">How It Works</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Get started in minutes and start winning cash prizes
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl font-bold text-blue-600">1</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">Sign Up</h3>
              <p className="text-gray-600">
                Create your free account in less than 2 minutes
              </p>
            </div>

            <div className="text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl font-bold text-green-600">2</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">Verify KYC</h3>
              <p className="text-gray-600">
                Complete quick verification to join tournaments
              </p>
            </div>

            <div className="text-center">
              <div className="w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl font-bold text-purple-600">3</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">Play &amp; Win</h3>
              <p className="text-gray-600">
                Answer questions correctly and climb the leaderboard
              </p>
            </div>

            <div className="text-center">
              <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl font-bold text-orange-600">4</span>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-3">Cash Out</h3>
              <p className="text-gray-600">
                Withdraw your winnings instantly to your bank account
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 bg-gradient-to-b from-gray-50 to-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">What Winners Are Saying</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Join thousands of Nigerians who are winning real cash every day
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {testimonials.map((testimonial, index) => (
              <div key={index} className="bg-white rounded-2xl p-6 shadow-lg">
                <div className="flex items-center mb-4">
                  <img 
                    src={testimonial.image}
                    alt={testimonial.name}
                    className="w-12 h-12 rounded-full mr-3 object-cover"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(testimonial.name)}&background=random`;
                    }}
                  />
                  <div>
                    <h4 className="font-bold text-gray-900">{testimonial.name}</h4>
                    <p className="text-sm text-gray-600">{testimonial.location}</p>
                  </div>
                </div>
                <div className="flex mb-3">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <i key={i} className="ri-star-fill text-yellow-500"></i>
                  ))}
                </div>
                <p className="text-gray-700 mb-4">&quot;{testimonial.text}&quot;</p>
                <div className="text-right">
                  <span className="text-sm text-gray-600">Total Winnings</span>
                  <div className="text-2xl font-bold text-green-600">{testimonial.earnings}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Leaderboard Preview */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Top Players This Week</h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              See who&apos;s winning big on WinWize this week
            </p>
          </div>

          <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-3xl p-8">
            {isLoadingLeaderboard ? (
              <div className="text-center py-8">
                <i className="ri-loader-4-line text-4xl text-blue-600 animate-spin"></i> 
                <p className="text-gray-600 mt-4">Loading leaderboard...</p>
              </div>
            ) : topPlayers.length > 0 ? (
              <div className="space-y-3">
                {topPlayers.map((player, index) => (
                  <div key={index} className="bg-white rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
                        index === 0 ? 'bg-yellow-500' :
                        index === 1 ? 'bg-gray-400' :
                        index === 2 ? 'bg-orange-600' :
                        'bg-blue-500'
                      }`}>
                        {player.rank}
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900">{player.name}</h4>
                        <p className="text-sm text-gray-600">{player.gamesWon} win{player.gamesWon > 1 ? 's' : ''}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold text-green-600">₦{player.earnings.toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <i className="ri-trophy-line text-4xl text-gray-400 mb-4"></i>
                <p className="text-gray-600">No tournament winners this week yet. Be the first!</p>
              </div>
            )}
            <div className="text-center mt-6">
              <Link
                to="/leaderboard"
                className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-3 rounded-xl font-bold hover:shadow-xl transition-all inline-block"
              >
                View Full Leaderboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-blue-600 to-purple-600">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 text-center">
          <h2 className="text-4xl lg:text-5xl font-bold text-white mb-6">
            Ready to Win Real Cash?
          </h2>
          <p className="text-xl text-blue-100 mb-8 max-w-3xl mx-auto">
            Join over 500,000 Nigerian players who are testing their knowledge and winning real money every day
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={handleGetStarted}
              className="bg-white text-blue-600 px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer"
            >
              Get Started Now
            </button>
            <Link
              to="/how-it-works"
              className="bg-transparent border-2 border-white text-white px-8 py-4 rounded-xl font-bold text-lg hover:bg-white hover:text-blue-600 transition-all cursor-pointer inline-block"
            >
              Learn More
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-300 py-12">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                  <i className="ri-money-dollar-circle-fill text-xl text-white"></i>
                </div>
                <span className="text-xl font-bold text-white">WinWize</span>
              </div>
              <p className="text-sm">
                Nigeria&apos;s most trusted trivia platform for winning real cash prizes.
              </p>
            </div>

            <div>
              <h4 className="text-white font-bold mb-4">Quick Links</h4>
              <ul className="space-y-2">
                <li><Link to="/how-it-works" className="hover:text-white transition-colors cursor-pointer">How It Works</Link></li>
                <li><Link to="/leaderboard" className="hover:text-white transition-colors cursor-pointer">Leaderboard</Link></li>
                <li><Link to="/faq" className="hover:text-white transition-colors cursor-pointer">FAQ</Link></li>
                <li><Link to="/contact" className="hover:text-white transition-colors cursor-pointer">Contact Us</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-bold mb-4">Legal</h4>
              <ul className="space-y-2">
                <li><Link to="/terms" className="hover:text-white transition-colors cursor-pointer">Terms of Service</Link></li>
                <li><Link to="/privacy" className="hover:text-white transition-colors cursor-pointer">Privacy Policy</Link></li>
                <li><Link to="/responsible-gaming" className="hover:text-white transition-colors cursor-pointer">Responsible Gaming</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-bold mb-4">Connect</h4>
              <div className="flex gap-4 mb-4">
                <a href="#" className="w-12 h-12 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700 transition-colors">
                  <i className="ri-facebook-fill text-white"></i>
                </a>
                <a href="#" className="w-12 h-12 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700 transition-colors">
                  <i className="ri-twitter-fill text-white"></i>
                </a>
                <a href="#" className="w-12 h-12 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700 transition-colors">
                  <i className="ri-instagram-fill text-white"></i>
                </a>
                <a href="#" className="w-12 h-12 bg-gray-800 rounded-full flex items-center justify-center hover:bg-gray-700 transition-colors">
                  <i className="ri-whatsapp-fill text-white"></i>
                </a>
              </div>
              <p className="text-sm">
                Need help? support@winwize.ng
              </p>
            </div>
          </div>

          <div className="border-t border-gray-800 mt-8 pt-8 text-center">
            <p className="text-sm">
              © 2024 WinWize. All rights reserved. Licensed by the National Lottery Regulatory Commission.
            </p>
          </div>
        </div>
      </footer>

      {/* Tournament Description Modal */}
      <AlertModal
        isOpen={showDescriptionModal}
        onClose={() => setShowDescriptionModal(false)}
        title="Tournament Hint"
        message={descriptionContent}
        type="info"
        buttonText="Got it"
      />
    </div>
  );
}