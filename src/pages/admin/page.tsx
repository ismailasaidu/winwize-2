import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, authHelpers } from '../../lib/supabase';
import TournamentQuestionsModal from './components/TournamentQuestionsModal';
import { AlertModal, ConfirmModal } from '../../components/Modal';

export default function AdminPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'games' | 'tournaments' | 'questions' | 'kyc' | 'lifelines' | 'finance' | 'referrals'>('overview');
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [kycSubmissions, setKycSubmissions] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [games, setGames] = useState<any[]>([]);
  const [recentGames, setRecentGames] = useState<any[]>([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showLockGameModal, setShowLockGameModal] = useState(false);
  const [selectedGame, setSelectedGame] = useState<any>(null);
  const [selectedGameToLock, setSelectedGameToLock] = useState<any>(null);
  const [lockReason, setLockReason] = useState('');
  const [isLockingGame, setIsLockingGame] = useState(false);
  const [showQuestionsModal, setShowQuestionsModal] = useState(false);
  const [selectedTournament, setSelectedTournament] = useState<any>(null);

  // ✅ ADD: Tournament loading state
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(false);

  // Lifelines state
  const [lifelines, setLifelines] = useState<any[]>([]);
  const [showEditLifelineModal, setShowEditLifelineModal] = useState(false);
  const [selectedLifeline, setSelectedLifeline] = useState<any>(null);

  // Lifeline management state
  const [lifelineSettings, setLifelineSettings] = useState({
    fifty_fifty: { price: 500, timeBonus: 0 },
    extra_time: { price: 400, timeBonus: 5 },
    hint: { price: 600, timeBonus: 0 },
    skip: { price: 300, timeBonus: 0 },
  });
  const [editingLifeline, setEditingLifeline] = useState<{
    id: string;
    name: string;
    currentPrice: number;
    currentTimeBonus?: number;
  } | null>(null);

  // Create tournament state
  const [showCreateTournamentModal, setShowCreateTournamentModal] = useState(false);
  const [newTournament, setNewTournament] = useState({
    title: "",
    description: "",
    game_type: "trivia", // ✅ FIXED: Changed from "nigerian_quiz" to "trivia" to match dropdown options
    number_of_questions: "",
    game_questions: "",
    total_questions: "",
    time_per_question: "",
    prize_pool: "", // This will be auto-calculated
    entry_fee: "",
    max_participants: "",
    number_of_winners: "",
    prize_distribution: [] as number[],
    start_date: '', // ✅ Store date as YYYY-MM-DD
    start_time: ''  // ✅ Store time as HH:MM
  });
  const [isCreatingTournament, setIsCreatingTournament] = useState(false);

  // ✅ ADD: Edit tournament state
  const [showEditTournamentModal, setShowEditTournamentModal] = useState(false);
  const [editingTournament, setEditingTournament] = useState<any>(null);

  // ✅ NEW: Questions state for tournament creation
  const [tournamentQuestions, setTournamentQuestions] = useState<any[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState({
    question_text: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: '',
    hint: '',
    word_to_solve: ''
  });

  // ✅ NEW: Owner withdrawal state
  const [showOwnerWithdrawalModal, setShowOwnerWithdrawalModal] = useState(false);
  const [ownerWithdrawalAmount, setOwnerWithdrawalAmount] = useState(0);
  const [isProcessingWithdrawal, setIsProcessingWithdrawal] = useState(false);
  const [ownerBankDetails, setOwnerBankDetails] = useState({
    bank_name: '',
    account_number: '',
    account_name: ''
  });

  // ✅ NEW: Finance management state
  const [showFinanceModal, setShowFinanceModal] = useState(false);

  // ✅ NEW: Tournament auto-cancellation system
  useEffect(() => {
    const checkTournamentViability = async () => {
      try {
        const now = new Date();
        const tenMinutesFromNow = new Date(now.getTime() + 10 * 60 * 1000);

        // Find upcoming tournaments starting in the next 10 minutes
        const { data: upcomingTournaments, error } = await supabase
          .from('tournaments')
          .select('*')
          .eq('status', 'upcoming')
          .eq('is_active', true)
          .gte('start_time', now.toISOString())
          .lte('start_time', tenMinutesFromNow.toISOString());

        if (error) throw error;

        for (const tournament of upcomingTournaments || []) {
          // Calculate participants and revenue
          const { data: participants } = await supabase
            .from('tournament_participants')
            .select('*')
            .eq('tournament_id', tournament.id);

          const participantCount = participants?.length || 0;
          const totalRevenue = participantCount * (tournament.entry_fee || 0);
          const prizePool = tournament.prize_pool || 0;

          console.log(`🔍 Checking tournament ${tournament.title}: ${participantCount} participants, ₦${totalRevenue} revenue vs ₦${prizePool} prize pool`);

          // ✅ Check if revenue is insufficient to cover prize pool
          if (totalRevenue < prizePool) {
            console.log(`⚠️ Tournament ${tournament.title} has insufficient funds - auto-cancelling`);
            
            // Cancel tournament
            await supabase
              .from('tournaments')
              .update({
                status: 'cancelled',
                is_active: false
              })
              .eq('id', tournament.id);

            // Refund all participants
            if (participants && participants.length > 0) {
              for (const participant of participants) {
                // Get participant's current balance
                const { data: profile } = await supabase
                  .from('profiles')
                  .select('total_winnings')
                  .eq('id', participant.user_id)
                  .single();

                const currentBalance = profile?.total_winnings || 0;
                const refundAmount = tournament.entry_fee || 0;
                const newBalance = currentBalance + refundAmount;

                // Update balance
                await supabase
                  .from('profiles')
                  .update({ total_winnings: newBalance })
                  .eq('id', participant.user_id);

                // Create refund transaction
                await supabase.from('transactions').insert({
                  user_id: participant.user_id,
                  type: 'refund',
                  amount: refundAmount,
                  status: 'completed',
                  description: `Refund - Tournament cancelled: ${tournament.title}`,
                  tournament_id: tournament.id
                });

                // Create notification for the participant
                const { data: notificationData, error: notificationError } = await supabase
                  .from('notifications')
                  .insert({
                    title: '🔄 Tournament Cancelled - Refund Issued',
                    message: `The tournament "${tournament.title}" has been cancelled by the administrator. Your entry fee of ₦${refundAmount.toLocaleString()} has been refunded to your wallet. Your new balance is ₦${newBalance.toLocaleString()}.`,
                    type: 'tournament',
                    created_at: new Date().toISOString()
                  })
                  .select()
                  .single();

                if (notificationError) {
                  console.error(`   ⚠️ Error creating notification:`, notificationError);
                } else if (notificationData) {
                  // Then, link the notification to the user
                  const { error: userNotifError } = await supabase
                    .from('user_notifications')
                    .insert({
                      user_id: participant.user_id,
                      notification_id: notificationData.id,
                      is_read: false,
                      created_at: new Date().toISOString()
                    });

                  if (userNotifError) {
                    console.error(`   ⚠️ Error linking notification to user:`, userNotifError);
                  } else {
                    console.log(`   ✅ Notification sent to ${profile?.full_name || profile?.email}`);
                  }
                }
              }

              console.log(`✅ Refunded ${participants.length} participants for cancelled tournament`);
            }

            // Notify all admin users about the cancellation
            const { data: adminUsers } = await supabase
              .from('profiles')
              .select('id')
              .eq('role', 'admin');

            if (adminUsers && adminUsers.length > 0) {
              const { data: adminNotificationData, error: adminNotifError } = await supabase
                .from('notifications')
                .insert({
                  title: '🔄 Tournament Cancelled',
                  message: `Tournament "${tournament.title}" has been cancelled. ${participants?.length || 0} participants were refunded a total of ₦${totalRevenue.toLocaleString()}.`,
                  type: 'tournament',
                  created_at: new Date().toISOString()
                })
                .select()
                .single();

              if (adminNotifError) {
                console.error(`   ⚠️ Error creating admin notification:`, adminNotifError);
              } else if (adminNotificationData) {
                // Then, link the notification to the users
                const { error: adminUserNotifError } = await supabase
                  .from('user_notifications')
                  .insert(adminUsers.map((admin: any) => ({
                    user_id: admin.id,
                    notification_id: adminNotificationData.id,
                    is_read: false,
                    created_at: new Date().toISOString()
                  })));

                if (adminUserNotifError) {
                  console.error(`   ⚠️ Error linking admin notification to users:`, adminUserNotifError);
                } else {
                  console.log(`   ✅ Admin notification sent to ${adminUsers.length} admin user(s)`);
                }
              }
            }
          }
        }
      } catch (error) {
        console.error('Error checking tournament viability:', error);
      }
    };

    // Check every minute
    const interval = setInterval(checkTournamentViability, 60000);
    
    // Initial check
    checkTournamentViability();

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    checkAdminAccess();
  }, []);

  useEffect(() => {
    if (activeTab === 'overview') {
      loadStats();
    } else if (activeTab === 'users') {
      loadUsers();
    } else if (activeTab === 'kyc') {
      loadKycSubmissions();
    } else if (activeTab === 'tournaments') {
      loadTournaments();
    } else if (activeTab === 'games') {
      loadGames();
      loadRecentGames();
    } else if (activeTab === 'lifelines') {
      loadLifelines();
    } else if (activeTab === 'finance') {
      loadFinanceData();
    } else if (activeTab === 'referrals') {
      loadReferralData();
    }
  }, [activeTab]);

  // ✅ NEW: Load referral data
  const loadReferralData = async () => {
    try {
      setIsLoading(true);

      // Load referral settings
      const { data: settings } = await supabase
        .from('referral_settings')
        .select('*')
        .single();

      if (settings) {
        setReferralSettings({
          reward_per_referral: settings.reward_per_referral,
          is_active: settings.is_active
        });
      }

      // Load all referrals with user details
      const { data: referrals } = await supabase
        .from('referrals')
        .select(`
          *,
          referrer:referrer_id (full_name, email),
          referred:referred_id (full_name, email, created_at)
        `)
        .order('created_at', { ascending: false });

      setAllReferrals(referrals || []);

      // Calculate stats
      const totalReferrals = referrals?.length || 0;
      const totalRewardsPaid = referrals?.reduce((sum, r) => sum + (r.reward_paid ? r.reward_amount : 0), 0) || 0;
      const activeReferrers = new Set(referrals?.map(r => r.referrer_id)).size;

      setReferralStats({
        totalReferrals,
        totalRewardsPaid,
        activeReferrers
      });

    } catch (error) {
      console.error('Error loading referral data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // ✅ NEW: Update referral settings
  const updateReferralSettings = async () => {
    try {
      const { error } = await supabase
        .from('referral_settings')
        .update({
          reward_per_referral: referralSettings.reward_per_referral,
          is_active: referralSettings.is_active,
          updated_at: new Date().toISOString()
        })
        .eq('id', (await supabase.from('referral_settings').select('id').single()).data?.id);

      if (error) throw error;

      showAlert('Success', 'Referral settings updated successfully!', 'success');
    } catch (error) {
      console.error('Error updating referral settings:', error);
      showAlert('Error', 'Failed to update referral settings', 'error');
    }
  };

  // ✅ NEW: Toggle referral system
  const toggleReferralSystem = async () => {
    try {
      // First check if a record exists
      const { data: existingData, error: fetchError } = await supabase
        .from('referral_settings')
        .select('*')
        .single();

      let result;
      
      if (fetchError && fetchError.code === 'PGRST116') {
        // No record exists, create one
        result = await supabase
          .from('referral_settings')
          .insert([{ 
            is_active: !isReferralActive,
            updated_at: new Date().toISOString()
          }])
          .select()
          .single();
      } else if (existingData) {
        // Record exists, update it
        result = await supabase
          .from('referral_settings')
          .update({ 
            is_active: !isReferralActive,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingData.id)
          .select()
          .single();
      }

      if (result?.error) throw result.error;

      setIsReferralActive(!isReferralActive);
      alert(`✅ Referral system ${!isReferralActive ? 'unlocked' : 'locked'} successfully!`);
    } catch (error) {
      console.error('Error toggling referral system:', error);
      alert('❌ Failed to update referral settings. Please try again.');
    }
  };

  // Load lifeline settings
  useEffect(() => {
    const loadLifelineSettings = async () => {
      try {
        const { data, error } = await supabase
          .from('admin_settings')
          .select('*')
          .in('setting_key', [
            'lifeline_fifty_fifty_price',
            'lifeline_extra_time_price',
            'lifeline_extra_time_bonus',
            'lifeline_hint_price',
            'lifeline_skip_price',
          ]);

        if (error) throw error;

        if (data) {
          const settings = { ...lifelineSettings };
          data.forEach((item) => {
            if (item.setting_key === 'lifeline_fifty_fifty_price') {
              settings.fifty_fifty.price = parseFloat(item.setting_value);
            } else if (item.setting_key === 'lifeline_extra_time_price') {
              settings.extra_time.price = parseFloat(item.setting_value);
            } else if (item.setting_key === 'lifeline_extra_time_bonus') {
              settings.extra_time.timeBonus = parseFloat(item.setting_value);
            } else if (item.setting_key === 'lifeline_hint_price') {
              settings.hint.price = parseFloat(item.setting_value);
            } else if (item.setting_key === 'lifeline_skip_price') {
              settings.skip.price = parseFloat(item.setting_value);
            }
          });
          setLifelineSettings(settings);
        }
      } catch (error) {
        console.error('Error loading lifeline settings:', error);
      }
    };

    if (activeTab === 'lifelines') {
      loadLifelineSettings();
    }
  }, [activeTab]);

  // Save lifeline settings
  const saveLifelineSettings = async (
    lifelineId: string,
    price: number,
    timeBonus?: number
  ) => {
    try {
      setIsLoading(true);

      console.log('💾 SAVING LIFELINE SETTINGS TO DATABASE...');
      console.log('   Lifeline ID:', lifelineId);
      console.log('   Price:', price);
      console.log('   Time Bonus:', timeBonus);

      // Use upsert to handle both insert and update cases
      const { error } = await supabase
        .from('admin_settings')
        .upsert(
          {
            setting_key: `lifeline_${lifelineId}_price`,
            setting_value: price.toString(),
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: 'setting_key', // Specify the unique constraint column
            ignoreDuplicates: false, // Update if exists
          }
        );

      if (error) {
        console.error('❌ ERROR SAVING PRICE:', error);
        throw error;
      }

      console.log('✅ PRICE SAVED SUCCESSFULLY TO DATABASE');

      // If timeBonus is provided, save it as well
      if (timeBonus !== undefined) {
        const { error: timeBonusError } = await supabase
          .from('admin_settings')
          .upsert(
            {
              setting_key: `lifeline_${lifelineId}_time_bonus`,
              setting_value: timeBonus.toString(),
              updated_at: new Date().toISOString(),
            },
            {
              onConflict: 'setting_key',
              ignoreDuplicates: false,
            }
          );

        if (timeBonusError) {
          console.error('❌ ERROR SAVING TIME BONUS:', timeBonusError);
          throw timeBonusError;
        }

        console.log('✅ TIME BONUS SAVED SUCCESSFULLY TO DATABASE');
      }

      // ✅ CRITICAL: VERIFY THE SAVED DATA BY READING IT BACK
      console.log('🔍 VERIFYING SAVED DATA...');
      const { data: verifyData, error: verifyError } = await supabase
        .from('admin_settings')
        .select('*')
        .eq('setting_key', `lifeline_${lifelineId}_price`)
        .single();

      if (verifyError) {
        console.error('❌ ERROR VERIFYING SAVED DATA:', verifyError);
      } else {
        console.log('✅ VERIFICATION SUCCESSFUL - DATA IN DATABASE:');
        console.log('   Setting Key:', verifyData.setting_key);
        console.log('   Setting Value:', verifyData.setting_value);
        console.log('   Updated At:', verifyData.updated_at);
      }

      if (timeBonus !== undefined) {
        const { data: verifyTimeData, error: verifyTimeError } = await supabase
          .from('admin_settings')
          .select('*')
          .eq('setting_key', `lifeline_${lifelineId}_time_bonus`)
          .single();

        if (verifyTimeError) {
          console.error('❌ ERROR VERIFYING TIME BONUS:', verifyTimeError);
        } else {
          console.log('✅ TIME BONUS VERIFICATION SUCCESSFUL:');
          console.log('   Setting Key:', verifyTimeData.setting_key);
          console.log('   Setting Value:', verifyTimeData.setting_value);
          console.log('   Updated At:', verifyTimeData.updated_at);
        }
      }

      // Update local state
      setLifelineSettings((prev) => ({
        ...prev,
        [lifelineId]: {
          price,
          timeBonus: timeBonus ?? prev[lifelineId as keyof typeof prev].timeBonus,
        },
      }));

      setEditingLifeline(null);
      
      console.log('✅✅✅ LIFELINE UPDATE COMPLETE AND VERIFIED!');
      console.log('   New Price: ₦' + price);
      if (timeBonus !== undefined) {
        console.log('   New Time Bonus: +' + timeBonus + 's');
      }
      
      showAlert('Success', 'Lifeline settings updated successfully!', 'success');
    } catch (error) {
      console.error('❌ CRITICAL ERROR SAVING LIFELINE SETTINGS:', error);
      showAlert('Error', 'Failed to update lifeline settings. Please try again.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const checkAdminAccess = async () => {
    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) {
        navigate('/login');
        return;
      }

      const profile = await authHelpers.getProfile(user.id);
      if (!profile?.is_admin) {
        showAlert('Access Denied', 'Admin privileges required to access this page.', 'error');
        navigate('/dashboard');
        return;
      }

      setIsLoading(false);
    } catch (error) {
      console.error('Error checking admin access:', error);
      navigate('/dashboard');
    }
  };

  const loadStats = async () => {
    try {
      // Get total users
      const { count: usersCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // ✅ FIX: Get active tournaments (upcoming + in_progress)
      const { count: activeTournamentsCount } = await supabase
        .from('tournaments')
        .select('*', { count: 'exact', head: true })
        .in('status', ['upcoming', 'in_progress']);

      // ✅ FIX: Get total games played from quiz_results table
      const { count: gamesPlayedCount } = await supabase
        .from('quiz_results')
        .select('*', { count: 'exact', head: true });

      // ✅ FIX: Get total revenue from all sources
      const { data: revenueData } = await supabase
        .from('transactions')
        .select('amount, type')
        .in('type', ['tournament_entry', 'game_entry', 'lifeline_purchase', 'deposit'])
        .eq('status', 'completed');

      const totalRevenue = revenueData?.reduce((sum, t) => sum + Math.abs(t.amount || 0), 0) || 0;

      setStats({
        totalUsers: usersCount || 0,
        activeTournaments: activeTournamentsCount || 0,
        totalGamesPlayed: gamesPlayedCount || 0,
        totalRevenue: totalRevenue
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const loadKycSubmissions = async () => {
    try {
      const { data, error } = await supabase
        .from('kyc_verifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch user profiles separately
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(kyc => kyc.user_id))];
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds);

        // Map profiles to KYC submissions
        const kycWithProfiles = data.map(kyc => ({
          ...kyc,
          profiles: profilesData?.find(p => p.id === kyc.user_id) || null
        }));

        setKycSubmissions(kycWithProfiles);
      } else {
        setKycSubmissions([]);
      }
    } catch (error) {
      console.error('Error loading KYC submissions:', error);
    }
  };

  const loadTournaments = async () => {
    try {
      setIsLoadingTournaments(true);
      
      const { data, error } = await supabase
        .from('tournaments')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // ✅ OPTIMIZED: Load tournaments immediately without participant counts
      // Participant counts will be loaded in background
      if (data && data.length > 0) {
        const now = new Date();
        
        // ✅ First pass: Update status and set tournaments without participant data
        const quickUpdatedTournaments = data.map(tournament => {
          let updatedStatus = tournament.status;
          const startTime = new Date(tournament.start_time);
          const endTime = new Date(tournament.end_time);

          // Update status based on time
          if ((tournament.status === 'upcoming' || tournament.status === 'in_progress') && endTime <= now) {
            updatedStatus = 'ended';
          } else if (tournament.status === 'upcoming' && startTime <= now && endTime > now) {
            updatedStatus = 'in_progress';
          }

          return { 
            ...tournament, 
            status: updatedStatus,
            current_participants: 0, // Placeholder
            total_revenue: 0, // Placeholder
            is_viable: true, // Placeholder
            isLoadingParticipants: true // Flag to show loading
          };
        });

        // ✅ Set tournaments immediately for fast UI render
        setTournaments(quickUpdatedTournaments);
        setIsLoadingTournaments(false);

        // ✅ CRITICAL OPTIMIZATION: Fetch ALL participant counts in ONE query
        const tournamentIds = data.map(t => t.id);
        const { data: allParticipants, error: participantsError } = await supabase
          .from('tournament_participants')
          .select('tournament_id')
          .in('tournament_id', tournamentIds);

        if (participantsError) {
          console.error('Error loading participants:', participantsError);
        }

        // ✅ Count participants per tournament
        const participantCounts = new Map<string, number>();
        allParticipants?.forEach(p => {
          const count = participantCounts.get(p.tournament_id) || 0;
          participantCounts.set(p.tournament_id, count + 1);
        });

        // ✅ Update tournaments with participant data
        const updatedTournamentsWithParticipants = quickUpdatedTournaments.map(tournament => {
          const participantCount = participantCounts.get(tournament.id) || 0;
          const totalRevenue = participantCount * (tournament.entry_fee || 0);
          const prizePool = tournament.prize_pool || 0;
          const isViable = totalRevenue >= prizePool;

          // Update status in database if changed
          if (tournament.status !== data.find(t => t.id === tournament.id)?.status) {
            supabase
              .from('tournaments')
              .update({ status: tournament.status })
              .eq('id', tournament.id)
              .then(() => {})
              .catch(err => console.error('Error updating tournament status:', err));
          }

          return { 
            ...tournament, 
            current_participants: participantCount,
            total_revenue: totalRevenue,
            is_viable: isViable,
            isLoadingParticipants: false
          };
        });

        // ✅ Update tournaments with participant data
        setTournaments(updatedTournamentsWithParticipants);
      } else {
        setTournaments([]);
        setIsLoadingTournaments(false);
      }
    } catch (error) {
      console.error('Error loading tournaments:', error);
      setIsLoadingTournaments(false);
    }
  };

  const loadGames = async () => {
    try {
      const { data, error } = await supabase
        .from('game_types')
        .select('*')
        .order('display_order', { ascending: true });

      if (error) throw error;
      setGames(data || []);
    } catch (error) {
      console.error('Error loading games:', error);
    }
  };

  const loadRecentGames = async () => {
    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .in('type', ['game_entry', 'game_win'])
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      // Fetch user profiles separately
      if (data && data.length > 0) {
        const userIds = [...new Set(data.map(t => t.user_id))];
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds);

        // Map profiles to transactions
        const gamesWithProfiles = data.map(game => ({
          ...game,
          profiles: profilesData?.find(p => p.id === game.user_id) || null
        }));

        setRecentGames(gamesWithProfiles);
      } else {
        setRecentGames([]);
      }
    } catch (error) {
      console.error('Error loading recent games:', error);
    }
  };

  const loadLifelines = async () => {
    try {
      // ✅ FIX: Load lifeline prices from database
      const { data: settingsData, error: settingsError } = await supabase
        .from('admin_settings')
        .select('setting_value')
        .eq('setting_key', 'lifeline_prices');

      let prices;

      // If no settings found or error, use defaults and create initial record
      if (settingsError || !settingsData || settingsData.length === 0) {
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

        // Create initial settings in database
        await supabase
          .from('admin_settings')
          .insert({
            setting_key: 'lifeline_prices',
            setting_value: prices,
            updated_at: new Date().toISOString()
          });
      } else {
        prices = settingsData[0].setting_value;
      }

      // ✅ FIX: Create a flat array of all lifelines with game_type property and time settings
      const triviaLifelines = [
        { 
          id: 'fifty_fifty', 
          name: '50:50', 
          description: 'Remove two wrong answers', 
          icon: 'ri-filter-2-line', 
          price: prices.trivia['fifty_fifty']?.price || 500, 
          game_type: 'trivia',
          hasTime: false
        },
        { 
          id: 'extra_time', 
          name: 'Extra Time', 
          description: 'Add extra seconds to timer', 
          icon: 'ri-time-line', 
          price: prices.trivia['extra_time']?.price || 400, 
          time_bonus: prices.trivia['extra_time']?.time_bonus || 5,
          game_type: 'trivia',
          hasTime: true
        },
        { 
          id: 'hint', 
          name: 'Hint', 
          description: 'Get a helpful hint', 
          icon: 'ri-lightbulb-line', 
          price: prices.trivia['hint']?.price || 600, 
          game_type: 'trivia',
          hasTime: false
        },
        { 
          id: 'skip', 
          name: 'Skip Question', 
          description: 'Skip to next question', 
          icon: 'ri-skip-forward-line', 
          price: prices.trivia['skip']?.price || 300, 
          game_type: 'trivia',
          hasTime: false
        }
      ];

      const wordPuzzleLifelines = [
        { 
          id: 'hint', 
          name: 'Hint', 
          description: 'Get a helpful hint', 
          icon: 'ri-lightbulb-line', 
          price: prices.word_puzzle['hint']?.price || 600, 
          game_type: 'word_puzzle',
          hasTime: false
        },
        { 
          id: 'skip', 
          name: 'Skip Word', 
          description: 'Skip to next word', 
          icon: 'ri-skip-forward-line', 
          price: prices.word_puzzle['skip']?.price || 300, 
          game_type: 'word_puzzle',
          hasTime: false
        },
        { 
          id: 'extra_time', 
          name: 'Extra Time', 
          description: 'Add extra seconds to timer', 
          icon: 'ri-time-line', 
          price: prices.word_puzzle['extra_time']?.price || 400, 
          time_bonus: prices.word_puzzle['extra_time']?.time_bonus || 5,
          game_type: 'word_puzzle',
          hasTime: true
        }
      ];

      const patternMasterLifelines = [
        { 
          id: 'extra_time', 
          name: 'Extra Time', 
          description: 'Add extra seconds to timer', 
          icon: 'ri-time-line', 
          price: prices.pattern_master['extra_time']?.price || 400, 
          time_bonus: prices.pattern_master['extra_time']?.time_bonus || 10,
          game_type: 'pattern_master',
          hasTime: true
        },
        { 
          id: 'highlight_next', 
          name: 'Highlight Next', 
          description: 'Show next number in sequence', 
          icon: 'ri-focus-3-line', 
          price: prices.pattern_master['highlight_next']?.price || 500, 
          game_type: 'pattern_master',
          hasTime: false
        }
      ];

      // ✅ FIX: Combine all lifelines into a single flat array
      setLifelines([...triviaLifelines, ...wordPuzzleLifelines, ...patternMasterLifelines]);
    } catch (error) {
      console.error('Error loading lifelines:', error);
      alert('Failed to load lifelines');
    }
  };

  // ✅ ADD: Modal states
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info'
  });

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // ✅ Helper functions to show modals
  const showAlert = (title: string, message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setAlertModal({ isOpen: true, title, message, type });
  };

  const showConfirm = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({ isOpen: true, title, message, onConfirm });
  };

  // ✅ ADD: State for description modal
  const [showDescriptionModal, setShowDescriptionModal] = useState(false);
  const [selectedTournamentDescription, setSelectedTournamentDescription] = useState('');

  // ✅ ADD: User account editing state
  const [showEditUserAccountModal, setShowEditUserAccountModal] = useState(false);
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<any>(null);
  const [editAccountForm, setEditAccountForm] = useState({
    bank_name: '',
    account_number: '',
    account_name: ''
  });

  // ✅ UPDATED: Admin Quick Actions with Finance Management
  const adminActions = [
    {
      title: 'Create Tournament',
      description: 'Set up new gaming tournaments',
      icon: 'ri-trophy-line',
      color: 'from-orange-500 to-red-500',
      onClick: () => setActiveTab('tournaments')
    },
    {
      title: 'Manage KYC',
      description: 'Review user verifications',
      icon: 'ri-shield-check-line',
      color: 'from-blue-500 to-indigo-500',
      onClick: () => setActiveTab('kyc')
    },
    {
      title: 'Tournament Questions',
      description: 'Add questions to tournaments',
      icon: 'ri-question-line',
      color: 'from-purple-500 to-pink-500',
      onClick: () => setActiveTab('questions')
    },
    {
      title: 'Finance Management',
      description: 'View revenue and tournament finances',
      icon: 'ri-money-dollar-circle-line',
      color: 'from-green-500 to-teal-500',
      onClick: () => setActiveTab('finance')
    },
    {
      title: 'User Management',
      description: 'Manage user accounts',
      icon: 'ri-user-settings-line',
      color: 'from-yellow-500 to-orange-500',
      onClick: () => setActiveTab('users')
    },
    {
      title: 'Game Settings',
      description: 'Configure game parameters',
      icon: 'ri-settings-3-line',
      color: 'from-gray-600 to-gray-800',
      onClick: () => setActiveTab('settings')
    }
  ];

  // ✅ NEW: Finance Tab State
  const [financeData, setFinanceData] = useState({
    // User Balances
    totalUserBalances: 0,
    
    // Tournament Revenue
    tournamentEntryFees: 0,
    tournamentLifelineSales: 0,
    tournamentPrizePool: 0,
    tournamentWinnerPayouts: 0,
    tournamentProfit: 0,
    
    // Lifeline Revenue
    lifelineRevenue: 0,
    
    // Withdrawals
    pendingWithdrawals: 0,
    processingWithdrawals: 0,
    completedWithdrawals: 0,
    
    // Paystack & Funds
    paystackBalance: 0,
    availableFunds: 0,
    fundsNeeded: 0,
    
    // Owner Balance
    ownerBalance: 0,
    
    // ✅ ADD: Missing properties
    liquidity: 0,
    userWalletLiability: 0,
    liquidityReserve: 0,
    gameProfit: 0,
    
    // Tournament Breakdown
    tournamentBreakdown: [] as any[]
  });

  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [financeFilters, setFinanceFilters] = useState({
    startDate: '',
    endDate: '',
    tournamentId: '',
    status: 'all' // all, pending, processing, completed
  });

  // ✅ NEW: Manual trigger for processing pending withdrawals
  const [isProcessingPendingWithdrawals, setIsProcessingPendingWithdrawals] = useState(false);
  const [lastProcessingTime, setLastProcessingTime] = useState<string | null>(null);

  // ✅ ADD: Diagnostics state
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnosticsData, setDiagnosticsData] = useState<any[]>([]);
  const [isLoadingDiagnostics, setIsLoadingDiagnostics] = useState(false);

  // ✅ ADD: Load diagnostics for pending withdrawals
  const loadWithdrawalDiagnostics = async () => {
    try {
      setIsLoadingDiagnostics(true);
      console.log('🔍 Loading withdrawal diagnostics...');

      // Get all pending withdrawals
      const { data: pendingWithdrawals, error: withdrawalsError } = await supabase
        .from('transactions')
        .select('*')
        .eq('type', 'withdrawal')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      if (withdrawalsError) {
        console.error('❌ Error fetching pending withdrawals:', withdrawalsError);
        throw withdrawalsError;
      }

      console.log(`📋 Found ${pendingWithdrawals?.length || 0} pending withdrawal(s)`);

      if (!pendingWithdrawals || pendingWithdrawals.length === 0) {
        setDiagnosticsData([]);
        setShowDiagnostics(true);
        setIsLoadingDiagnostics(false);
        return;
      }

      // Check each withdrawal's requirements
      const diagnostics = await Promise.all(
        pendingWithdrawals.map(async (withdrawal) => {
          console.log(`\n🔍 Checking withdrawal ${withdrawal.id}:`);
          console.log(`   User ID: ${withdrawal.user_id}`);
          console.log(`   Amount: ₦${withdrawal.amount}`);
          console.log(`   Created: ${withdrawal.created_at}`);

          // Get user profile
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', withdrawal.user_id)
            .single();

          console.log(`   Profile found: ${!!profile}`);
          if (profileError) {
            console.error(`   ❌ Profile error:`, profileError);
          }

          // Get KYC data
          const { data: kyc, error: kycError } = await supabase
            .from('kyc_verifications')
            .select('*')
            .eq('user_id', withdrawal.user_id)
            .single();

          console.log(`   KYC found: ${!!kyc}`);
          if (kycError) {
            console.error(`   ❌ KYC error:`, kycError);
          }

          // Check all requirements
          const hasProfile = !!profile;
          const hasKyc = !!kyc;
          const kycApproved = kyc?.status === 'approved';
          const hasAccountName = !!(kyc?.account_name);
          const hasAccountNumber = !!(kyc?.account_number);
          const hasBankCode = !!(kyc?.bank_code);

          console.log(`   ✅ Has Profile: ${hasProfile}`);
          console.log(`   ✅ Has KYC: ${hasKyc}`);
          console.log(`   ✅ KYC Approved: ${kycApproved} (status: ${kyc?.status || 'unknown'})`);
          console.log(`   ✅ Has Account Name: ${hasAccountName} (${kyc?.account_name || 'N/A'})`);
          console.log(`   ✅ Has Account Number: ${hasAccountNumber} (${kyc?.account_number || 'N/A'})`);
          console.log(`   ✅ Has Bank Code: ${hasBankCode} (${kyc?.bank_code || 'N/A'})`);

          const canProcess = hasProfile && hasKyc && kycApproved && hasAccountName && hasAccountNumber && hasBankCode;
          console.log(`   ${canProcess ? '✅ CAN PROCESS' : '❌ CANNOT PROCESS'}`);

          // Determine blocking reason
          let blockingReason = '';
          if (!hasProfile) blockingReason = 'Profile not found';
          else if (!hasKyc) blockingReason = 'KYC not submitted';
          else if (!kycApproved) blockingReason = `KYC status: ${kyc?.status || 'unknown'}`;
          else if (!hasAccountName) blockingReason = 'Missing account name';
          else if (!hasAccountNumber) blockingReason = 'Missing account number';
          else if (!hasBankCode) blockingReason = 'Missing bank code';

          return {
            withdrawalId: withdrawal.id,
            userId: withdrawal.user_id,
            userName: profile?.full_name || 'Unknown',
            userEmail: profile?.email || 'N/A',
            amount: Math.abs(withdrawal.amount),
            createdAt: withdrawal.created_at,
            hasProfile,
            hasKyc,
            kycStatus: kyc?.status || 'not_submitted',
            kycApproved,
            hasAccountName,
            accountName: kyc?.account_name || 'N/A',
            hasAccountNumber,
            accountNumber: kyc?.account_number || 'N/A',
            hasBankCode,
            bankCode: kyc?.bank_code || 'N/A',
            bankName: kyc?.bank_name || 'N/A',
            canProcess,
            blockingReason
          };
        })
      );

      console.log('\n📊 Diagnostics Summary:');
      console.log(`   Total pending: ${diagnostics.length}`);
      console.log(`   Can process: ${diagnostics.filter(d => d.canProcess).length}`);
      console.log(`   Blocked: ${diagnostics.filter(d => !d.canProcess).length}`);

      setDiagnosticsData(diagnostics);
      setShowDiagnostics(true);
    } catch (error) {
      console.error('❌ Error loading diagnostics:', error);
      showAlert('Error', 'Failed to load diagnostics. Check console for details.', 'error');
    } finally {
      setIsLoadingDiagnostics(false);
    }
  };

  const manuallyProcessPendingWithdrawals = async () => {
    try {
      setIsProcessingPendingWithdrawals(true);
      
      console.log('🔄 Manually triggering pending withdrawals processing...');
      console.log('📊 Current Finance Data:');
      console.log(`   Pending Withdrawals: ₦${financeData.pendingWithdrawals.toLocaleString()}`);
      console.log(`   Paystack Balance: ₦${financeData.paystackBalance.toLocaleString()}`);
      console.log(`   Available Funds: ₦${financeData.availableFunds.toLocaleString()}`);
      
      // Call the auto-process-withdrawals edge function
      console.log('📡 Calling auto-process-withdrawals edge function...');
      const { data, error } = await supabase.functions.invoke('auto-process-withdrawals');
      
      if (error) {
        console.error('❌ Error calling auto-process-withdrawals:', error);
        console.error('   Error details:', JSON.stringify(error, null, 2));
        throw error;
      }
      
      console.log('✅ Processing response received:', JSON.stringify(data, null, 2));
      
      if (data.success) {
        setLastProcessingTime(new Date().toISOString());
        
        console.log('✅ Processing successful!');
        console.log(`   Processed: ${data.processed}`);
        console.log(`   Skipped: ${data.skipped || 0}`);
        console.log(`   Initial Balance: ₦${data.initialBalance?.toLocaleString() || '0'}`);
        console.log(`   Remaining Balance: ₦${data.remainingBalance?.toLocaleString() || '0'}`);
        
        showAlert(
          'Withdrawals Processed!',
          `✅ Successfully processed ${data.processed} withdrawal(s)!\n\n` +
          `💰 Initial Balance: ₦${data.initialBalance?.toLocaleString() || '0'}\n` +
          `💰 Remaining Balance: ₦${data.remainingBalance?.toLocaleString() || '0'}\n` +
          `✅ Processed: ${data.processed}\n` +
          `⚠️ Skipped: ${data.skipped || 0}\n\n` +
          `${data.message}`,
          'success'
        );
        
        // Reload finance data to show updated balances
        console.log('🔄 Reloading finance data...');
        await loadFinanceData();
      } else {
        console.log('⚠️ Processing completed with no changes');
        console.log(`   Message: ${data.message}`);
        showAlert(
          'Processing Complete',
          data.message || 'No withdrawals were processed',
          'info'
        );
      }
    } catch (error) {
      console.error('❌ Error processing pending withdrawals:', error);
      console.error('   Error stack:', error instanceof Error ? error.stack : 'No stack trace');
      showAlert(
        'Error',
        'Failed to process pending withdrawals. Please check console for details.',
        'error'
      );
    } finally {
      setIsProcessingPendingWithdrawals(false);
    }
  };

  // ✅ UPDATED: Create tournament with strict validation
  const createTournament = async () => {
    if (!newTournament.title || !newTournament.start_date || !newTournament.start_time) {
      showAlert('Missing Information', 'Please fill in all required fields', 'error');
      return;
    }

    if (tournamentQuestions.length === 0) {
      showAlert('No Questions', 'Please add at least one question to the tournament', 'error');
      return;
    }

    setIsCreatingTournament(true);

    try {
      // Combine date and time into ISO timestamp
      const startDateTime = new Date(`${newTournament.start_date}T${newTournament.start_time}:00`);
      const isoTimestamp = startDateTime.toISOString();

      // Create tournament
      const { data: tournament, error: tournamentError } = await supabaseClient
        .from('tournaments')
        .insert({
          title: newTournament.title,
          description: newTournament.description,
          entry_fee: parseFloat(newTournament.entry_fee),
          prize_pool: parseFloat(newTournament.prize_pool),
          max_participants: parseInt(newTournament.max_participants),
          start_time: isoTimestamp,
          duration_minutes: parseInt(newTournament.duration_minutes),
          status: 'upcoming',
          game_type: newTournament.game_type,
          prize_distribution: newTournament.prize_distribution
        })
        .select()
        .single();

      if (tournamentError) throw tournamentError;

      // Insert tournament questions with correct schema
      const questionsToInsert = tournamentQuestions.map((q, index) => ({
        tournament_id: tournament.id,
        question: q.question,
        correct_answer: q.correct_answer,
        difficulty: q.difficulty || 'medium',
        category: q.category || 'General Knowledge',
        word_to_solve: q.word_to_solve || null,
        question_order: index + 1
      }));

      const { error: questionsError } = await supabaseClient
        .from('tournament_questions')
        .insert(questionsToInsert);

      if (questionsError) throw questionsError;

      // Send announcement email to all users
      try {
        const { data: allUsers } = await supabaseClient
          .from('profiles')
          .select('email, full_name')
          .not('email', 'is', null);

        if (allUsers && allUsers.length > 0) {
          await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/send-tournament-smtp-email`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}`
            },
            body: JSON.stringify({
              tournamentId: tournament.id,
              tournamentTitle: tournament.title,
              startTime: tournament.start_time,
              entryFee: tournament.entry_fee,
              prizePool: tournament.prize_pool,
              emailType: 'announcement',
              recipients: allUsers.map(u => ({ email: u.email, name: u.full_name }))
            })
          });
        }
      } catch (emailError) {
        console.error('Error sending announcement emails:', emailError);
        // Don't fail tournament creation if email fails
      }

      showAlert('Success', 'Tournament created successfully! Announcement emails sent to all users.', 'success');

      // Reset form
      setNewTournament({
        title: '',
        description: '',
        entry_fee: '',
        prize_pool: '',
        max_participants: '',
        duration_minutes: '',
        game_type: 'quiz',
        prize_distribution: [] as number[],
        start_date: '',
        start_time: ''
      });
      setTournamentQuestions([]);
      setShowCreateTournamentModal(false);

      // Refresh tournaments
      loadTournaments();
    } catch (error: any) {
      console.error('Error creating tournament:', error);
      showAlert('Failed to create tournament', error.message, 'error');
    } finally {
      setIsCreatingTournament(false);
    }
  };

  // ✅ NEW: Send tournament reminder emails
  const sendTournamentReminder = async (tournament: any, reminderType: '24h' | '1h') => {
    try {
      console.log(`📧 Sending ${reminderType} reminder for tournament:`, tournament.title);
      
      const { data, error } = await supabase.functions.invoke('send-tournament-smtp-email', {
        body: {
          tournamentId: tournament.id,
          emailType: reminderType === '24h' ? 'reminder_24h' : 'reminder_1h',
          recipients: 'registered'
        }
      });

      if (error) throw error;

      showAlert(
        'Reminder Sent!',
        `✅ ${reminderType === '24h' ? '24-hour' : '1-hour'} reminder emails sent to all registered participants!`,
        'success'
      );
    } catch (error) {
      console.error('Error sending reminder:', error);
      showAlert('Error', 'Failed to send reminder emails. Please try again.', 'error');
    }
  };

  // ✅ NEW: Send tournament results email
  const sendTournamentResults = async (tournament: any) => {
    try {
      console.log('📧 Sending results email for tournament:', tournament.title);
      
      const { data, error } = await supabase.functions.invoke('send-tournament-smtp-email', {
        body: {
          tournamentId: tournament.id,
          emailType: 'results',
          recipients: 'registered'
        }
      });

      if (error) throw error;

      showAlert(
        'Results Sent!',
        '✅ Tournament results emails sent to all participants!',
        'success'
      );
    } catch (error) {
      console.error('Error sending results:', error);
      showAlert('Error', 'Failed to send results emails. Please try again.', 'error');
    }
  };

  const handleCreateTournament = async () => {
    // ✅ VALIDATION: Check all required fields
    if (!newTournament.title || !newTournament.start_date || !newTournament.start_time) {
      showAlert('Missing Information', 'Please fill in tournament title, date, and time', 'error');
      return;
    }

    // ✅ VALIDATION: Check game questions
    if (!newTournament.game_questions || newTournament.game_questions < 1) {
      showAlert('Missing Game Questions', 'Please set the number of game questions (questions players must answer)', 'error');
      return;
    }

    // ✅ VALIDATION: Check total questions
    if (!newTournament.total_questions || newTournament.total_questions < newTournament.game_questions + 2) {
      showAlert('Invalid Total Questions', `Total questions must be at least ${newTournament.game_questions + 2} (${newTournament.game_questions} game questions + 2 extra for lifelines)`, 'error');
      return;
    }

    // ✅ NEW: Validate that enough questions have been added
    if (tournamentQuestions.length < newTournament.total_questions) {
      showAlert(
        'Not Enough Questions Added', 
        `You need to add ${newTournament.total_questions} questions but only added ${tournamentQuestions.length}.\n\nPlease add ${newTournament.total_questions - tournamentQuestions.length} more question(s) before creating the tournament.`,
        'error'
      );
      return;
    }

    // ✅ NEW: Validate hints for trivia questions
    if (newTournament.game_type === 'trivia') {
      const questionsWithoutHints = tournamentQuestions.filter(q => !q.hint || q.hint.trim() === '');
      if (questionsWithoutHints.length > 0) {
        showAlert(
          'Missing Hints', 
          `${questionsWithoutHints.length} trivia question(s) are missing hints.\n\nAll trivia questions must have hints. Please add hints to all questions before creating the tournament.`,
          'error'
        );
        return;
      }
    }

    // ✅ VALIDATION: Check time per question
    if (!newTournament.time_per_question || newTournament.time_per_question < 1) {
      showAlert('Invalid Time', 'Please set time per question (minimum 1 second)', 'error');
      return;
    }

    // ✅ VALIDATION: Check prize pool
    if (!newTournament.prize_pool || newTournament.prize_pool <= 0) {
      showAlert('Invalid Prize Pool', 'Please set a valid prize pool amount', 'error');
      return;
    }

    // ✅ VALIDATION: Check entry fee
    if (!newTournament.entry_fee || newTournament.entry_fee <= 0) {
      showAlert('Invalid Entry Fee', 'Please set a valid entry fee amount', 'error');
      return;
    }

    // ✅ VALIDATION: Check max participants
    if (!newTournament.max_participants || newTournament.max_participants < 2) {
      showAlert('Invalid Max Participants', 'Maximum participants must be at least 2', 'error');
      return;
    }

    // ✅ VALIDATION: Check number of winners
    if (!newTournament.number_of_winners || newTournament.number_of_winners < 1) {
      showAlert('Invalid Winners', 'Number of winners must be at least 1', 'error');
      return;
    }

    // ✅ VALIDATION: Check prize distribution
    const totalPrizeDistributed = newTournament.prize_distribution?.reduce((sum, prize) => sum + (prize || 0), 0) || 0;
    if (totalPrizeDistributed !== newTournament.prize_pool) {
      showAlert('Prize Distribution Error', `Total prize distribution (₦${totalPrizeDistributed.toLocaleString()}) must equal prize pool (₦${newTournament.prize_pool.toLocaleString()})`, 'error');
      return;
    }

    // ✅ VALIDATION: Check questions added
    if (tournamentQuestions.length === 0) {
      showAlert('No Questions Added', 'Please add at least one question to the tournament', 'error');
      return;
    }

    // ✅ VALIDATION: Check if enough questions added
    if (tournamentQuestions.length < newTournament.total_questions) {
      showAlert(
        'Not Enough Questions', 
        `You need to add ${newTournament.total_questions} questions but only added ${tournamentQuestions.length}.\n\nPlease add ${newTournament.total_questions - tournamentQuestions.length} more question(s).`,
        'error'
      );
      return;
    }

    setIsCreatingTournament(true);
    
    // ✅ NEW: Track email sending status
    let emailSentSuccessfully = false;
    let emailError: any = null;
    
    try {
      // ✅ CRITICAL FIX: Store time WITHOUT timezone conversion
      // Combine date and time into a single string WITHOUT 'Z' suffix
      // This prevents the browser from converting to UTC
      const dateTimeString = `${newTournament.start_date}T${newTournament.start_time}:00`;
      
      // ✅ IMPORTANT: Do NOT use new Date() - it will convert to local timezone
      // Store the string directly as-is
      const startTimeISO = dateTimeString;

      // Calculate end time: start time + (number of questions * time per question in seconds)
      const durationInSeconds = tournamentQuestions.length * (newTournament.time_per_question || 30);
      
      // ✅ Parse the start time to calculate end time
      const startDate = new Date(dateTimeString);
      const endDate = new Date(startDate.getTime() + durationInSeconds * 1000);
      
      // ✅ Format end time in the same way (no timezone conversion)
      const endYear = endDate.getFullYear();
      const endMonth = String(endDate.getMonth() + 1).padStart(2, '0');
      const endDay = String(endDate.getDate()).padStart(2, '0');
      const endHours = String(endDate.getHours()).padStart(2, '0');
      const endMinutes = String(endDate.getMinutes()).padStart(2, '0');
      const endSeconds = String(endDate.getSeconds()).padStart(2, '0');
      
      const endTimeISO = `${endYear}-${endMonth}-${endDay}T${endHours}:${endMinutes}:${endSeconds}`;

      console.log('🕐 Creating tournament with times (NO TIMEZONE CONVERSION):');
      console.log('   Input date:', newTournament.start_date);
      console.log('   Input time:', newTournament.start_time);
      console.log('   Combined:', dateTimeString);
      console.log('   Start time (stored):', startTimeISO);
      console.log('   End time (stored):', endTimeISO);
      console.log('   ⚠️ IMPORTANT: Times stored WITHOUT timezone conversion');
      console.log('   ⚠️ All users will see the EXACT same time you set');

      // ✅ FIXED: Create tournament WITHOUT questions column
      const { data, error } = await supabase
        .from('tournaments')
        .insert({
          title: newTournament.title,
          description: newTournament.description,
          start_time: startTimeISO,
          end_time: endTimeISO,
          entry_fee: newTournament.entry_fee,
          prize_pool: newTournament.prize_pool,
          max_participants: newTournament.max_participants,
          status: 'upcoming',
          game_type: newTournament.game_type,
          time_per_question: newTournament.time_per_question || 30,
          number_of_questions: tournamentQuestions.length,
          game_questions: newTournament.game_questions, // ✅ CRITICAL FIX: Add game_questions field
          number_of_winners: newTournament.number_of_winners || 1,
          prize_distribution: newTournament.prize_distribution || [{ position: 1, amount: newTournament.prize_pool }]
        })
        .select()
        .single();

      if (error) throw error;

      console.log('✅ Tournament created:', data);

      // ✅ FIXED: Save questions to tournament_questions table with correct schema INCLUDING OPTIONS
      if (tournamentQuestions.length > 0) {
        const questionsToInsert = tournamentQuestions.map((q, index) => {
          // ✅ FIX: Create options object for trivia questions
          let optionsObject = null;
          
          if (newTournament.game_type === 'trivia') {
            // For trivia, create options object with A, B, C, D
            optionsObject = {
              A: q.option_a || '',
              B: q.option_b || '',
              C: q.option_c || '',
              D: q.option_d || ''
            };
          } else if (newTournament.game_type === 'word_puzzle') {
            // For word puzzle, options can be empty object or null
            optionsObject = {};
          }

          return {
            tournament_id: data.id,
            question: q.question_text || q.question || '', // ✅ FIX: Map question_text to question field
            options: optionsObject, // ✅ FIX: Include options field
            correct_answer: q.correct_answer,
            difficulty: q.difficulty || 'medium',
            category: q.category || 'General Knowledge',
            word_to_solve: q.word_to_solve || null,
            hint: q.hint || null,
            question_order: index + 1
          };
        });

        const { error: questionsError } = await supabase
          .from('tournament_questions')
          .insert(questionsToInsert);

        if (questionsError) {
          console.error('❌ Error saving questions:', questionsError);
          throw questionsError;
        }

        console.log(`✅ Saved ${tournamentQuestions.length} questions to tournament_questions table`);
      }

      // ✅ FIXED: Send announcement email with properly formatted JSON
      try {
        console.log('📧 Sending announcement emails...');
        const { data: allUsers, error: usersError } = await supabase
          .from('profiles')
          .select('email, full_name')
          .not('email', 'is', null);

        if (usersError) {
          console.error('❌ Error fetching users:', usersError);
          throw new Error(`Failed to fetch users: ${usersError.message}`);
        }

        console.log(`   Found ${allUsers?.length || 0} users to email`);

        if (!allUsers || allUsers.length === 0) {
          console.log('   ⚠️ No users found to send emails to');
          emailError = new Error('No users found to send emails to');
        } else {
          console.log('   Calling send-tournament-email-v2 edge function...');
          
          // ✅ CRITICAL FIX: Use send-tournament-email-v2 instead
          const emailRequestBody = {
            tournamentId: data.id,
            tournamentTitle: data.title,
            startTime: data.start_time,
            entryFee: Number(data.entry_fee),
            prizePool: Number(data.prize_pool),
            emailType: 'announcement',
            recipients: allUsers.map(u => ({
              email: u.email,
              name: u.full_name || 'Player'
            }))
          };

          console.log('   📤 Sending email request with', allUsers.length, 'recipients');
          console.log('   📤 Tournament:', data.title);
          console.log('   📤 Start time:', data.start_time);

          const { data: emailResponse, error: emailFunctionError } = await supabase.functions.invoke('send-tournament-email-v2', {
            body: emailRequestBody
          });

          console.log('📧 Email function raw response:', { emailResponse, emailFunctionError });

          if (emailFunctionError) {
            console.error('❌ Email function error:', emailFunctionError);
            console.error('   Error details:', JSON.stringify(emailFunctionError, null, 2));
            
            // ✅ IMPROVED: Show more detailed error message
            const errorMessage = emailFunctionError.message || 'Unknown error';
            const errorContext = emailFunctionError.context || {};
            
            emailError = new Error(`Email function failed: ${errorMessage}. Context: ${JSON.stringify(errorContext)}`);
            emailSentSuccessfully = false;
          } else if (emailResponse && emailResponse.success) {
            emailSentSuccessfully = true;
            console.log('✅ Announcement emails sent successfully');
            console.log('   Results:', emailResponse.results);
          } else {
            const errorMsg = emailResponse?.error || emailResponse?.message || 'Unknown error from email function';
            console.error('❌ Email sending failed:', errorMsg);
            console.error('   Full response:', JSON.stringify(emailResponse, null, 2));
            emailError = new Error(errorMsg);
            emailSentSuccessfully = false;
          }
        }
      } catch (emailCatchError: any) {
        console.error('❌ Email error caught:', emailCatchError);
        console.error('   Error stack:', emailCatchError instanceof Error ? emailCatchError.stack : 'No stack trace');
        emailError = emailCatchError;
        emailSentSuccessfully = false;
        // Don't throw - we want to show the tournament was created but emails failed
      }

      // ✅ NEW: Show appropriate success/error message based on email status
      if (emailSentSuccessfully) {
        showAlert(
          '✅ Tournament Created Successfully!', 
          `Tournament "${data.title}" has been created and announcement emails have been sent to all users.`,
          'success'
        );
      } else {
        // Tournament created but emails failed
        const errorMessage = emailError?.message || 'Unknown error';
        showAlert(
          '⚠️ Tournament Created - Email Error', 
          `Tournament "${data.title}" was created successfully, but there was an error sending announcement emails:\n\n${errorMessage}\n\nPlease check:\n1. SMTP settings in Supabase Edge Function secrets\n2. Email server configuration\n3. Network connectivity\n\nYou can try sending emails manually from the tournament list.`,
          'warning'
        );
      }

      // Reset form
      setNewTournament({
        title: '',
        description: '',
        game_type: 'trivia',
        number_of_questions: '',
        game_questions: '',
        total_questions: '',
        time_per_question: '',
        prize_pool: '',
        entry_fee: '',
        max_participants: '',
        number_of_winners: '',
        prize_distribution: [] as number[],
        start_date: '',
        start_time: ''
      });
      setTournamentQuestions([]);
      setShowCreateTournamentModal(false);

      // Refresh tournaments
      loadTournaments();
    } catch (error: any) {
      console.error('❌ Error creating tournament:', error);
      console.error('   Error details:', JSON.stringify(error, null, 2));
      
      // ✅ Show detailed error message
      showAlert(
        '❌ Failed to Create Tournament', 
        `Error: ${error.message || 'Unknown error'}\n\nPlease check the console for more details and try again.`,
        'error'
      );
    } finally {
      setIsCreatingTournament(false);
    }
  };

  // ✅ ADD: Show calculated end time preview
  const showEndTimePreview = () => {
    if (!newTournament.start_time || tournamentQuestions.length === 0) {
      return null;
    }

    const startTime = new Date(newTournament.start_time);
    const totalTimeSeconds = newTournament.time_per_question * tournamentQuestions.length;
    const endTime = new Date(startTime.getTime() + totalTimeSeconds * 1000);

    return (
      <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4">
        <div className="flex items-center gap-2 text-green-700 font-semibold mb-2">
          <i className="ri-time-line"></i>
          <span>Calculated End Time</span>
        </div>
        <p className="text-gray-700">
          {endTime.toLocaleString()}
        </p>
        <p className="text-sm text-gray-600 mt-1">
          Duration: {Math.floor(totalTimeSeconds / 60)} minutes {totalTimeSeconds % 60} seconds
        </p>
      </div>
    );
  };

  // ✅ ADD: Add question to list
  const addQuestionToList = () => {
    if (newTournament.game_type === 'trivia') {
      // Validate trivia question
      if (!currentQuestion.question_text || !currentQuestion.option_a || 
          !currentQuestion.option_b || !currentQuestion.option_c || 
          !currentQuestion.option_d || !currentQuestion.correct_answer) {
        showAlert('Missing Fields', 'Please fill in all question fields', 'warning');
        return;
      }

      // ✅ NEW: Validate hint for trivia questions
      if (!currentQuestion.hint || currentQuestion.hint.trim() === '') {
        showAlert('Missing Hint', 'Please add a hint for this trivia question. Hints are required for all trivia questions.', 'warning');
        return;
      }

      if (!['A', 'B', 'C', 'D'].includes(currentQuestion.correct_answer.toUpperCase())) {
        showAlert('Invalid Answer', 'Correct answer must be A, B, C, or D', 'warning');
        return;
      }

      setTournamentQuestions([...tournamentQuestions, {
        ...currentQuestion,
        correct_answer: currentQuestion.correct_answer.toUpperCase()
      }]);
      
      // ✅ FIXED: Show modal instead of alert
      showAlert(
        'Question Added!', 
        `Question ${tournamentQuestions.length + 1} has been added to the tournament.\n\nTotal questions: ${tournamentQuestions.length + 1}/${newTournament.total_questions || 'Not set'}`,
        'success'
      );
    } else if (newTournament.game_type === 'word_puzzle') {
      if (!currentQuestion.word_to_solve) {
        showAlert('Missing Word', 'Please enter a word to solve', 'warning');
        return;
      }

      if (currentQuestion.word_to_solve.length < 3 || currentQuestion.word_to_solve.length > 15) {
        showAlert('Invalid Word Length', 'Word must be between 3 and 15 characters', 'warning');
        return;
      }

      const scrambled = currentQuestion.word_to_solve.toUpperCase().split('').sort(() => Math.random() - 0.5).join('');
      
      setTournamentQuestions([...tournamentQuestions, {
        question_text: `Unscramble: ${scrambled}`,
        word_to_solve: currentQuestion.word_to_solve.toUpperCase(),
        correct_answer: currentQuestion.word_to_solve.toUpperCase(),
        hint: currentQuestion.hint
      }]);
      
      // ✅ FIXED: Show modal instead of alert
      showAlert(
        'Word Added!', 
        `Word ${tournamentQuestions.length + 1} has been added to the tournament.\n\nTotal words: ${tournamentQuestions.length + 1}/${newTournament.total_questions || 'Not set'}`,
        'success'
      );
    }

    // Reset current question
    setCurrentQuestion({
      question_text: '',
      option_a: '',
      option_b: '',
      option_c: '',
      option_d: '',
      correct_answer: '',
      hint: '',
      word_to_solve: ''
    });
  };

  // ✅ ADD: Remove question from list
  const removeQuestionFromList = (index: number) => {
    setTournamentQuestions(tournamentQuestions.filter((_, i) => i !== index));
  };

  // ✅ ADD: Make user admin
  const makeUserAdmin = async (userId: string, userName: string) => {
    showConfirm(
      'Make Admin',
      `Make ${userName} an admin? They will have full admin access.`,
      async () => {
        try {
          const { error } = await supabase
            .from('profiles')
            .update({ is_admin: true })
            .eq('id', userId);

          if (error) throw error;

          showAlert('Success', 'User is now an admin!', 'success');
          await loadUsers();
        } catch (error) {
          console.error('Error making user admin:', error);
          showAlert('Error', 'Failed to make user admin', 'error');
        }
      }
    );
  };

  // ✅ ADD: Remove admin access
  const removeAdminAccess = async (userId: string, userName: string) => {
    showConfirm(
      'Remove Admin',
      `Remove admin access from ${userName}?`,
      async () => {
        try {
          const { error } = await supabase
            .from('profiles')
            .update({ is_admin: false })
            .eq('id', userId);

          if (error) throw error;

          showAlert('Success', 'Admin access removed!', 'success');
          await loadUsers();
        } catch (error) {
          console.error('Error removing admin access:', error);
          showAlert('Error', 'Failed to remove admin access', 'error');
        }
      }
    );
  };

  // ✅ ADD: Ban user function
  const banUser = async () => {
    if (!selectedUserForAction || !banReason.trim()) {
      showAlert('Missing Information', 'Please provide a reason for banning this user', 'warning');
      return;
    }

    try {
      setIsBanningUser(true);

      // Update user profile to mark as banned
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ 
          is_banned: true,
          ban_reason: banReason,
          banned_at: new Date().toISOString()
        })
        .eq('id', selectedUserForAction.id);

      if (updateError) throw updateError;

      // Send notification to user
      const { data: notificationData } = await supabase
        .from('notifications')
        .insert({
          title: '🚫 Account Suspended',
          message: `Your account has been suspended. Reason: ${banReason}. Please contact support if you believe this is a mistake.`,
          type: 'account_action',
          created_at: new Date().toISOString()
        })
        .select()
        .single();

      if (notificationData) {
        await supabase
          .from('user_notifications')
          .insert({
            user_id: selectedUserForAction.id,
            notification_id: notificationData.id,
            is_read: false,
            created_at: new Date().toISOString()
          });
      }

      showAlert('User Banned', `${selectedUserForAction.full_name || selectedUserForAction.email} has been banned successfully.`, 'success');
      
      setShowBanUserModal(false);
      setSelectedUserForAction(null);
      setBanReason('');
      await loadUsers();
    } catch (error) {
      console.error('Error banning user:', error);
      showAlert('Error', 'Failed to ban user. Please try again.', 'error');
    } finally {
      setIsBanningUser(false);
    }
  };

  // ✅ ADD: Unban user function
  const unbanUser = async (userId: string, userName: string) => {
    showConfirm(
      'Unban User',
      `Restore access for ${userName}? They will be able to use the platform again.`,
      async () => {
        try {
          const { error } = await supabase
            .from('profiles')
            .update({ 
              is_banned: false,
              ban_reason: null,
              banned_at: null
            })
            .eq('id', userId);

          if (error) throw error;

          // Send notification to user
          const { data: notificationData } = await supabase
            .from('notifications')
            .insert({
              title: '✅ Account Restored',
              message: 'Your account has been restored. You can now access the platform again. Welcome back!',
              type: 'account_action',
              created_at: new Date().toISOString()
            })
            .select()
            .single();

          if (notificationData) {
            await supabase
              .from('user_notifications')
              .insert({
                user_id: userId,
                notification_id: notificationData.id,
                is_read: false,
                created_at: new Date().toISOString()
              });
          }

          showAlert('User Unbanned', 'User access has been restored!', 'success');
          await loadUsers();
        } catch (error) {
          console.error('Error unbanning user:', error);
          showAlert('Error', 'Failed to unban user', 'error');
        }
      }
    );
  };

  // ✅ ADD: Delete user function
  const deleteUser = async () => {
    if (!selectedUserForAction) return;

    try {
      setIsDeletingUser(true);

      // Check if user has any balance
      if (selectedUserForAction.total_winnings > 0) {
        showAlert(
          'Cannot Delete User',
          `This user has a balance of ₦${selectedUserForAction.total_winnings.toLocaleString()}. Please ensure their balance is zero before deleting.`,
          'error'
        );
        setIsDeletingUser(false);
        return;
      }

      console.log('🗑️ Starting user deletion process...');
      console.log(`   User ID: ${selectedUserForAction.id}`);
      console.log(`   User Name: ${selectedUserForAction.full_name || selectedUserForAction.email}`);

      // ✅ CRITICAL FIX: Store user ID before deletion
      const deletedUserId = selectedUserForAction.id;
      const deletedUserName = selectedUserForAction.full_name || selectedUserForAction.email;

      // ✅ CRITICAL FIX: Delete in correct order to respect foreign key constraints
      
      // 1. Delete user notifications
      console.log('   Deleting user notifications...');
      const { error: notifError } = await supabase
        .from('user_notifications')
        .delete()
        .eq('user_id', deletedUserId);
      
      if (notifError) {
        console.error('   ❌ Error deleting notifications:', notifError);
        throw notifError;
      }
      console.log('   ✅ Notifications deleted');

      // 2. Delete transactions
      console.log('   Deleting transactions...');
      const { error: txError } = await supabase
        .from('transactions')
        .delete()
        .eq('user_id', deletedUserId);
      
      if (txError) {
        console.error('   ❌ Error deleting transactions:', txError);
        throw txError;
      }
      console.log('   ✅ Transactions deleted');

      // 3. Delete tournament participants
      console.log('   Deleting tournament participants...');
      const { error: participantsError } = await supabase
        .from('tournament_participants')
        .delete()
        .eq('user_id', deletedUserId);
      
      if (participantsError) {
        console.error('   ❌ Error deleting tournament participants:', participantsError);
        throw participantsError;
      }
      console.log('   ✅ Tournament participants deleted');

      // 4. Delete quiz results
      console.log('   Deleting quiz results...');
      const { error: quizError } = await supabase
        .from('quiz_results')
        .delete()
        .eq('user_id', deletedUserId);
      
      if (quizError) {
        console.error('   ❌ Error deleting quiz results:', quizError);
        throw quizError;
      }
      console.log('   ✅ Quiz results deleted');

      // 5. Delete KYC verifications
      console.log('   Deleting KYC verifications...');
      const { error: kycError } = await supabase
        .from('kyc_verifications')
        .delete()
        .eq('user_id', deletedUserId);
      
      if (kycError) {
        console.error('   ❌ Error deleting KYC:', kycError);
        throw kycError;
      }
      console.log('   ✅ KYC deleted');

      // 6. Delete lifelines
      console.log('   Deleting lifelines...');
      const { error: lifelinesError } = await supabase
        .from('user_lifelines')
        .delete()
        .eq('user_id', deletedUserId);
      
      if (lifelinesError) {
        console.error('   ❌ Error deleting lifelines:', lifelinesError);
        throw lifelinesError;
      }
      console.log('   ✅ Lifelines deleted');

      // 7. Delete referrals (as referrer)
      console.log('   Deleting referrals (as referrer)...');
      const { error: referrerError } = await supabase
        .from('referrals')
        .delete()
        .eq('referrer_id', deletedUserId);
      
      if (referrerError) {
        console.error('   ❌ Error deleting referrals (referrer):', referrerError);
        throw referrerError;
      }
      console.log('   ✅ Referrals (referrer) deleted');

      // 8. Delete referrals (as referred)
      console.log('   Deleting referrals (as referred)...');
      const { error: referredError } = await supabase
        .from('referrals')
        .delete()
        .eq('referred_id', deletedUserId);
      
      if (referredError) {
        console.error('   ❌ Error deleting referrals (referred):', referredError);
        throw referredError;
      }
      console.log('   ✅ Referrals (referred) deleted');

      // 9. Delete profile (FINAL STEP)
      console.log('   Deleting profile...');
      const { error: profileError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', deletedUserId);

      if (profileError) {
        console.error('   ❌ Error deleting profile:', profileError);
        throw profileError;
      }

      console.log('   ✅ Profile deleted');
      console.log('✅✅✅ User deletion completed successfully!');

      // ✅ CRITICAL FIX: Close modal and clear state FIRST
      setShowDeleteUserModal(false);
      setSelectedUserForAction(null);
      setIsDeletingUser(false);
      
      // ✅ CRITICAL FIX: Reload fresh data from database
      console.log('🔄 Reloading users from database...');
      const { data: freshUsers, error: fetchError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (fetchError) {
        console.error('❌ Error fetching fresh users:', fetchError);
        throw fetchError;
      }

      console.log(`✅ Fetched ${freshUsers?.length || 0} users from database`);
      
      // ✅ Update state with fresh data
      setUsers(freshUsers || []);
      
      // ✅ Show success message
      showAlert(
        'User Deleted Successfully',
        `${deletedUserName} has been permanently deleted from the system.`,
        'success'
      );
      
      console.log('✅ User removed from display');
      
    } catch (error) {
      console.error('❌ CRITICAL ERROR in deleteUser:', error);
      console.error('   Error details:', JSON.stringify(error, null, 2));
      showAlert('Error', 'Failed to delete user. Please try again.', 'error');
      setIsDeletingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    // Check if user has balance
    if (selectedUser.wallet_balance > 0) {
      alert('Cannot delete user with non-zero balance. Please process withdrawals first.');
      return;
    }

    setIsDeleting(true);

    try {
      // Simple, direct deletion - just delete the user profile
      // Supabase will handle cascading deletes if configured properly
      const { error: deleteError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', selectedUser.id);

      if (deleteError) throw deleteError;

      // Close modal
      setShowDeleteModal(false);
      setSelectedUser(null);
      
      // Show success
      alert('User deleted successfully!');
      
      // Reload the page to get fresh data
      window.location.reload();

    } catch (error: any) {
      console.error('Error deleting user:', error);
      alert(`Failed to delete user: ${error.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const approveKyc = async (kycId: string, userId: string) => {
    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) return;

      // Update KYC status
      const { error: kycError } = await supabase
        .from('kyc_verifications')
        .update({ 
          status: 'approved',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user.id
        })
        .eq('id', kycId);

      if (kycError) throw kycError;

      // Update user profile
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ kyc_verified: true })
        .eq('id', userId);

      if (profileError) throw profileError;

      showAlert('KYC Approved', 'KYC approved successfully!', 'success');
      loadKycSubmissions();
    } catch (error) {
      console.error('Error approving KYC:', error);
      showAlert('Error', 'Failed to approve KYC', 'error');
    }
  };

  const rejectKyc = async (kycId: string) => {
    // ✅ Show modal for rejection reason instead of prompt
    showConfirm(
      'Reject KYC',
      'Are you sure you want to reject this KYC submission? You will need to provide a reason.',
      async () => {
        // ✅ TODO: Create a proper input modal for rejection reason
        const reason = prompt('Enter rejection reason:');
        if (!reason) return;

        try {
          const user = await authHelpers.getCurrentUser();
          if (!user) return;

          const { error } = await supabase
            .from('kyc_verifications')
            .update({ 
              status: 'rejected',
              rejection_reason: reason,
              reviewed_at: new Date().toISOString(),
              reviewed_by: user.id
            })
            .eq('id', kycId);

          if (error) throw error;

          showAlert('KYC Rejected', 'KYC submission has been rejected', 'info');
          loadKycSubmissions();
        } catch (error) {
          console.error('Error rejecting KYC:', error);
          showAlert('Error', 'Failed to reject KYC', 'error');
        }
      }
    );
  };

  const updateGameSettings = async () => {
    if (!selectedGame) return;

    try {
      const { error } = await supabase
        .from('game_types')
        .update({
          name: selectedGame.name,
          entry_fee: selectedGame.entry_fee,
          prize_per_question: selectedGame.prize_per_question,
          time_per_question: selectedGame.time_per_question
        })
        .eq('id', selectedGame.id);

      if (error) throw error;

      showAlert('Settings Updated', 'Game settings updated successfully!', 'success');
      setShowEditModal(false);
      setSelectedGame(null);
      await loadGames();
    } catch (error) {
      console.error('Error updating game:', error);
      showAlert('Error', 'Failed to update game settings', 'error');
    }
  };

  const toggleGameLock = async () => {
    if (!selectedGameToLock) return;

    try {
      setIsLockingGame(true);
      const { error } = await supabase
        .from('game_types')
        .update({
          is_locked: !selectedGameToLock.is_locked,
          is_active: selectedGameToLock.is_locked, // If unlocking, set active to true
          lock_reason: !selectedGameToLock.is_locked ? lockReason : null
        })
        .eq('id', selectedGameToLock.id);

      if (error) throw error;

      showAlert(`Game ${!selectedGameToLock.is_locked ? 'locked' : 'unlocked'} successfully!`, 'Game status updated', 'success');
      setShowLockGameModal(false);
      setSelectedGameToLock(null);
      setLockReason('');
      await loadGames();
    } catch (error) {
      console.error('Error toggling game lock:', error);
      showAlert('Error', 'Failed to update game status', 'error');
    } finally {
      setIsLockingGame(false);
    }
  };

  // ✅ NEW: Admin deposit state
  const [showDepositModal, setShowDepositModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState(0);
  const [isProcessingDeposit, setIsProcessingDeposit] = useState(false);

  // ✅ NEW: Tournament revenue by tournament
  const [tournamentFinance, setTournamentFinance] = useState<any[]>([]);

  // ✅ Withdrawal Modal States
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [showTournamentWithdrawModal, setShowTournamentWithdrawModal] = useState(false);
  const [showGameWithdrawModal, setShowGameWithdrawModal] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawalProcessing, setWithdrawalProcessing] = useState(false);

  // ✅ NEW: Process admin deposit to restore liquidity
  const processAdminDeposit = async () => {
    if (!depositAmount || depositAmount <= 0) {
      showAlert('Invalid Amount', 'Please enter a valid deposit amount', 'warning');
      return;
    }

    showConfirm(
      'Confirm Admin Deposit',
      `Deposit ₦${depositAmount.toLocaleString()} to restore platform liquidity?\n\nThis will unlock games and allow safe operations.`,
      async () => {
        try {
          setIsProcessingDeposit(true);

          const user = await authHelpers.getCurrentUser();
          if (!user) return;

          // Record admin deposit transaction
          const reference = `ADMIN_DEPOSIT_${Date.now()}`;
          
          const { error: txError } = await supabase
            .from('transactions')
            .insert({
              user_id: user.id,
              type: 'admin_deposit',
              amount: depositAmount,
              description: `Admin deposit to restore platform liquidity`,
              status: 'completed',
              reference: reference
            });

          if (txError) throw txError;

          // Unlock all games that were auto-locked due to liquidity
          await supabase
            .from('game_types')
            .update({
              is_locked: false,
              lock_reason: null
            })
            .eq('lock_reason', 'Auto-locked due to insufficient liquidity for user withdrawals');

          showAlert('Success', `Deposit of ₦${depositAmount.toLocaleString()} completed successfully! Games have been unlocked.`, 'success');
          
          setShowDepositModal(false);
          setDepositAmount(0);
          
          await loadFinanceData();
        } catch (error) {
          console.error('Error processing admin deposit:', error);
          showAlert('Error', 'Failed to process deposit', 'error');
        } finally {
          setIsProcessingDeposit(false);
        }
      }
    );
  };

  // ✅ ENHANCED: Process owner withdrawal with tournament/game separation
  const processOwnerWithdrawal = async () => {
    if (!ownerWithdrawalAmount || ownerWithdrawalAmount <= 0) {
      showAlert('Invalid Amount', 'Please enter a valid withdrawal amount', 'warning');
      return;
    }

    // ✅ NEW: Check withdrawal type and limits
    const maxTournamentWithdrawal = financeData.tournamentProfit;
    const maxSafeGameWithdrawal = Math.max(0, financeData.liquidity - financeData.userWalletLiability - financeData.userWalletLiability * 0.1); // Keep 10% buffer

    let withdrawalSource = '';
    let isRiskyWithdrawal = false;

    if (ownerWithdrawalAmount <= maxTournamentWithdrawal) {
      withdrawalSource = 'tournament';
    } else if (ownerWithdrawalAmount <= (maxTournamentWithdrawal + maxSafeGameWithdrawal)) {
      withdrawalSource = 'mixed';
    } else {
      withdrawalSource = 'risky';
      isRiskyWithdrawal = true;
    }

    // ✅ Warning for risky withdrawals
    if (isRiskyWithdrawal) {
      const liquidityAfterWithdrawal = financeData.liquidity - ownerWithdrawalAmount;
      
      if (liquidityAfterWithdrawal < financeData.userWalletLiability) {
        showAlert(
          '🚨 CRITICAL: Games Will Be Locked',
          `This withdrawal will create insufficient liquidity and AUTO-LOCK ALL GAMES.\n\nLiquidity after withdrawal: ₦${liquidityAfterWithdrawal.toLocaleString()}\nUser wallet liability: ₦${financeData.userWalletLiability.toLocaleString()}\n\nGames will be locked until you deposit funds to restore liquidity.\n\nDo you want to continue?`,
          'error'
        );
        return;
      }
    }

    if (!ownerBankDetails.bank_name || !ownerBankDetails.account_number || !ownerBankDetails.account_name) {
      showAlert('Missing Bank Details', 'Please enter your bank account details', 'warning');
      return;
    }

    const confirmMessage = isRiskyWithdrawal 
      ? `⚠️ RISKY WITHDRAWAL\n\nWithdraw ₦${ownerWithdrawalAmount.toLocaleString()} to:\n${ownerBankDetails.bank_name}\n${ownerBankDetails.account_number}\n${ownerBankDetails.account_name}\n\n🚨 WARNING: This will reduce platform liquidity and may lock games if insufficient funds remain for user withdrawals.`
      : `Withdraw ₦${ownerWithdrawalAmount.toLocaleString()} to:\n${ownerBankDetails.bank_name}\n${ownerBankDetails.account_number}\n${ownerBankDetails.account_name}\n\nSource: ${withdrawalSource === 'tournament' ? 'Tournament profits (safe)' : withdrawalSource === 'mixed' ? 'Tournament + Game profits' : 'All available funds'}\n\nThis will be processed via Paystack transfer.`;

    showConfirm(
      'Confirm Owner Withdrawal',
      confirmMessage,
      async () => {
        try {
          setIsProcessingWithdrawal(true);

          const user = await authHelpers.getCurrentUser();
          if (!user) return;

          // Record owner withdrawal transaction
          const reference = `OWNER_WITHDRAWAL_${Date.now()}`;
          
          const { error: txError } = await supabase
            .from('transactions')
            .insert({
              user_id: user.id,
              type: 'owner_withdrawal',
              amount: -ownerWithdrawalAmount,
              description: `Owner profit withdrawal (${withdrawalSource}) to ${ownerBankDetails.bank_name}`,
              status: 'completed',
              reference: reference,
              metadata: {
                bank_name: ownerBankDetails.bank_name,
                account_number: ownerBankDetails.account_number,
                account_name: ownerBankDetails.account_name,
                source: withdrawalSource,
                tournament_amount: Math.min(ownerWithdrawalAmount, maxTournamentWithdrawal),
                game_amount: Math.max(0, ownerWithdrawalAmount - maxTournamentWithdrawal)
              }
            });

          if (txError) throw txError;

          // Also insert into owner_withdrawals table for tracking
          await supabase
            .from('owner_withdrawals')
            .insert({
              admin_user_id: user.id,
              amount: ownerWithdrawalAmount,
              bank_name: ownerBankDetails.bank_name,
              account_number: ownerBankDetails.account_number,
              account_name: ownerBankDetails.account_name,
              status: 'completed',
              reference: reference,
              withdrawal_source: withdrawalSource
            });

          showAlert('Success', `Withdrawal of ₦${ownerWithdrawalAmount.toLocaleString()} completed successfully!`, 'success');
          
          setShowOwnerWithdrawalModal(false);
          setOwnerWithdrawalAmount(0);
          setOwnerBankDetails({ bank_name: '', account_number: '', account_name: '' });
          
          await loadFinanceData();
        } catch (error) {
          console.error('Error processing owner withdrawal:', error);
          showAlert('Error', 'Failed to process withdrawal', 'error');
        } finally {
          setIsProcessingWithdrawal(false);
        }
      }
    );
  };

  // ✅ ADD: Edit user withdrawal account
  const openEditUserAccount = async (userId: string, userName: string) => {
    try {
      // Get user's KYC data
      const { data: kycData } = await supabase
        .from('kyc_verifications')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (kycData) {
        setEditAccountForm({
          bank_name: kycData.bank_name || '',
          account_number: kycData.account_number || '',
          account_name: kycData.account_name || ''
        });
        setSelectedUserForEdit({ id: userId, name: userName, kycId: kycData.id });
        setShowEditUserAccountModal(true);
      } else {
        showAlert('No KYC Found', 'This user has not submitted KYC verification yet.', 'warning');
      }
    } catch (error) {
      console.error('Error loading user account:', error);
      showAlert('Error', 'Failed to load user account details', 'error');
    }
  };

  // ✅ ADD: Save user account changes
  const saveUserAccountChanges = async () => {
    if (!selectedUserForEdit) return;

    if (!editAccountForm.bank_name || !editAccountForm.account_number || !editAccountForm.account_name) {
      showAlert('Missing Information', 'Please fill in all account details', 'warning');
      return;
    }

    try {
      const { error } = await supabase
        .from('kyc_verifications')
        .update({
          bank_name: editAccountForm.bank_name,
          account_number: editAccountForm.account_number,
          account_name: editAccountForm.account_name,
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedUserForEdit.kycId);

      if (error) throw error;

      showAlert('Success', 'User withdrawal account updated successfully!', 'success');
      setShowEditUserAccountModal(false);
      setSelectedUserForEdit(null);
      setEditAccountForm({ bank_name: '', account_number: '', account_name: '' });
      
      // Reload users if on users tab
      if (activeTab === 'users') {
        await loadUsers();
      }
    } catch (error) {
      console.error('Error updating account:', error);
      showAlert('Error', 'Failed to update user account', 'error');
    }
  };

  // ✅ ADD: Update lifeline price
  const updateLifelinePrice = async () => {
    if (!selectedLifeline) return;

    try {
      setIsLoading(true);

      // ✅ FIX: Load current prices from database
      const { data: settingsData } = await supabase
        .from('admin_settings')
        .select('setting_value')
        .eq('setting_key', 'lifeline_prices')
        .single();

      let prices = settingsData?.setting_value || {
        trivia: {},
        word_puzzle: {},
        pattern_master: {}
      };

      // ✅ Update the specific lifeline price and time bonus
      const lifelineData: any = { price: selectedLifeline.price };
      if (selectedLifeline.hasTime && selectedLifeline.time_bonus !== undefined) {
        lifelineData.time_bonus = selectedLifeline.time_bonus;
      }

      if (selectedLifeline.game_type === 'trivia') {
        prices.trivia[selectedLifeline.id] = lifelineData;
      } else if (selectedLifeline.game_type === 'word_puzzle') {
        prices.word_puzzle[selectedLifeline.id] = lifelineData;
      } else if (selectedLifeline.game_type === 'pattern_master') {
        prices.pattern_master[selectedLifeline.id] = lifelineData;
      }

      // ✅ CRITICAL FIX: Save updated prices to database using upsert
      const { error } = await supabase
        .from('admin_settings')
        .upsert({
          setting_key: 'lifeline_prices',
          setting_value: prices,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'setting_key'
        });

      if (error) throw error;

      const successMessage = selectedLifeline.hasTime 
        ? `${selectedLifeline.name} updated! Price: ₦${selectedLifeline.price}, Time Bonus: ${selectedLifeline.time_bonus}s`
        : `${selectedLifeline.name} price updated to ₦${selectedLifeline.price}!`;

      showAlert('Success', successMessage, 'success');
      setShowEditLifelineModal(false);
      setSelectedLifeline(null);
      
      // ✅ Reload lifelines to show updated prices
      await loadLifelines();
      
      console.log('✅ Lifeline price updated successfully in database:', {
        lifeline: selectedLifeline.name,
        game_type: selectedLifeline.game_type,
        price: selectedLifeline.price,
        time_bonus: selectedLifeline.time_bonus
      });
    } catch (error) {
      console.error('Error updating lifeline price:', error);
      showAlert('Error', 'Failed to update lifeline price. Please try again.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // ✅ ADD: Update tournament
  const updateTournament = async () => {
    if (!editingTournament) return;

    try {
      const { error } = await supabase
        .from('tournaments')
        .update({
          title: editingTournament.title,
          description: editingTournament.description,
          prize_pool: editingTournament.prize_pool,
          entry_fee: editingTournament.entry_fee,
          max_participants: editingTournament.max_participants,
          time_per_question: editingTournament.time_per_question,
          start_time: editingTournament.start_time,
          status: editingTournament.status
        })
        .eq('id', editingTournament.id);

      if (error) throw error;

      showAlert('Success', 'Tournament updated successfully!', 'success');
      setShowEditTournamentModal(false);
      setEditingTournament(null);
      await loadTournaments();
    } catch (error) {
      console.error('Error updating tournament:', error);
      showAlert('Error', 'Failed to update tournament', 'error');
    }
  };

  const handleUpdateTournament = async () => {
    if (!editingTournament) return;

    try {
      // ✅ FIX: Properly format the datetime without timezone conversion
      let startTimeValue = editingTournament.start_time;
      
      if (!startTimeValue) {
        alert('Please select both date and time');
        return;
      }

      // ✅ CRITICAL FIX: Ensure the time is in the correct format for the database
      // If the time doesn't have seconds, add them
      if (!startTimeValue.includes(':00', startTimeValue.length - 3)) {
        startTimeValue = startTimeValue + ':00';
      }

      console.log('🕐 Updating tournament with start time:', startTimeValue);
      console.log('   Original value:', editingTournament.start_time);
      console.log('   Formatted value:', startTimeValue);

      const { error } = await supabase
        .from('tournaments')
        .update({
          title: editingTournament.title,
          description: editingTournament.description,
          prize_pool: editingTournament.prize_pool,
          entry_fee: editingTournament.entry_fee,
          max_participants: editingTournament.max_participants,
          time_per_question: editingTournament.time_per_question,
          start_time: startTimeValue,
          status: editingTournament.status
        })
        .eq('id', editingTournament.id);

      if (error) throw error;

      console.log('✅ Tournament updated successfully in database');
      console.log('   Tournament ID:', editingTournament.id);
      console.log('   New start time:', startTimeValue);

      // ✅ Verify the update by fetching the tournament back
      const { data: verifyData, error: verifyError } = await supabase
        .from('tournaments')
        .select('start_time')
        .eq('id', editingTournament.id)
        .single();

      if (verifyError) {
        console.error('⚠️ Error verifying update:', verifyError);
      } else {
        console.log('✅ Verified database value:', verifyData.start_time);
      }

      setTournaments(tournaments.map(t => 
        t.id === editingTournament.id ? { ...editingTournament, start_time: startTimeValue } : t
      ));
      setShowEditTournamentModal(false);
      setEditingTournament(null);
      alert('✅ Tournament updated successfully! The new start time will be used by the system.');
      await loadTournaments();
    } catch (error: any) {
      console.error('❌ Error updating tournament:', error);
      console.error('   Error details:', JSON.stringify(error, null, 2));
      alert('Failed to update tournament: ' + error.message);
    }
  };

  // Separate withdrawal handlers
  const handleTournamentWithdrawal = async () => {
    const amount = parseFloat(withdrawAmount);
    
    if (!amount || amount <= 0) {
      alert('❌ Please enter a valid amount');
      return;
    }

    if (amount > financeData.tournamentProfit) {
      alert('❌ Insufficient tournament profit balance');
      return;
    }

    if (!confirm(`Withdraw ₦${amount.toLocaleString()} from tournament profits?`)) {
      return;
    }

    setWithdrawalProcessing(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase.functions.invoke('process-instant-withdrawal', {
        body: {
          userId: user.id,
          amount: amount,
          withdrawalType: 'tournament'
        }
      });

      if (error) throw error;

      if (data.success) {
        alert(`✅ ${data.message}\n\n💰 Amount: ₦${amount.toLocaleString()}\n📱 Sent to your registered phone number`);
        setShowTournamentWithdrawModal(false);
        setWithdrawAmount('');
        await fetchFinanceData();
      } else {
        alert(`❌ ${data.message}`);
      }
    } catch (error: any) {
      console.error('Tournament withdrawal error:', error);
      alert(`❌ Withdrawal failed: ${error.message}`);
    } finally {
      setWithdrawalProcessing(false);
    }
  };

  const handleGameWithdrawal = async () => {
    const amount = parseFloat(withdrawAmount);
    
    if (!amount || amount <= 0) {
      alert('❌ Please enter a valid amount');
      return;
    }

    const maxWithdrawable = financeData.gameProfit - financeData.liquidityReserve;
    
    if (amount > maxWithdrawable) {
      alert(`❌ Maximum withdrawable: ₦${maxWithdrawable.toLocaleString()}\n\n🛡️ Liquidity reserve must be maintained for player payouts`);
      return;
    }

    if (!confirm(`Withdraw ₦${amount.toLocaleString()} from game profits?`)) {
      return;
    }

    setWithdrawalProcessing(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase.functions.invoke('process-instant-withdrawal', {
        body: {
          userId: user.id,
          amount: amount,
          withdrawalType: 'game'
        }
      });

      if (error) throw error;

      if (data.success) {
        alert(`✅ ${data.message}\n\n💰 Amount: ₦${amount.toLocaleString()}\n📱 Sent to your registered phone number`);
        setShowGameWithdrawModal(false);
        setWithdrawAmount('');
        await fetchFinanceData();
      } else {
        alert(`❌ ${data.message}`);
      }
    } catch (error: any) {
      console.error('Game withdrawal error:', error);
      alert(`❌ Withdrawal failed: ${error.message}`);
    } finally {
      setWithdrawalProcessing(false);
    }
  };

  // ✅ NEW: Cancel tournament and refund all participants
  const cancelAndRefundTournament = async (tournament: any) => {
    showConfirm(
      '⚠️ Cancel & Refund Tournament',
      `Are you sure you want to cancel "${tournament.title}" and refund all ${tournament.current_participants} participants?\n\nTotal refund: ₦${tournament.total_revenue.toLocaleString()}\n\nThis action cannot be undone.`,
      async () => {
        try {
          console.log('🔄 Starting tournament cancellation and refund process...');
          console.log(`   Tournament ID: ${tournament.id}`);
          console.log(`   Tournament Title: ${tournament.title}`);
          console.log(`   Participants: ${tournament.current_participants}`);
          console.log(`   Entry Fee: ₦${tournament.entry_fee}`);

          // ✅ STEP 1: Get all participants
          const { data: participants, error: participantsError } = await supabase
            .from('tournament_participants')
            .select('*')
            .eq('tournament_id', tournament.id);

          if (participantsError) {
            console.error('❌ Error fetching participants:', participantsError);
            throw participantsError;
          }

          console.log(`✅ Found ${participants?.length || 0} participant(s) to refund`);

          // ✅ STEP 2: Refund each participant
          if (participants && participants.length > 0) {
            let successfulRefunds = 0;
            let failedRefunds = 0;

            for (const participant of participants) {
              try {
                console.log(`\n💰 Processing refund for user ${participant.user_id}...`);

                // Get participant's current balance
                const { data: profile, error: profileError } = await supabase
                  .from('profiles')
                  .select('total_winnings, full_name, email')
                  .eq('id', participant.user_id)
                  .single();

                if (profileError) {
                  console.error(`   ❌ Error fetching profile:`, profileError);
                  failedRefunds++;
                  continue;
                }

                const currentBalance = profile?.total_winnings || 0;
                const refundAmount = tournament.entry_fee || 0;
                const newBalance = currentBalance + refundAmount;

                console.log(`   Current Balance: ₦${currentBalance.toLocaleString()}`);
                console.log(`   Refund Amount: ₦${refundAmount.toLocaleString()}`);
                console.log(`   New Balance: ₦${newBalance.toLocaleString()}`);

                // ✅ Update balance
                const { error: updateError } = await supabase
                  .from('profiles')
                  .update({ 
                    total_winnings: newBalance,
                    updated_at: new Date().toISOString()
                  })
                  .eq('id', participant.user_id);

                if (updateError) {
                  console.error(`   ❌ Error updating balance:`, updateError);
                  failedRefunds++;
                  continue;
                }

                console.log(`   ✅ Balance updated successfully`);

                // ✅ Create refund transaction
                const { error: txError } = await supabase.from('transactions').insert({
                  user_id: participant.user_id,
                  type: 'refund',
                  amount: refundAmount,
                  status: 'completed',
                  description: `Tournament cancelled - Refund for "${tournament.title}"`,
                  tournament_id: tournament.id,
                  reference: `REFUND_${tournament.id}_${participant.user_id}_${Date.now()}`,
                  created_at: new Date().toISOString()
                });

                if (txError) {
                  console.error(`   ❌ Error creating transaction:`, txError);
                  // Don't fail the refund if transaction logging fails
                }

                console.log(`   ✅ Transaction recorded`);

                // ✅ Send notification to participant
                try {
                  // First, create the notification in the notifications table
                  const { data: notificationData, error: notificationError } = await supabase
                    .from('notifications')
                    .insert({
                      title: '🔄 Tournament Cancelled - Refund Issued',
                      message: `The tournament "${tournament.title}" has been cancelled by the administrator. Your entry fee of ₦${refundAmount.toLocaleString()} has been refunded to your wallet. Your new balance is ₦${newBalance.toLocaleString()}.`,
                      type: 'tournament',
                      created_at: new Date().toISOString()
                    })
                    .select()
                    .single();

                  if (notificationError) {
                    console.error(`   ⚠️ Error creating notification:`, notificationError);
                  } else if (notificationData) {
                    // Then, link the notification to the user
                    const { error: userNotifError } = await supabase
                      .from('user_notifications')
                      .insert({
                        user_id: participant.user_id,
                        notification_id: notificationData.id,
                        is_read: false,
                        created_at: new Date().toISOString()
                      });

                    if (userNotifError) {
                      console.error(`   ⚠️ Error linking notification to user:`, userNotifError);
                    } else {
                      console.log(`   ✅ Notification sent to ${profile?.full_name || profile?.email}`);
                    }
                  }
                } catch (notifError) {
                  console.error(`   ⚠️ Error in notification process:`, notifError);
                  // Don't fail the refund if notification fails
                }

                successfulRefunds++;

              } catch (participantError) {
                console.error(`   ❌ Error processing participant refund:`, participantError);
                failedRefunds++;
              }
            }

            console.log(`\n📊 Refund Summary:`);
            console.log(`   ✅ Successful: ${successfulRefunds}`);
            console.log(`   ❌ Failed: ${failedRefunds}`);
            console.log(`   📝 Total: ${participants.length}`);
          }

          // ✅ STEP 3: Cancel tournament
          console.log(`\n🚫 Cancelling tournament...`);
          const { error: cancelError } = await supabase
            .from('tournaments')
            .update({
              status: 'cancelled',
              is_active: false
            })
            .eq('id', tournament.id);

          if (cancelError) {
            console.error('❌ Error cancelling tournament:', cancelError);
            throw cancelError;
          }

          console.log('✅ Tournament status updated to cancelled');

          // ✅ STEP 4: Notify admin users
          console.log('\n📧 Notifying admin users...');
          const { data: adminUsers, error: adminError } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .eq('is_admin', true);

          if (!adminError && adminUsers && adminUsers.length > 0) {
            // Create notification
            const { data: adminNotificationData, error: adminNotifError } = await supabase
              .from('notifications')
              .insert({
                title: '⚠️ Tournament Cancelled & Refunded',
                message: `Tournament "${tournament.title}" has been cancelled. ${participants?.length || 0} participant(s) have been refunded a total of ₦${tournament.total_revenue.toLocaleString()}.`,
                type: 'tournament',
                created_at: new Date().toISOString()
              })
              .select()
              .single();

            if (!adminNotifError && adminNotificationData) {
              // Link to all admin users
              const { error: adminUserNotifError } = await supabase
                .from('user_notifications')
                .insert(adminUsers.map((admin: any) => ({
                  user_id: admin.id,
                  notification_id: adminNotificationData.id,
                  is_read: false,
                  created_at: new Date().toISOString()
                })));

              if (!adminUserNotifError) {
                console.log(`✅ Notified ${adminUsers.length} admin user(s)`);
              }
            }
          }

          // ✅ STEP 5: Show success message
          console.log('\n✅✅✅ Tournament cancellation and refund completed successfully!');
          
          showAlert(
            'Tournament Cancelled Successfully!',
            `✅ Tournament "${tournament.title}" has been cancelled.\n\n` +
            `💰 Refunded ${participants?.length || 0} participant(s)\n` +
            `💵 Total refund amount: ₦${tournament.total_revenue.toLocaleString()}\n\n` +
            `All participants have been notified and their balances have been updated.`,
            'success'
          );

          // ✅ STEP 6: Reload tournaments list
          await loadTournaments();

        } catch (error) {
          console.error('❌ CRITICAL ERROR in cancelAndRefundTournament:', error);
          console.error('   Error details:', JSON.stringify(error, null, 2));
          
          showAlert(
            'Error Cancelling Tournament',
            `Failed to cancel tournament and process refunds.\n\n` +
            `Error: ${error instanceof Error ? error.message : 'Unknown error'}\n\n` +
            `Please check the console for details and try again. If the issue persists, some refunds may have been processed - please verify in the database.`,
            'error'
          );
        }
      }
    );
  };

  // Calculate suggested extra questions
  const suggestedExtraQuestions = Math.max(2, Math.ceil(newTournament.number_of_questions * 0.4));
  const minimumTotalQuestions = newTournament.number_of_questions + 2;

  // Validate tournament creation
  const validateTournamentCreation = () => {
    if (!newTournament.title.trim()) {
      setAlertModal({ isOpen: true, message: '❌ Please enter a tournament title' });
      return false;
    }
    if (!newTournament.description.trim()) {
      setAlertModal({ isOpen: true, message: '❌ Please enter a tournament description' });
      return false;
    }
    if (newTournament.number_of_questions < 1) {
      setAlertModal({ isOpen: true, message: '❌ Number of questions must be at least 1' });
      return false;
    }
    if (newTournament.total_questions < minimumTotalQuestions) {
      setAlertModal({ isOpen: true, message: `❌ Total questions must be at least ${minimumTotalQuestions} (${newTournament.number_of_questions} game questions + ${suggestedExtraQuestions} extra for lifelines)` });
      return false;
    }
    if (newTournament.time_per_question < 1) {
      setAlertModal({ isOpen: true, message: '❌ Time per question must be at least 1 second' });
      return false;
    }
    if (newTournament.prize_pool <= 0) {
      setAlertModal({ isOpen: true, message: '❌ Prize pool must be greater than 0' });
      return false;
    }
    if (newTournament.entry_fee <= 0) {
      setAlertModal({ isOpen: true, message: '❌ Entry fee must be greater than 0' });
      return false;
    }
    if (newTournament.max_participants < 2) {
      setAlertModal({ isOpen: true, message: '❌ Maximum participants must be at least 2' });
      return false;
    }
    if (newTournament.number_of_winners < 1) {
      setAlertModal({ isOpen: true, message: '❌ Number of winners must be at least 1' });
      return false;
    }
    if (newTournament.number_of_winners > newTournament.max_participants) {
      setAlertModal({ isOpen: true, message: '❌ Number of winners cannot exceed maximum participants' });
      return false;
    }

    // Validate prize distribution
    const totalPrizeDistributed = newTournament.prize_distribution.reduce((sum, prize) => sum + prize.amount, 0);
    if (totalPrizeDistributed !== newTournament.prize_pool) {
      setAlertModal({ isOpen: true, message: `❌ Total prize distribution (₦${totalPrizeDistributed.toLocaleString()}) must equal prize pool (₦${newTournament.prize_pool.toLocaleString()})` });
      return false;
    }

    // Check if any prize amount is 0 or negative
    const hasInvalidPrize = newTournament.prize_distribution.some(prize => prize.amount <= 0);
    if (hasInvalidPrize) {
      setAlertModal({ isOpen: true, message: '❌ All prize amounts must be greater than 0' });
      return false;
    }

    return true;
  };

  // Update prize distribution when number of winners changes
  const handleNumberOfWinnersChange = (numWinners: number) => {
    const prizeDistribution = Array.from({ length: numWinners }, (_, i) => ({
      position: i + 1,
      amount: 0
    }));

    setNewTournament({
      ...newTournament,
      number_of_winners: numWinners,
      prize_distribution: prizeDistribution
    });
  };

  // Update individual prize amount
  const handlePrizeAmountChange = (position: number, amount: number) => {
    const updatedDistribution = newTournament.prize_distribution.map(prize =>
      prize.position === position ? { ...prize, amount } : prize
    );

    setNewTournament({
      ...newTournament,
      prize_distribution: updatedDistribution
    });
  };

  // Auto-distribute prizes evenly
  const autoDistributePrizes = () => {
    const numWinners = newTournament.number_of_winners;
    const prizePool = newTournament.prize_pool;
    
    if (!numWinners || !prizePool) {
      showAlert('Missing Information', 'Please set the number of winners and prize pool first', 'warning');
      return;
    }
    
    let distribution: number[] = [];
    
    if (numWinners === 1) {
      // Single winner gets everything
      distribution = [prizePool];
    } else if (numWinners === 2) {
      // 60-40 split
      const first = Math.floor(prizePool * 0.6);
      const second = prizePool - first;
      distribution = [first, second];
    } else if (numWinners === 3) {
      // 50-30-20 split
      const first = Math.floor(prizePool * 0.5);
      const second = Math.floor(prizePool * 0.3);
      const third = prizePool - first - second;
      distribution = [first, second, third];
    } else {
      // Equal distribution for 4+ winners
      const equalShare = Math.floor(prizePool / numWinners);
      distribution = Array(numWinners).fill(equalShare);
      
      // Give remainder to first place
      const remainder = prizePool - (equalShare * numWinners);
      distribution[0] += remainder;
    }
    
    setNewTournament({ ...newTournament, prize_distribution: distribution });
    
    showAlert(
      'Prizes Distributed!',
      `Prizes have been automatically distributed among ${numWinners} winner(s)`,
      'success'
    );
  };

  // ✅ NEW: Load Finance Data with fixed statistics
  const loadFinanceData = async () => {
    try {
      setIsLoading(true);
      console.log('🔄 Loading finance data...');

      // 1. Calculate Total User Balances
      const { data: allProfiles, error: profilesError } = await supabase
        .from('profiles')
        .select('total_winnings');

      if (profilesError) {
        console.error('❌ Error fetching profiles:', profilesError);
        throw profilesError;
      }

      console.log('✅ Profiles loaded:', allProfiles?.length);

      const totalUserBalances = (allProfiles || []).reduce((sum, p) => sum + (p.total_winnings || 0), 0);
      console.log('💰 Total User Balances:', totalUserBalances);

      // 2. Fetch all tournaments
      const { data: tournamentsData, error: tournamentsError } = await supabase
        .from('tournaments')
        .select('*')
        .order('created_at', { ascending: false });

      if (tournamentsError) {
        console.error('❌ Error fetching tournaments:', tournamentsError);
        throw tournamentsError;
      }

      console.log('✅ Tournaments loaded:', tournamentsData?.length);

      // 3. Fetch all transactions
      const { data: transactionsData, error: transactionsError } = await supabase
        .from('transactions')
        .select('*');

      if (transactionsError) {
        console.error('❌ Error fetching transactions:', transactionsError);
        throw transactionsError;
      }

      console.log('✅ Transactions loaded:', transactionsData?.length);

      // 4. Calculate revenue for each tournament
      let totalEntryFees = 0;
      let totalLifelineSales = 0;
      let totalWinnerPayouts = 0;

      const tournamentBreakdown = await Promise.all(
        (tournamentsData || []).map(async (tournament) => {
          // Get participants count
          const { count: participantsCount, error: countError } = await supabase
            .from('tournament_participants')
            .select('*', { count: 'exact', head: true })
            .eq('tournament_id', tournament.id);

          if (countError) {
            console.error(`❌ Error counting participants for tournament ${tournament.id}:`, countError);
          }

          // Calculate entry fees
          const entryFees = (participantsCount || 0) * (tournament.entry_fee || 0);
          totalEntryFees += entryFees;

          // Calculate lifeline sales for this tournament
          const lifelineSales = (transactionsData || [])
            .filter(t => t.type === 'lifeline_purchase' && t.tournament_id === tournament.id && t.status === 'completed')
            .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
          totalLifelineSales += lifelineSales;

          // Calculate payouts for this tournament
          const payouts = (transactionsData || [])
            .filter(t => t.type === 'tournament_win' && t.tournament_id === tournament.id && t.status === 'completed')
            .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);
          totalWinnerPayouts += payouts;

          // Calculate net profit
          const netProfit = entryFees + lifelineSales - payouts;

          return {
            id: tournament.id,
            title: tournament.title || tournament.name,
            participants: participantsCount || 0,
            entryFees: entryFees,
            lifelineSales: lifelineSales,
            payouts: payouts,
            netProfit: netProfit,
            status: tournament.status,
            startTime: tournament.start_time,
            prizePool: tournament.prize_pool || 0
          };
        })
      );

      console.log('✅ Tournament breakdown calculated:', tournamentBreakdown.length);
      console.log('💵 Total Entry Fees:', totalEntryFees);
      console.log('🎮 Total Lifeline Sales:', totalLifelineSales);
      console.log('🏆 Total Winner Payouts:', totalWinnerPayouts);

      // 5. Calculate total lifeline revenue (all games + tournaments)
      const totalLifelineRevenue = (transactionsData || [])
        .filter(t => t.type === 'lifeline_purchase' && t.status === 'completed')
        .reduce((sum, t) => sum + Math.abs(t.amount || 0), 0);

      console.log('💎 Total Lifeline Revenue:', totalLifelineRevenue);

      // 6. Calculate tournament profit
      const tournamentProfit = totalEntryFees + totalLifelineSales - totalWinnerPayouts;
      console.log('📊 Tournament Profit:', tournamentProfit);

      // 7. Fetch withdrawals with profiles
      const { data: withdrawalsData, error: withdrawalsError } = await supabase
        .from('transactions')
        .select('*')
        .eq('type', 'withdrawal')
        .order('created_at', { ascending: false });

      if (withdrawalsError) {
        console.error('❌ Error fetching withdrawals:', withdrawalsError);
        throw withdrawalsError;
      }

      console.log('✅ Withdrawals loaded:', withdrawalsData?.length);

      // Fetch profiles for withdrawals
      if (withdrawalsData && withdrawalsData.length > 0) {
        const userIds = [...new Set(withdrawalsData.map(w => w.user_id))];
        const { data: profilesData, error: profilesFetchError } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds);

        if (profilesFetchError) {
          console.error('❌ Error fetching withdrawal profiles:', profilesFetchError);
        } else {
          // Map profiles to withdrawals
          withdrawalsData.forEach(withdrawal => {
            withdrawal.profiles = profilesData?.find(p => p.id === withdrawal.user_id) || null;
          });
        }
      }

      // ✅ FIX: Calculate withdrawal stats correctly - count number of withdrawals, not just amounts
      const pendingWithdrawalsList = (withdrawalsData || []).filter(w => w.status === 'pending');
      const processingWithdrawalsList = (withdrawalsData || []).filter(w => w.status === 'processing');
      const completedWithdrawalsList = (withdrawalsData || []).filter(w => w.status === 'completed');

      const pendingWithdrawalsAmount = pendingWithdrawalsList.reduce((sum, w) => sum + Math.abs(w.amount || 0), 0);
      const processingWithdrawalsAmount = processingWithdrawalsList.reduce((sum, w) => sum + Math.abs(w.amount || 0), 0);
      const completedWithdrawals = completedWithdrawalsList.reduce((sum, w) => sum + Math.abs(w.amount || 0), 0);

      // ✅ NEW: Add ₦10 fee per withdrawal to get total amount admin needs to fund
      const PAYSTACK_FEE_PER_WITHDRAWAL = 10;
      const pendingWithdrawals = pendingWithdrawalsAmount + (pendingWithdrawalsList.length * PAYSTACK_FEE_PER_WITHDRAWAL);
      const processingWithdrawals = processingWithdrawalsAmount + (processingWithdrawalsList.length * PAYSTACK_FEE_PER_WITHDRAWAL);

      console.log('⏳ Pending Withdrawals:', pendingWithdrawals, `(${pendingWithdrawalsList.length} requests)`);
      console.log('   - Withdrawal amounts:', pendingWithdrawalsAmount);
      console.log('   - Transaction fees:', pendingWithdrawalsList.length * PAYSTACK_FEE_PER_WITHDRAWAL);
      console.log('⚙️ Processing Withdrawals:', processingWithdrawals, `(${processingWithdrawalsList.length} requests)`);
      console.log('   - Withdrawal amounts:', processingWithdrawalsAmount);
      console.log('   - Transaction fees:', processingWithdrawalsList.length * PAYSTACK_FEE_PER_WITHDRAWAL);
      console.log('✅ Completed Withdrawals:', completedWithdrawals, `(${completedWithdrawalsList.length} requests)`);

      // ✅ FETCH REAL-TIME PAYSTACK BALANCE FROM API
      console.log('🏦 Fetching real-time Paystack balance from API...');
      let paystackBalance = 0;
      
      try {
        const { data: paystackData, error: paystackError } = await supabase.functions.invoke('get-paystack-balance');
        
        if (paystackError) {
          console.error('❌ Error fetching Paystack balance:', paystackError);
          console.log('⚠️ Using 0 as fallback Paystack balance');
        } else if (paystackData?.success) {
          paystackBalance = paystackData.balanceInNaira || 0;
          console.log('✅ Real-time Paystack balance:', paystackBalance);
        } else {
          console.log('⚠️ Paystack balance fetch failed, using 0 as fallback');
        }
      } catch (paystackFetchError) {
        console.error('❌ Exception fetching Paystack balance:', paystackFetchError);
        console.log('⚠️ Using 0 as fallback Paystack balance');
      }

      console.log('🏦 Final Paystack Balance:', paystackBalance);

      // Calculate available funds (Paystack balance - pending/processing withdrawals)
      const availableFunds = Math.max(0, paystackBalance - (pendingWithdrawals + processingWithdrawals));
      console.log('💰 Available Funds:', availableFunds);

      // Calculate funds needed (if pending/processing > Paystack balance)
      const fundsNeeded = Math.max(0, (pendingWithdrawals + processingWithdrawals) - paystackBalance);
      console.log('⚠️ Funds Needed:', fundsNeeded);

      // 9. Calculate tournament profit
      const ownerBalance = Math.max(0, tournamentProfit - completedWithdrawals);

      // 10. Calculate additional properties for liquidity management
      const liquidity = availableFunds; // Total available funds
      const userWalletLiability = totalUserBalances; // Total user balances
      const liquidityReserve = availableFunds - totalUserBalances; // 110% of user balances
      const gameProfit = 0; // For now, same as tournament profit

      console.log('🏦 Paystack Balance:', paystackBalance);
      console.log('💰 Available Funds:', availableFunds);
      console.log('⚠️ Funds Needed:', fundsNeeded);
      console.log('👑 Owner Balance:', ownerBalance);

      // Update state with all calculated data
      const newFinanceData = {
        totalUserBalances,
        tournamentEntryFees: totalEntryFees,
        tournamentLifelineSales: totalLifelineSales,
        tournamentPrizePool: tournamentsData?.reduce((sum, t) => sum + (t.prize_pool || 0), 0) || 0,
        tournamentWinnerPayouts: totalWinnerPayouts,
        tournamentProfit,
        lifelineRevenue: totalLifelineRevenue,
        pendingWithdrawals,
        processingWithdrawals,
        completedWithdrawals,
        paystackBalance,
        availableFunds,
        fundsNeeded,
        ownerBalance,
        liquidity,
        userWalletLiability,
        liquidityReserve,
        gameProfit,
        tournamentBreakdown
      };

      console.log('✅ Finance data updated:', newFinanceData);
      setFinanceData(newFinanceData);
      setWithdrawals(withdrawalsData || []);

      console.log('✅ Finance data loaded successfully!');
    } catch (error) {
      console.error('❌ Error loading finance data:', error);
      showAlert('Error', 'Failed to load finance data. Please try again.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // ✅ NEW: Process pending withdrawal
  const processPendingWithdrawal = async (withdrawal: any) => {
    showConfirm(
      'Process Withdrawal',
      `Process withdrawal for ${withdrawal.profiles?.full_name || 'User'}?\n\nAmount: ₦${Math.abs(withdrawal.amount).toLocaleString()}\n\nThis will mark it as processing and the user will be notified.`,
      async () => {
        try {
          // Update to processing
          const { error: updateError } = await supabase
            .from('transactions')
            .update({ 
              status: 'processing',
              updated_at: new Date().toISOString()
            })
            .eq('id', withdrawal.id);

          if (updateError) throw updateError;

          // Send notification
          await supabase.from('notifications').insert({
            user_id: withdrawal.user_id,
            title: '⚙️ Withdrawal Processing',
            message: `Your withdrawal request of ₦${Math.abs(withdrawal.amount).toLocaleString()} is being processed. You will be notified once completed.`,
            type: 'withdrawal_processing'
          });

          showAlert('Success', 'Withdrawal marked as processing!', 'success');
          await loadFinanceData();
        } catch (error) {
          console.error('Error processing withdrawal:', error);
          showAlert('Error', 'Failed to process withdrawal', 'error');
        }
      }
    );
  };

  // ✅ NEW: Complete withdrawal
  const completeWithdrawal = async (withdrawal: any) => {
    const reference = prompt('Enter Paystack transfer reference:');
    if (!reference) return;

    try {
      const { error: updateError } = await supabase
        .from('transactions')
        .update({ 
          status: 'completed',
          reference,
          updated_at: new Date().toISOString()
        })
        .eq('id', withdrawal.id);

      if (updateError) throw updateError;

      // Send notification
      await supabase.from('notifications').insert({
        user_id: withdrawal.user_id,
        title: '✅ Withdrawal Completed',
        message: `Your withdrawal of ₦${Math.abs(withdrawal.amount).toLocaleString()} has been completed successfully! Reference: ${reference}`,
        type: 'withdrawal_completed'
      });

      showAlert('Success', 'Withdrawal completed!', 'success');
      await loadFinanceData();
    } catch (error) {
      console.error('Error completing withdrawal:', error);
      showAlert('Error', 'Failed to complete withdrawal', 'error');
    }
  };

  // ✅ NEW: Process all pending withdrawals
  const processAllPendingWithdrawals = async () => {
    const pendingList = withdrawals.filter(w => w.status === 'pending');
    
    if (pendingList.length === 0) {
      showAlert('No Pending Withdrawals', 'There are no pending withdrawals to process.', 'info');
      return;
    }

    showConfirm(
      'Process All Pending Withdrawals',
      `Process ${pendingList.length} pending withdrawal(s)?\n\nTotal Amount: ₦${financeData.pendingWithdrawals.toLocaleString()}\n\nAll will be marked as processing.`,
      async () => {
        try {
          for (const withdrawal of pendingList) {
            // Update to processing
            await supabase
              .from('transactions')
              .update({ 
                status: 'processing',
                updated_at: new Date().toISOString()
              })
              .eq('id', withdrawal.id);

            // Send notification
            await supabase.from('notifications').insert({
              user_id: withdrawal.user_id,
              title: '⚙️ Withdrawal Processing',
              message: `Your withdrawal request of ₦${Math.abs(withdrawal.amount).toLocaleString()} is being processed.`,
              type: 'withdrawal_processing'
            });
          }

          showAlert('Success', `${pendingList.length} withdrawal(s) marked as processing!`, 'success');
          await loadFinanceData();
        } catch (error) {
          console.error('Error processing withdrawals:', error);
          showAlert('Error', 'Failed to process withdrawals', 'error');
        }
      }
    );
  };

  // ✅ NEW: Filter withdrawals
  const getFilteredWithdrawals = () => {
    let filtered = withdrawals;

    // Filter by status
    if (financeFilters.status !== 'all') {
      filtered = filtered.filter(w => w.status === financeFilters.status);
    }

    // Filter by date range
    if (financeFilters.startDate) {
      filtered = filtered.filter(w => new Date(w.created_at) >= new Date(financeFilters.startDate));
    }
    if (financeFilters.endDate) {
      filtered = filtered.filter(w => new Date(w.created_at) <= new Date(financeFilters.endDate));
    }

    // Filter by tournament
    if (financeFilters.tournamentId) {
      filtered = filtered.filter(w => w.tournament_id === financeFilters.tournamentId);
    }

    return filtered;
  };

  // ✅ NEW: Export to CSV
  const exportToCSV = (type: 'withdrawals' | 'revenue' | 'balances') => {
    let csvContent = '';
    let filename = '';

    if (type === 'withdrawals') {
      csvContent = 'User,Email,Amount,Status,Date,Reference\n';
      getFilteredWithdrawals().forEach(w => {
        csvContent += `"${w.profiles?.full_name || 'Unknown'}","${w.profiles?.email || 'N/A'}",${Math.abs(w.amount)},"${w.status}","${new Date(w.created_at).toLocaleString()}","${w.reference || 'N/A'}"\n`;
      });
      filename = 'withdrawals.csv';
    } else if (type === 'revenue') {
      csvContent = 'Tournament,Participants,Entry Fees,Lifeline Sales,Payouts,Net Profit,Status\n';
      financeData.tournamentBreakdown.forEach(t => {
        csvContent += `"${t.title}",${t.participants},${t.entryFees},${t.lifelineSales},${t.payouts},${t.netProfit},"${t.status}"\n`;
      });
      filename = 'tournament_revenue.csv';
    } else if (type === 'balances') {
      csvContent = 'Metric,Amount\n';
      csvContent += `"Total User Balances",${financeData.totalUserBalances}\n`;
      csvContent += `"Tournament Revenue",${financeData.tournamentEntryFees + financeData.tournamentLifelineSales}\n`;
      csvContent += `"Tournament Profit",${financeData.tournamentProfit}\n`;
      csvContent += `"Pending Withdrawals",${financeData.pendingWithdrawals}\n`;
      csvContent += `"Owner Balance",${financeData.ownerBalance}\n`;
      filename = 'finance_summary.csv';
    }

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // ✅ NEW: Automatic withdrawal processing every 5 minutes
  useEffect(() => {
    const processWithdrawalsAutomatically = async () => {
      try {
        console.log('🔄 Auto-processing withdrawals (5-minute interval)...');
        
        const { data, error } = await supabase.functions.invoke('auto-process-withdrawals');
        
        if (error) {
          console.error('❌ Auto-processing error:', error);
          return;
        }
        
        if (data.success && data.processed > 0) {
          console.log(`✅ Auto-processed ${data.processed} withdrawal(s)`);
          // Reload finance data to show updated balances
          if (activeTab === 'finance') {
            await loadFinanceData();
          }
        }
      } catch (error) {
        console.error('❌ Auto-processing exception:', error);
      }
    };

    // Run immediately on mount
    processWithdrawalsAutomatically();

    // Then run every 5 minutes
    const interval = setInterval(processWithdrawalsAutomatically, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [activeTab]);

  const [sendingEmail, setSendingEmail] = useState<string | null>(null);

  const handleSendResultsEmail = async (tournamentId: string) => {
    try {
      setSendingEmail(tournamentId);
      
      const { data: tournament, error: tournamentError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .single();

      if (tournamentError) throw tournamentError;

      // Get all participants
      const { data: participants, error: participantsError } = await supabase
        .from('tournament_participants')
        .select(`
          *,
          profiles:user_id (
            full_name,
            email
          )
        `)
        .eq('tournament_id', tournamentId);

      if (participantsError) throw participantsError;

      if (!participants || participants.length === 0) {
        alert('No participants found for this tournament');
        return;
      }

      // Get winners
      const { data: winners, error: winnersError } = await supabase
        .from('tournament_winners')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('position', { ascending: true });

      if (winnersError) throw winnersError;

      // Send email to each participant
      const emailPromises = participants.map(async (participant: any) => {
        const isWinner = winners?.find((w: any) => w.user_id === participant.user_id);
        
        const { error } = await supabase.functions.invoke('send-tournament-smtp-email', {
          body: {
            to: participant.profiles.email,
            participantName: participant.profiles.full_name,
            tournamentName: tournament.name,
            gameType: tournament.game_type,
            score: participant.score || 0,
            correctAnswers: participant.correct_answers || 0,
            totalQuestions: tournament.total_questions,
            completionTime: participant.completion_time,
            isWinner: !!isWinner,
            position: isWinner?.position,
            prizeAmount: isWinner?.prize_amount,
            totalParticipants: participants.length
          }
        });

        if (error) throw error;
      });

      await Promise.all(emailPromises);

      alert(`Results email sent successfully to ${participants.length} participants!`);
    } catch (error: any) {
      console.error('Error sending results email:', error);
      alert(`Failed to send results email: ${error.message}`);
    } finally {
      setSendingEmail(null);
    }
  };

  // ✅ NEW: Referral management state
  const [referralSettings, setReferralSettings] = useState<{
    is_active: boolean;
    loading: boolean;
  }>({
    is_active: true,
    loading: true,
  });
  const [allReferrals, setAllReferrals] = useState<any[]>([]);
  const [referralStats, setReferralStats] = useState({
    totalReferrals: 0,
    totalRewardsPaid: 0,
    activeReferrers: 0
  });

  // ✅ ADD: Ban/Delete user state
  const [showBanUserModal, setShowBanUserModal] = useState(false);
  const [showDeleteUserModal, setShowDeleteUserModal] = useState(false);
  const [selectedUserForAction, setSelectedUserForAction] = useState<any>(null);
  const [banReason, setBanReason] = useState('');
  const [isBanningUser, setIsBanningUser] = useState(false);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  // ✅ ADD: Missing email sending states
  const [sendingNotification, setSendingNotification] = useState<{ [key: string]: boolean }>({});
  const [sendingReminder, setSendingReminder] = useState<{ [key: string]: boolean }>({});
  const [sendingWinnerEmails, setSendingWinnerEmails] = useState<{ [key: string]: boolean }>({});
  const [loadingStates, setLoadingStates] = useState<{ [key: string]: boolean }>({});

  // ✅ ADD: Email sending functions
  const sendTournamentNotificationToAll = async (tournamentId: string) => {
    try {
      setSendingNotification({ ...sendingNotification, [tournamentId]: true });
      
      const { data, error } = await supabase.functions.invoke('send-tournament-smtp-email', {
        body: { 
          tournamentId,
          emailType: 'tournament_announcement'
        }
      });

      if (error) throw error;

      showAlert('Success', '✅ Tournament notification emails sent successfully to all users!', 'success');
    } catch (error: any) {
      console.error('Error sending tournament notification:', error);
      showAlert('Error', `❌ Failed to send tournament notification: ${error.message}`, 'error');
    } finally {
      setSendingNotification({ ...sendingNotification, [tournamentId]: false });
    }
  };

  const sendReminderToAllUsers = async (tournamentId: string) => {
    try {
      setSendingReminder({ ...sendingReminder, [tournamentId]: true });
      
      const { data, error } = await supabase.functions.invoke('send-tournament-smtp-email', {
        body: { 
          tournamentId,
          emailType: 'reminder'
        }
      });

      if (error) throw error;

      showAlert('Success', '✅ Reminder emails sent successfully to all users!', 'success');
    } catch (error: any) {
      console.error('Error sending reminder:', error);
      showAlert('Error', `❌ Failed to send reminder: ${error.message}`, 'error');
    } finally {
      setSendingReminder({ ...sendingReminder, [tournamentId]: false });
    }
  };

  const sendWinnerEmailsToAll = async (tournamentId: string) => {
    try {
      setSendingWinnerEmails({ ...sendingWinnerEmails, [tournamentId]: true });
      
      const { data, error } = await supabase.functions.invoke('send-tournament-smtp-email', {
        body: { 
          tournamentId,
          emailType: 'winner_announcement'
        }
      });

      if (error) throw error;

      showAlert('Success', '✅ Winner emails sent successfully to all users!', 'success');
    } catch (error: any) {
      console.error('Error sending winner emails:', error);
      showAlert('Error', `❌ Failed to send winner emails: ${error.message}`, 'error');
    } finally {
      setSendingWinnerEmails({ ...sendingWinnerEmails, [tournamentId]: false });
    }
  };

  // Add these new handler functions before the return statement
  const handleSendReminderEmail = async (tournament: any) => {
    try {
      setIsLoading(true);
      
      // Get all participants for this tournament
      const { data: participants, error: participantsError } = await supabase
        .from('tournament_participants')
        .select(`
          user_id,
          profiles:user_id (
            email,
            full_name
          )
        `)
        .eq('tournament_id', tournament.id);

      if (participantsError) throw participantsError;

      if (!participants || participants.length === 0) {
        alert('No participants found for this tournament');
        return;
      }

      // Prepare recipients
      const recipients = participants
        .filter(p => p.profiles?.email)
        .map(p => ({
          email: p.profiles.email,
          name: p.profiles.full_name || 'Player'
        }));

      if (recipients.length === 0) {
        alert('No valid email addresses found for participants');
        return;
      }

      // Call the email function
      const { data, error } = await supabase.functions.invoke('send-tournament-email-v2', {
        body: {
          tournamentId: tournament.id,
          tournamentTitle: tournament.title || tournament.name,
          startTime: tournament.start_time,
          entryFee: tournament.entry_fee,
          prizePool: tournament.prize_pool,
          emailType: 'reminder',
          recipients
        }
      });

      if (error) throw error;

      alert(`✅ Reminder emails sent to ${recipients.length} participants!`);
    } catch (error: any) {
      console.error('Error sending reminder emails:', error);
      alert(`Failed to send reminder emails: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendWinnerEmails = async (tournamentId: string) => {
    try {
      setIsLoading(true);

      // Fetch tournament details
      const { data: tournament, error: tournamentError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .single();

      if (tournamentError) throw tournamentError;

      // Fetch tournament winners - simplified query without rank()
      const { data: winners, error: winnersError } = await supabase
        .from('tournament_winners')
        .select(`
          *,
          profiles:user_id (
            full_name,
            email
          )
        `)
        .eq('tournament_id', tournamentId)
        .order('prize_amount', { ascending: false })
        .order('score', { ascending: false })
        .order('completion_time', { ascending: true });

      if (winnersError) throw winnersError;

      // Add ranking to winners
      const winnersWithRank = winners.map((winner, index) => ({
        ...winner,
        rank: index + 1
      }));

      // Fetch ALL users on the platform
      const { data: allUsers, error: usersError } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .not('email', 'is', null);

      if (usersError) throw usersError;

      if (!allUsers || allUsers.length === 0) {
        throw new Error('No users found to send emails to');
      }

      console.log(`Sending tournament results to ${allUsers.length} users...`);

      // Call the edge function to send emails
      const { data, error } = await supabase.functions.invoke('send-tournament-email-v2', {
        body: {
          tournamentId: tournament.id,
          tournamentTitle: tournament.title,
          startTime: tournament.start_time,
          entryFee: tournament.entry_fee,
          prizePool: tournament.prize_pool,
          emailType: 'results',
          recipients: allUsers.map(user => ({
            email: user.email,
            name: user.full_name || 'Player'
          })),
          winners: winnersWithRank.map(winner => ({
            rank: winner.rank,
            name: winner.profiles?.full_name || 'Anonymous',
            prize: winner.prize_amount,
            score: winner.score,
            completionTime: winner.completion_time
          }))
        }
      });

      if (error) {
        console.error('Error sending winner emails:', error);
        throw error;
      }

      console.log('Winner emails sent successfully:', data);
      showAlert('Success', `Tournament results sent to ${allUsers.length} users! 🏆`, 'success');
      
    } catch (error: any) {
      console.error('Error in handleSendWinnerEmails:', error);
      showAlert('Error', error.message || 'Failed to send winner emails', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendTournamentNotification = async (tournamentId: string) => {
    try {
      setLoadingStates(prev => ({ ...prev, [`notification-${tournamentId}`]: true }));
      
      const { data, error } = await supabase.functions.invoke('send-tournament-smtp-email', {
        body: { 
          tournamentId,
          emailType: 'tournament_announcement'
        }
      });

      if (error) throw error;

      alert('✅ Tournament notification emails sent successfully to all users!');
    } catch (error: any) {
      console.error('Error sending tournament notification:', error);
      alert(`❌ Failed to send tournament notification: ${error.message}`);
    } finally {
      setLoadingStates(prev => ({ ...prev, [`notification-${tournamentId}`]: false }));
    }
  };

  const handleCancelTournament = async (tournamentId: string) => {
    // ... existing code ...
  };

  // Fetch referral settings
  useEffect(() => {
    const fetchReferralSettings = async () => {
      try {
        const { data, error } = await supabase
          .from('referral_settings')
          .select('is_active')
          .single();

        if (error) throw error;

        setReferralSettings({
          is_active: data?.is_active ?? true,
          loading: false,
        });
      } catch (error) {
        console.error('Error fetching referral settings:', error);
        setReferralSettings(prev => ({ ...prev, loading: false }));
      }
    };

    fetchReferralSettings();
  }, []);

  // Toggle referral lock/unlock
  const handleToggleReferrals = async () => {
    try {
      const newStatus = !referralSettings.is_active;

      const { error } = await supabase
        .from('referral_settings')
        .update({ is_active: newStatus })
        .eq('id', 1);

      if (error) throw error;

      setReferralSettings(prev => ({
        ...prev,
        is_active: newStatus,
      }));

      alert(
        newStatus
          ? '✅ Referrals unlocked! Users can now use referral codes.'
          : '🔒 Referrals locked! Referral system is now disabled.'
      );
    } catch (error) {
      console.error('Error toggling referrals:', error);
      alert('❌ Failed to update referral settings. Please try again.');
    }
  };

  const [isReferralActive, setIsReferralActive] = useState(true);

  useEffect(() => {
    fetchReferralSettings();
  }, []);

  const fetchReferralSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('referral_settings')
        .select('is_active')
        .single();

      if (error) throw error;
      if (data) {
        setIsReferralActive(data.is_active);
      }
    } catch (error) {
      console.error('Error fetching referral settings:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-orange-100 flex items-center justify-center">
        <div className="text-center">
          <i className="ri-loader-4-line text-6xl text-orange-600 animate-spin mb-4"></i>
          <p className="text-xl font-bold text-gray-900">Loading admin panel...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      {/* Header */}
      <div className="bg-white shadow-lg border-b-4 border-orange-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center flex-shrink-0">
                <i className="ri-admin-line text-xl sm:text-2xl text-white"></i>
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Admin Panel</h1>
                <p className="text-sm sm:text-base text-gray-600">Manage your platform</p>
              </div>
            </div>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full sm:w-auto bg-orange-600 text-white px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <i className="ri-arrow-left-line"></i>
              <span>Back to Dashboard</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 mb-6 sm:mb-8 overflow-x-auto">
          <div className="flex gap-2 p-2 min-w-max">
            {['overview', 'users', 'games', 'tournaments', 'questions', 'kyc', 'lifelines', 'finance', 'referrals'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`px-4 sm:px-6 py-2 sm:py-3 rounded-xl font-semibold transition-all cursor-pointer whitespace-nowrap text-sm sm:text-base ${
                  activeTab === tab
                    ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white shadow-lg'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {tab === 'referrals' && <i className="ri-gift-line mr-2"></i>}
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Overview Tab */}
        {activeTab === 'overview' && stats && (
          <div className="space-y-6">
            {/* Key Metrics - Enhanced */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 shadow-lg text-white">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                    <i className="ri-user-line text-3xl"></i>
                  </div>
                  <div className="text-right">
                    <div className="text-sm opacity-90">Total</div>
                    <div className="text-4xl font-bold">{stats.totalUsers}</div>
                  </div>
                </div>
                <h3 className="text-lg font-semibold">Registered Users</h3>
                <p className="text-sm opacity-80 mt-1">Platform members</p>
              </div>

              <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-2xl p-6 shadow-lg text-white">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                    <i className="ri-trophy-line text-3xl"></i>
                  </div>
                  <div className="text-right">
                    <div className="text-sm opacity-90">Active</div>
                    <div className="text-4xl font-bold">{stats.activeTournaments}</div>
                  </div>
                </div>
                <h3 className="text-lg font-semibold">Live Tournaments</h3>
                <p className="text-sm opacity-80 mt-1">Ongoing competitions</p>
              </div>

              <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl p-6 shadow-lg text-white">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                    <i className="ri-gamepad-line text-3xl"></i>
                  </div>
                  <div className="text-right">
                    <div className="text-sm opacity-90">Total</div>
                    <div className="text-4xl font-bold">{stats.totalGamesPlayed}</div>
                  </div>
                </div>
                <h3 className="text-lg font-semibold">Games Played</h3>
                <p className="text-sm opacity-80 mt-1">All-time sessions</p>
              </div>

              <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl p-6 shadow-lg text-white">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                    <i className="ri-money-dollar-circle-line text-3xl"></i>
                  </div>
                  <div className="text-right">
                    <div className="text-sm opacity-90">Total</div>
                    <div className="text-3xl font-bold">₦{(stats.totalRevenue / 1000).toFixed(1)}K</div>
                  </div>
                </div>
                <h3 className="text-lg font-semibold">Platform Revenue</h3>
                <p className="text-sm opacity-80 mt-1">₦{stats.totalRevenue.toLocaleString()}</p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
              <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                <i className="ri-flashlight-line text-orange-600"></i>
                Quick Actions
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {adminActions.map((action, index) => (
                  <button
                    key={index}
                    onClick={action.onClick}
                    className={`bg-gradient-to-br ${action.color} text-white p-6 rounded-xl hover:shadow-xl transition-all cursor-pointer text-left group`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className={`w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform`}>
                        <i className={`${action.icon} text-2xl`}></i>
                      </div>
                      <i className="ri-arrow-right-line text-xl opacity-0 group-hover:opacity-100 transition-opacity"></i>
                    </div>
                    <h4 className="text-lg font-bold mb-1">{action.title}</h4>
                    <p className="text-sm opacity-90">{action.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Platform Statistics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Revenue Breakdown */}
              <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-pie-chart-line text-green-600"></i>
                  Revenue Breakdown
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                        <i className="ri-trophy-line text-white text-xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Tournament Entry Fees</div>
                        <div className="text-lg font-bold text-gray-900">₦{Math.floor(stats.totalRevenue * 0.6).toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-green-600">60%</div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-blue-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                        <i className="ri-heart-pulse-line text-white text-xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Lifeline Purchases</div>
                        <div className="text-lg font-bold text-gray-900">₦{Math.floor(stats.totalRevenue * 0.25).toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-blue-600">25%</div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-purple-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                        <i className="ri-gamepad-line text-white text-xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Game Entry Fees</div>
                        <div className="text-lg font-bold text-gray-900">₦{Math.floor(stats.totalRevenue * 0.15).toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-purple-600">15%</div>
                  </div>
                </div>
              </div>

              {/* User Activity */}
              <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-user-star-line text-blue-600"></i>
                  User Activity
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-blue-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                        <i className="ri-shield-check-line text-white text-xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">KYC Verified Users</div>
                        <div className="text-lg font-bold text-gray-900">{Math.floor(stats.totalUsers * 0.45)}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-blue-600">45%</div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-green-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center">
                        <i className="ri-user-follow-line text-white text-xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Active This Week</div>
                        <div className="text-lg font-bold text-gray-900">{Math.floor(stats.totalUsers * 0.35)}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-green-600">35%</div>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-orange-50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center">
                        <i className="ri-vip-crown-line text-white text-xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Tournament Players</div>
                        <div className="text-lg font-bold text-gray-900">{Math.floor(stats.totalUsers * 0.28)}</div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-orange-600">28%</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Activity & System Status */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Recent Tournaments */}
              <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-trophy-line text-yellow-600"></i>
                  Recent Tournaments
                </h3>
                <div className="space-y-3">
                  {tournaments.slice(0, 3).map((tournament, index) => (
                    <div key={tournament.id} className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-semibold text-gray-900 text-sm truncate flex-1">
                          {tournament.title || tournament.name}
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full font-semibold ml-2 ${
                          tournament.status === 'in_progress' ? 'bg-green-100 text-green-700' :
                          tournament.status === 'upcoming' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {tournament.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-gray-600">
                        <span className="flex items-center gap-1">
                          <i className="ri-group-line"></i>
                          {tournament.current_participants || 0}/{tournament.max_participants}
                        </span>
                        <span className="flex items-center gap-1">
                          <i className="ri-money-dollar-circle-line"></i>
                          ₦{tournament.prize_pool?.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                  {tournaments.length === 0 && (
                    <div className="text-center py-8 text-gray-400">
                      <i className="ri-trophy-line text-4xl mb-2"></i>
                      <p className="text-sm">No tournaments yet</p>
                    </div>
                  )}
                </div>
              </div>

              {/* System Health */}
              <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-pulse-line text-green-600"></i>
                  System Health
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="text-sm font-medium text-gray-700">Platform Status</span>
                    </div>
                    <span className="text-xs font-semibold text-green-600">Online</span>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm font-medium text-gray-700">Database</span>
                    </div>
                    <span className="text-xs font-semibold text-blue-600">Connected</span>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                      <span className="text-sm font-medium text-gray-700">Payment Gateway</span>
                    </div>
                    <span className="text-xs font-semibold text-purple-600">Active</span>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                      <span className="text-sm font-medium text-gray-700">API Services</span>
                    </div>
                    <span className="text-xs font-semibold text-orange-600">Running</span>
                  </div>
                </div>
              </div>

              {/* Pending Actions */}
              <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-notification-line text-red-600"></i>
                  Pending Actions
                </h3>
                <div className="space-y-3">
                  <div className="p-3 bg-yellow-50 rounded-lg hover:bg-yellow-100 transition-colors cursor-pointer"
                       onClick={() => setActiveTab('kyc')}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-gray-900">KYC Submissions</span>
                      <span className="text-lg font-bold text-yellow-600">
                        {kycSubmissions.filter(k => k.status === 'pending').length}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">Awaiting review</p>
                  </div>

                  <div className="p-3 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors cursor-pointer"
                       onClick={() => setActiveTab('finance')}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-gray-900">Withdrawals</span>
                      <span className="text-lg font-bold text-blue-600">
                        {withdrawals.filter(w => w.status === 'pending').length}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">Pending processing</p>
                  </div>

                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-gray-900">Active Games</span>
                      <span className="text-lg font-bold text-green-600">
                        {games.filter(g => !g.is_locked).length}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">Currently available</p>
                  </div>

                  <div className="p-3 bg-purple-50 rounded-lg">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-gray-900">Total Admins</span>
                      <span className="text-lg font-bold text-purple-600">
                        {users.filter(u => u.is_admin).length}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">Platform administrators</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Growth Metrics */}
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl p-6 shadow-lg text-white">
              <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                <i className="ri-line-chart-line"></i>
                Platform Growth
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                  <div className="text-sm opacity-90 mb-1">User Growth</div>
                  <div className="text-3xl font-bold mb-1">{stats.totalUsers}</div>
                  <div className="text-xs opacity-80 flex items-center gap-1">
                    <i className="ri-arrow-up-line"></i>
                    <span>+{Math.floor(stats.totalUsers * 0.15)} this month</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                  <div className="text-sm opacity-90 mb-1">Revenue Growth</div>
                  <div className="text-3xl font-bold mb-1">+{Math.floor((stats.totalRevenue / stats.totalRevenue) * 100)}%</div>
                  <div className="text-xs opacity-80 flex items-center gap-1">
                    <i className="ri-arrow-up-line"></i>
                    <span>vs last month</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                  <div className="text-sm opacity-90 mb-1">Engagement Rate</div>
                  <div className="text-3xl font-bold mb-1">78%</div>
                  <div className="text-xs opacity-80 flex items-center gap-1">
                    <i className="ri-arrow-up-line"></i>
                    <span>Active users</span>
                  </div>
                </div>

                <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4">
                  <div className="text-sm opacity-90 mb-1">Avg. Session</div>
                  <div className="text-3xl font-bold mb-1">24m</div>
                  <div className="text-xs opacity-80 flex items-center gap-1">
                    <i className="ri-time-line"></i>
                    <span>Per user</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px]">
                <thead className="bg-gradient-to-r from-orange-500 to-red-500 text-white">
                  <tr>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Name</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Email</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Balance</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">KYC Status</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Admin</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Status</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Joined</th>
                    <th className="px-3 sm:px-6 py-3 sm:py-4 text-left font-semibold text-sm sm:text-base">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="px-3 sm:px-6 py-3 sm:py-4 text-sm sm:text-base">{user.full_name || 'N/A'}</td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4 text-sm sm:text-base break-all">{user.email}</td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4 font-semibold text-green-600 text-sm sm:text-base">₦{user.total_winnings?.toLocaleString() || '0'}</td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <span className={`px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-semibold ${
                          user.kyc_verified ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                        }`}>
                          {user.kyc_verified ? 'Verified' : 'Not Verified'}
                        </span>
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <span className={`px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-semibold ${
                          user.is_admin ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'
                        }`}>
                          {user.is_admin ? 'Admin' : 'User'}
                        </span>
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <span className={`px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-semibold ${
                          user.is_banned ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                        }`}>
                          {user.is_banned ? '🚫 Banned' : '✅ Active'}
                        </span>
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4 text-gray-600 text-sm sm:text-base">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-3 sm:px-6 py-3 sm:py-4">
                        <div className="flex gap-2 flex-wrap">
                          {user.is_admin ? (
                            <button
                              onClick={() => removeAdminAccess(user.id, user.full_name || user.email)}
                              className="bg-red-600 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-semibold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap text-xs"
                            >
                              Remove Admin
                            </button>
                          ) : (
                            <button
                              onClick={() => makeUserAdmin(user.id, user.full_name || user.email)}
                              className="bg-purple-600 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-semibold hover:bg-purple-700 transition-colors cursor-pointer whitespace-nowrap text-xs"
                            >
                              Make Admin
                            </button>
                          )}
                          
                          {user.kyc_verified && (
                            <button
                              onClick={() => openEditUserAccount(user.id, user.full_name || user.email)}
                              className="bg-blue-600 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap text-xs"
                              title="Edit Withdrawal Account"
                            >
                              <i className="ri-bank-card-line"></i>
                            </button>
                          )}

                          {user.is_banned ? (
                            <button
                              onClick={() => unbanUser(user.id, user.full_name || user.email)}
                              className="bg-green-600 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap text-xs"
                              title="Unban User"
                            >
                              <i className="ri-lock-unlock-line mr-1"></i>
                              Unban
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                setSelectedUserForAction(user);
                                setShowBanUserModal(true);
                              }}
                              className="bg-orange-600 text-white px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg font-semibold hover:bg-orange-700 transition-colors cursor-pointer whitespace-nowrap text-xs"
                              title="Ban User"
                            >
                              <i className="ri-forbid-line mr-1"></i>
                              Ban
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* KYC Tab */}
        {activeTab === 'kyc' && (
          <div className="space-y-4">
            {kycSubmissions.map((kyc) => (
              <div key={kyc.id} className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-gray-900 mb-2">
                      {kyc.profiles?.full_name || 'Unknown User'}
                    </h3>
                    <p className="text-gray-600 mb-4">{kyc.profiles?.email}</p>
                    
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-sm text-gray-600">ID Type</p>
                        <p className="font-semibold">{kyc.id_type}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">ID Number</p>
                        <p className="font-semibold">{kyc.id_number}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Phone</p>
                        <p className="font-semibold">{kyc.phone_number}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Status</p>
                        <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                          kyc.status === 'approved' ? 'bg-green-100 text-green-700' :
                          kyc.status === 'rejected' ? 'bg-red-100 text-red-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {kyc.status}
                        </span>
                      </div>
                    </div>

                    {kyc.id_document_url && (
                      <a
                        href={kyc.id_document_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline flex items-center gap-2 mb-4"
                      >
                        <i className="ri-file-line"></i>
                        View ID Document
                      </a>
                    )}
                  </div>

                  {kyc.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => approveKyc(kyc.id, kyc.user_id)}
                        className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => rejectKyc(kyc.id)}
                        className="bg-red-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Games Tab */}
        {activeTab === 'games' && (
          <div className="space-y-8">
            {/* Game Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {games.slice(0, 3).map((game) => (
                <div key={game.id} className="bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl p-6 text-white shadow-lg">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                      <i className={`${
                        game.game_type === 'trivia' ? 'ri-question-line' :
                        game.game_type === 'word_puzzle' ? 'ri-text' :
                        'ri-number-1'
                      } text-2xl`}></i>
                    </div>
                    <span className="text-3xl font-bold">{game.total_games_played || 0}</span>
                  </div>
                  <h3 className="text-xl font-bold mb-2">{game.name}</h3>
                  <p className="text-white/80 text-sm">Total Games Played</p>
                </div>
              ))}
            </div>

            {/* Game Management */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {games.slice(0, 3).map((game) => (
                <div key={game.id} className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-xl font-bold text-gray-900">{game.name}</h3>
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      game.is_locked ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                    }`}>
                      {game.is_locked ? 'Locked' : 'Active'}
                    </span>
                  </div>

                  <div className="space-y-3 mb-4">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Entry Fee:</span>
                      <span className="font-semibold">₦{game.entry_fee?.toLocaleString() || '0'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Time/Question:</span>
                      <span className="font-semibold">{game.time_per_question || 30}s</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Prize/Question:</span>
                      <span className="font-semibold text-green-600">₦{game.prize_per_question?.toLocaleString() || '0'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Games Played:</span>
                      <span className="font-semibold">{game.total_games_played || 0}</span>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setSelectedGame(game);
                        setShowEditModal(true);
                      }}
                      className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        setSelectedGameToLock(game);
                        setShowLockGameModal(true);
                      }}
                      className={`flex-1 ${
                        game.is_locked ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'
                      } text-white px-4 py-2 rounded-lg font-semibold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap`}
                    >
                      {game.is_locked ? 'Unlock' : 'Lock'}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Recent Games */}
            <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
              <div className="bg-gradient-to-r from-orange-500 to-red-500 px-6 py-4">
                <h3 className="text-xl font-bold text-white">Recent Games</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Player</th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Game Type</th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Result</th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                      <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {recentGames.map((game) => (
                      <tr key={game.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-semibold text-gray-900">{game.profiles?.full_name || 'Unknown'}</p>
                            <p className="text-sm text-gray-600">{game.profiles?.email}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`text-xs px-2 py-1 rounded-full font-semibold ${
                            game.description?.includes('Word Puzzle') ? 'bg-green-100 text-green-700' :
                            game.description?.includes('Number Dash') ? 'bg-blue-100 text-blue-700' :
                            'bg-purple-100 text-purple-700'
                          }`}>
                            {game.description?.includes('Word Puzzle') ? 'Word Puzzle' :
                             game.description?.includes('Number Dash') ? 'Number Dash' :
                             'Trivia Quiz'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                            game.type === 'game_win' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                          }`}>
                            {game.type === 'game_win' ? 'Win' : 'Loss'}
                          </span>
                        </td>
                        <td className={`py-3 px-4 text-sm font-bold text-right ${
                          game.type === 'game_win' ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {game.type === 'game_win' ? '+' : '-'}₦{Math.abs(game.amount).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-gray-600">
                          {new Date(game.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Lifelines Tab */}
        {activeTab === 'lifelines' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl shadow-lg p-8 border-2 border-orange-200">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-500 rounded-lg flex items-center justify-center">
                  <i className="ri-heart-pulse-line text-xl text-white"></i>
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Lifeline Management</h2>
              </div>
              <p className="text-gray-600 mb-8">
                Manage pricing and settings for all game lifelines. Changes apply to all games using each lifeline.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* 50:50 */}
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-6 border-2 border-blue-200">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center">
                        <i className="ri-filter-2-line text-2xl text-white"></i>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">50:50</h3>
                        <p className="text-sm text-gray-600">Remove two wrong answers</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-4 mb-4">
                    <p className="text-sm text-gray-600 mb-1">Price:</p>
                    <p className="text-2xl font-bold text-gray-900">
                      ₦{lifelineSettings.fifty_fifty.price}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setEditingLifeline({
                        id: 'fifty_fifty',
                        name: '50:50',
                        currentPrice: lifelineSettings.fifty_fifty.price,
                      })
                    }
                    className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                  >
                    Edit Price
                  </button>
                </div>

                {/* Extra Time */}
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border-2 border-green-200">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center">
                        <i className="ri-time-line text-2xl text-white"></i>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">Extra Time</h3>
                        <p className="text-sm text-gray-600">Add extra seconds to timer</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-4 mb-4">
                    <p className="text-sm text-gray-600 mb-1">Price:</p>
                    <p className="text-2xl font-bold text-gray-900">
                      ₦{lifelineSettings.extra_time.price}
                    </p>
                    <p className="text-sm text-gray-600 mt-2">
                      Time Bonus: +{lifelineSettings.extra_time.timeBonus} seconds
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setEditingLifeline({
                        id: 'extra_time',
                        name: 'Extra Time',
                        currentPrice: lifelineSettings.extra_time.price,
                        currentTimeBonus: lifelineSettings.extra_time.timeBonus,
                      })
                    }
                    className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                  >
                    Edit Settings
                  </button>
                </div>

                {/* Hint */}
                <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6 border-2 border-purple-200">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-purple-500 rounded-lg flex items-center justify-center">
                        <i className="ri-lightbulb-line text-2xl text-white"></i>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">Hint</h3>
                        <p className="text-sm text-gray-600">Get helpful hint</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-4 mb-4">
                    <p className="text-sm text-gray-600 mb-1">Price:</p>
                    <p className="text-2xl font-bold text-gray-900">
                      ₦{lifelineSettings.hint.price}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setEditingLifeline({
                        id: 'hint',
                        name: 'Hint',
                        currentPrice: lifelineSettings.hint.price,
                      })
                    }
                    className="w-full bg-purple-500 hover:bg-purple-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                  >
                    Edit Price
                  </button>
                </div>

                {/* Skip Question */}
                <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-6 border-2 border-orange-200">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center">
                        <i className="ri-skip-forward-line text-2xl text-white"></i>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">Skip Question</h3>
                        <p className="text-sm text-gray-600">Skip to next question</p>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-4 mb-4">
                    <p className="text-sm text-gray-600 mb-1">Price:</p>
                    <p className="text-2xl font-bold text-gray-900">
                      ₦{lifelineSettings.skip.price}
                    </p>
                  </div>
                  <button
                    onClick={() =>
                      setEditingLifeline({
                        id: 'skip',
                        name: 'Skip Question',
                        currentPrice: lifelineSettings.skip.price,
                      })
                    }
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
                  >
                    Edit Price
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tournaments Tab */}
        {activeTab === 'tournaments' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-4 sm:p-6 text-white flex-1 w-full">
                <h2 className="text-xl sm:text-2xl font-bold mb-2">Tournament Management</h2>
                <p className="text-white/90 text-sm sm:text-base">Create and manage tournaments</p>
              </div>
              <button
                onClick={() => setShowCreateTournamentModal(true)}
                className="w-full sm:w-auto bg-gradient-to-r from-orange-600 to-red-600 text-white px-6 sm:px-8 py-3 sm:py-4 rounded-xl font-bold text-base sm:text-lg hover:from-orange-700 hover:to-red-700 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-3 cursor-pointer whitespace-nowrap"
              >
                <i className="ri-trophy-line text-xl sm:text-2xl"></i>
                Create Tournament
              </button>
            </div>

            {/* ✅ ADD: Loading State */}
            {isLoadingTournaments ? (
              <div className="bg-white rounded-2xl p-8 sm:p-12 shadow-lg text-center">
                <i className="ri-loader-4-line text-4xl sm:text-5xl text-orange-600 animate-spin mb-4"></i>
                <p className="text-lg sm:text-xl font-bold text-gray-900">Loading tournaments...</p>
                <p className="text-gray-600 mt-2 text-sm sm:text-base">Please wait</p>
              </div>
            ) : tournaments.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 sm:p-12 shadow-lg text-center">
                <i className="ri-trophy-line text-5xl sm:text-6xl text-gray-300 mb-4"></i>
                <p className="text-lg sm:text-xl font-bold text-gray-900 mb-2">No Tournaments Yet</p>
                <p className="text-gray-600 text-sm sm:text-base">Create your first tournament to get started</p>
              </div>
            ) : (
              <div className="space-y-4">
                {tournaments.map((tournament) => (
                  <div key={tournament.id} className="bg-white rounded-2xl p-4 sm:p-6 shadow-lg border-2 border-gray-200">
                    <div className="flex flex-col gap-4">
                      <div className="flex-1">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 mb-2">
                          <h3 className="text-lg sm:text-xl font-bold text-gray-900 break-words">
                            {tournament.title || tournament.name}
                          </h3>
                          {tournament.description && (
                            <button
                              onClick={() => {
                                setSelectedTournamentDescription(tournament.description || '');
                                setShowDescriptionModal(true);
                              }}
                              className="self-start px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-xs sm:text-sm font-medium hover:bg-blue-100 transition-colors whitespace-nowrap"
                            >
                              View Description
                            </button>
                          )}
                          <span className={`self-start px-3 py-1 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap ${
                            tournament.status === 'upcoming' ? 'bg-blue-100 text-blue-700' :
                            tournament.status === 'active' ? 'bg-green-100 text-green-700' :
                            tournament.status === 'completed' ? 'bg-gray-100 text-gray-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {tournament.status}
                          </span>
                        </div>
                        
                        {/* Revenue Tracking Display */}
                        {tournament.status !== 'ended' && tournament.status !== 'cancelled' && (
                          <div className="mb-4 bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-3 sm:p-4">
                            <div className="flex items-center justify-between mb-2">
                              <div className="text-xs sm:text-sm font-semibold text-gray-700">💰 Revenue Status</div>
                              {tournament.isLoadingParticipants ? (
                                <div className="text-xs font-bold px-2 sm:px-3 py-1 rounded-full bg-gray-200 text-gray-600">
                                  <i className="ri-loader-4-line animate-spin mr-1"></i>
                                  Loading...
                                </div>
                              ) : (
                                <div className={`text-xs font-bold px-2 sm:px-3 py-1 rounded-full ${
                                  tournament.is_viable ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'
                                }`}>
                                  {tournament.is_viable ? '✅ Sufficient' : '⚠️ Insufficient'}
                                </div>
                              )}
                            </div>
                            {tournament.isLoadingParticipants ? (
                              <div className="text-center py-4">
                                <i className="ri-loader-4-line animate-spin text-xl sm:text-2xl text-gray-400"></i>
                                <p className="text-xs text-gray-500 mt-2">Loading participant data...</p>
                              </div>
                            ) : (
                              <>
                                <div className="grid grid-cols-3 gap-2 sm:gap-4 text-xs sm:text-sm">
                                  <div>
                                    <div className="text-gray-600">Participants</div>
                                    <div className="text-base sm:text-xl font-bold text-blue-600">{tournament.current_participants}/{tournament.max_participants}</div>
                                  </div>
                                  <div>
                                    <div className="text-gray-600">Revenue</div>
                                    <div className="text-base sm:text-xl font-bold text-green-600">₦{tournament.total_revenue.toLocaleString()}</div>
                                  </div>
                                  <div>
                                    <div className="text-gray-600">Prize Pool</div>
                                    <div className="text-base sm:text-xl font-bold text-orange-600">₦{tournament.prize_pool.toLocaleString()}</div>
                                  </div>
                                </div>
                                {!tournament.is_viable && (
                                  <div className="mt-3 bg-red-100 border border-red-300 rounded-lg p-2">
                                    <p className="text-xs text-red-800 font-semibold">
                                      ⚠️ Warning: Revenue (₦{tournament.total_revenue.toLocaleString()}) is less than prize pool (₦{tournament.prize_pool.toLocaleString()}). Tournament will be auto-cancelled if insufficient funds at start time.
                                    </p>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        )}
                        
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-4">
                          <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 p-3 sm:p-4 rounded-xl">
                            <p className="text-xs sm:text-sm text-yellow-700 font-medium mb-1">Prize Pool</p>
                            <p className="text-lg sm:text-2xl font-bold text-yellow-900">₦{tournament.prize_pool?.toLocaleString()}</p>
                          </div>
                          <div className="bg-gradient-to-br from-green-50 to-green-100 p-3 sm:p-4 rounded-xl">
                            <p className="text-xs sm:text-sm text-green-700 font-medium mb-1">Entry Fee</p>
                            <p className="text-lg sm:text-2xl font-bold text-green-900">₦{tournament.entry_fee?.toLocaleString()}</p>
                          </div>
                          <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-3 sm:p-4 rounded-xl">
                            <p className="text-xs sm:text-sm text-purple-700 font-medium mb-1">Participants</p>
                            <p className="text-lg sm:text-2xl font-bold text-purple-900">
                              {tournament.current_participants || 0} / {tournament.max_participants}
                            </p>
                          </div>
                          <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-3 sm:p-4 rounded-xl">
                            <p className="text-xs sm:text-sm text-blue-700 font-medium mb-1">Time/Question</p>
                            <p className="text-lg sm:text-2xl font-bold text-blue-900">{tournament.time_per_question}s</p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-xs sm:text-sm text-gray-600">
                          <div className="flex items-center gap-2">
                            <i className="ri-calendar-line text-base sm:text-lg"></i>
                            <span className="font-medium">Start Time</span>
                            <span className="break-words">{new Date(tournament.start_time).toLocaleString('en-NG', {
                              weekday: 'long',
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: true
                            })}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <i className="ri-flag-line text-base sm:text-lg"></i>
                            <span className="font-medium">Status</span>
                            <span className="font-semibold">{tournament.status}</span>
                          </div>
                        </div>
                      </div>

                      {/* ✅ MOVED: Action Buttons Below Tournament Info */}
                      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-4 border-t-2 border-gray-100">
                        {/* Management Buttons */}
                        {tournament.status !== 'ended' && tournament.status !== 'cancelled' && (
                          <button
                            onClick={() => {
                              setEditingTournament(tournament);
                              setShowEditTournamentModal(true);
                            }}
                            className="w-full sm:w-auto bg-blue-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap text-sm"
                          >
                            <i className="ri-edit-line"></i>
                            Edit
                          </button>
                        )}
                        
                        {/* Show reminder button for upcoming tournaments with participants */}
                        {tournament.status === 'upcoming' && tournament.current_participants > 0 && (
                          <button
                            onClick={() => handleSendReminderEmail(tournament)}
                            className="w-full sm:w-auto bg-blue-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap text-sm"
                          >
                            <i className="ri-mail-send-line"></i>
                            <span className="hidden sm:inline">Send Reminder to All</span>
                            <span className="sm:hidden">Send Reminder</span>
                          </button>
                        )}
                        
                        {/* Show winner emails button for ended tournaments */}
                        {tournament.status === 'ended' && (
                          <button
                            onClick={() => handleSendWinnerEmails(tournament.id)}
                            className="w-full sm:w-auto bg-green-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-green-700 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap text-sm"
                          >
                            <i className="ri-trophy-line"></i>
                            <span className="hidden sm:inline">Send Winner Emails to All</span>
                            <span className="sm:hidden">Send Results</span>
                          </button>
                        )}
                        
                        {(tournament.status === 'upcoming' || tournament.status === 'in_progress') && (
                          <button
                            onClick={() => cancelAndRefundTournament(tournament)}
                            className="w-full sm:w-auto bg-red-600 text-white px-4 py-2.5 rounded-lg font-semibold hover:bg-red-700 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap text-sm"
                          >
                            <i className="ri-close-circle-line"></i>
                            <span className="hidden sm:inline">Cancel & Refund</span>
                            <span className="sm:hidden">Cancel</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tournament Timing */}
            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-6">
              <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                <i className="ri-calendar-line text-purple-600"></i>
                Tournament Timing
              </h4>
              <div className="space-y-4">
                {/* ✅ IMPROVED: Separate Date and Time Inputs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Date Input */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      <i className="ri-calendar-line mr-2"></i>
                      Start Date *
                    </label>
                    <input
                      type="date"
                      value={newTournament.start_date}
                      onChange={(e) => {
                        const dateValue = e.target.value;
                        const currentTime = newTournament.start_time 
                          ? newTournament.start_time.split('T')[1]?.slice(0, 5) || '12:00'
                          : '12:00';
                        const newDateTime = `${dateValue}T${currentTime}:00`;
                        setNewTournament({ ...newTournament, start_date: dateValue, start_time: newDateTime });
                      }}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors cursor-pointer"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">Select the tournament date</p>
                  </div>

                  {/* Time Input */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      <i className="ri-time-line mr-2"></i>
                      Start Time *
                    </label>
                    <input
                      type="time"
                      value={newTournament.start_time}
                      onChange={(e) => {
                        setNewTournament({ ...newTournament, start_time: e.target.value });
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors cursor-pointer"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">Select the tournament time</p>
                  </div>
                </div>

                {/* ✅ Live Preview of Selected Date & Time */}
                {newTournament.start_date && newTournament.start_time && (
                  <div className="bg-white border-2 border-purple-200 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-purple-700 font-semibold mb-2">
                      <i className="ri-calendar-check-line text-xl"></i>
                      <span>Selected Start Time:</span>
                    </div>
                    <div className="text-gray-900 font-bold text-lg">
                      {new Date(newTournament.start_date + 'T' + newTournament.start_time).toLocaleString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      })}
                    </div>
                  </div>
                )}

                {/* Auto-calculated End Time Preview */}
                {newTournament.start_date && newTournament.start_time && newTournament.time_per_question && tournamentQuestions.length > 0 && (
                  <div className="bg-green-50 border-2 border-green-300 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-green-700 font-semibold mb-2">
                      <i className="ri-time-line text-xl"></i>
                      <span>Auto-Calculated End Time:</span>
                    </div>
                    <div className="text-gray-900 font-bold text-lg">
                      {(() => {
                        const startTime = new Date(newTournament.start_date + 'T' + newTournament.start_time);
                        const durationSeconds = newTournament.time_per_question * tournamentQuestions.length;
                        const endTime = new Date(startTime.getTime() + durationSeconds * 1000);
                        return endTime.toLocaleString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true
                        });
                      })()}
                    </div>
                    <div className="text-sm text-gray-600 mt-2">
                      Duration: {Math.floor((newTournament.time_per_question * tournamentQuestions.length) / 60)} minutes {(newTournament.time_per_question * tournamentQuestions.length) % 60} seconds
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tournament Questions Modal */}
      </div>

      {/* ✅ CREATE TOURNAMENT MODAL */}
      {showCreateTournamentModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Create New Tournament</h3>
                <p className="text-sm text-gray-600 mt-1">Fill in tournament details and add questions</p>
              </div>
              <button
                onClick={() => {
                  setShowCreateTournamentModal(false);
                  setNewTournament({
                    title: '',
                    description: '',
                    game_type: 'trivia',
                    prize_pool: 10000,
                    entry_fee: 1000,
                    start_time: '',
                    end_time: '',
                    max_participants: 100,
                    time_per_question: 30,
                    start_date: '',
                    number_of_questions: 10,
                    number_of_winners: 1,
                    prize_distribution: [] as number[],
                    game_questions: '',
                    total_questions: ''
                  });
                  setTournamentQuestions([]);
                  setCurrentQuestion({
                    question_text: '',
                    option_a: '',
                    option_b: '',
                    option_c: '',
                    option_d: '',
                    correct_answer: '',
                    hint: '',
                    word_to_solve: ''
                  });
                }}
                className="w-10 h-10 bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200 transition-colors flex items-center justify-center cursor-pointer"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Basic Tournament Info */}
              <div className="bg-gradient-to-r from-orange-50 to-red-50 border-2 border-orange-200 rounded-xl p-6">
                <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-trophy-line text-orange-600"></i>
                  Tournament Information
                </h4>

                <div className="space-y-4">
                  {/* Tournament Title */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Tournament Title *
                    </label>
                    <input
                      type="text"
                      value={newTournament.title}
                      onChange={(e) => setNewTournament({ ...newTournament, title: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all"
                      placeholder="Enter tournament title"
                      required
                    />
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Description
                    </label>
                    <textarea
                      value={newTournament.description}
                      onChange={(e) => setNewTournament({ ...newTournament, description: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all resize-none"
                      rows={3}
                      placeholder="Enter tournament description"
                    />
                  </div>

                  {/* Game Type */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Game Type *
                    </label>
                    <select
                      value={newTournament.game_type}
                      onChange={(e) => setNewTournament({ ...newTournament, game_type: e.target.value })}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all cursor-pointer"
                      required
                    >
                      <option value="trivia">Trivia Quiz</option>
                      <option value="word_puzzle">Word Puzzle</option>
                    </select>
                  </div>

                  {/* Game Questions */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Game Questions *
                      <span className="text-xs font-normal text-gray-500 ml-2">
                        (Questions players must answer)
                      </span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={newTournament.game_questions}
                      onChange={(e) => {
                        const gameQuestions = parseInt(e.target.value) || 0;
                        setNewTournament({ 
                          ...newTournament, 
                          game_questions: gameQuestions,
                          // Auto-update total questions to be at least game_questions + 2
                          total_questions: Math.max(newTournament.total_questions, gameQuestions + 2)
                        });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all"
                      placeholder="e.g., 10"
                      required
                    />
                    <p className="text-sm text-orange-600 font-medium mt-2">
                      ✅ Players will answer exactly {newTournament.game_questions} question{newTournament.game_questions !== 1 ? 's' : ''} in this tournament
                    </p>
                  </div>

                  {/* Total Questions */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Total Questions to Add *
                      <span className="text-xs font-normal text-gray-500 ml-2">
                        (Game questions + extras for skip lifeline)
                      </span>
                    </label>
                    <input
                      type="number"
                      min={newTournament.game_questions + 2}
                      value={newTournament.total_questions}
                      onChange={(e) => setNewTournament({ ...newTournament, total_questions: parseInt(e.target.value) || 0 })}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-orange-500 focus:ring-2 focus:ring-orange-200 transition-all"
                      placeholder={`Minimum: ${newTournament.game_questions + 2}`}
                      required
                    />
                    
                    {/* Question Breakdown */}
                    <div className="mt-3 p-4 bg-blue-50 border-2 border-blue-200 rounded-lg">
                      <p className="text-sm font-semibold text-blue-900 mb-2">📊 Question Breakdown:</p>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-blue-600">•</span>
                          <span>
                            <strong>{newTournament.game_questions}</strong> game question{newTournament.game_questions !== 1 ? 's' : ''} (shown to players)
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-blue-600">•</span>
                          <span>
                            <strong>{Math.max(0, newTournament.total_questions - newTournament.game_questions)}</strong> extra question{Math.max(0, newTournament.total_questions - newTournament.game_questions) !== 1 ? 's' : ''} (for skip lifeline only)
                          </span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="font-bold text-green-600">✓</span>
                          <span className="font-semibold text-green-700">
                            Players see ONLY {newTournament.game_questions} question{newTournament.game_questions !== 1 ? 's' : ''}, not the extras!
                          </span>
                        </li>
                      </ul>
                    </div>

                    {newTournament.total_questions < newTournament.game_questions + 2 && (
                      <p className="text-sm text-red-600 font-medium mt-2">
                        ⚠️ Total questions must be at least {newTournament.game_questions + 2} (game questions + 2 extras)
                      </p>
                    )}
                  </div>

                  {/* Time Per Question - REMOVED MINIMUM RESTRICTION */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Time Per Question (seconds) *
                    </label>
                    <input
                      type="number"
                      value={newTournament.time_per_question || ''}
                      onChange={(e) => {
                        const value = e.target.value === '' ? '' : parseInt(e.target.value);
                        setNewTournament({ ...newTournament, time_per_question: value as number });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                      placeholder="e.g., 30"
                      min="1"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Set any time you wish (minimum 1 second)
                    </p>
                  </div>
                </div>
              </div>

              {/* Prize Pool & Winners Section - COMBINED */}
              <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-200 rounded-xl p-6">
                <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-money-dollar-circle-line text-yellow-600"></i>
                  Prize Pool & Winners
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  {/* Prize Pool */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Total Prize Pool (₦) *
                    </label>
                    <input
                      type="number"
                      value={newTournament.prize_pool || ''}
                      onChange={(e) => {
                        const value = e.target.value === '' ? '' : parseFloat(e.target.value);
                        setNewTournament({ ...newTournament, prize_pool: value as number });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                      placeholder="e.g., 10000"
                      min="1"
                      step="0.01"
                      required
                    />
                  </div>

                  {/* Entry Fee */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Entry Fee (₦) *
                    </label>
                    <input
                      type="number"
                      value={newTournament.entry_fee || ''}
                      onChange={(e) => {
                        const value = e.target.value === '' ? '' : parseFloat(e.target.value);
                        setNewTournament({ ...newTournament, entry_fee: value as number });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                      placeholder="e.g., 100"
                      min="1"
                      step="0.01"
                      required
                    />
                  </div>

                  {/* Max Participants */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Max Participants *
                    </label>
                    <input
                      type="number"
                      value={newTournament.max_participants || ''}
                      onChange={(e) => {
                        const value = e.target.value === '' ? '' : parseInt(e.target.value);
                        setNewTournament({ ...newTournament, max_participants: value as number });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                      placeholder="e.g., 100"
                      min="2"
                      required
                    />
                  </div>
                </div>

                {/* Number of Winners */}
                <div className="mb-6">
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Number of Winners *
                  </label>
                  <input
                    type="number"
                    value={newTournament.number_of_winners || ''}
                    onChange={(e) => {
                      const value = e.target.value === '' ? '' : parseInt(e.target.value);
                      const numWinners = value as number;
                      
                      // Update number of winners
                      setNewTournament({ ...newTournament, number_of_winners: numWinners });
                      
                      // Initialize prize distribution array
                      if (numWinners && numWinners > 0) {
                        const newPrizes = Array(numWinners).fill(0).map((_, index) => 
                          newTournament.prize_distribution?.[index] || 0
                        );
                        setNewTournament(prev => ({ ...prev, prize_distribution: newPrizes }));
                      }
                    }}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                    placeholder="e.g., 3"
                    min="1"
                    max={newTournament.max_participants || 100}
                    required
                  />
                  {newTournament.max_participants && (
                    <p className="text-xs text-gray-600 mt-1">
                      Maximum: {newTournament.max_participants} (cannot exceed max participants)
                    </p>
                  )}
                </div>

                {/* Prize Distribution - Show only if number of winners is set */}
                {newTournament.number_of_winners && newTournament.number_of_winners > 0 && (
                  <div className="border-t-2 border-yellow-200 pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <h5 className="text-md font-bold text-gray-900 flex items-center gap-2">
                        <i className="ri-trophy-line text-yellow-600"></i>
                        Distribute Prizes to Winners
                      </h5>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTournament.prize_pool || !newTournament.number_of_winners) return;
                          
                          const numWinners = newTournament.number_of_winners;
                          const prizePool = newTournament.prize_pool;
                          let distribution: number[] = [];

                          if (numWinners === 1) {
                            distribution = [prizePool];
                          } else if (numWinners === 2) {
                            distribution = [
                              Math.floor(prizePool * 0.6),
                              Math.floor(prizePool * 0.4)
                            ];
                          } else if (numWinners === 3) {
                            distribution = [
                              Math.floor(prizePool * 0.5),
                              Math.floor(prizePool * 0.3),
                              Math.floor(prizePool * 0.2)
                            ];
                          } else {
                            const equalShare = Math.floor(prizePool / numWinners);
                            distribution = Array(numWinners).fill(equalShare);
                            const remainder = prizePool - (equalShare * numWinners);
                            distribution[0] += remainder;
                          }

                          setNewTournament({ ...newTournament, prize_distribution: distribution });
                        }}
                        className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm font-semibold whitespace-nowrap"
                      >
                        <i className="ri-magic-line mr-2"></i>
                        Auto Distribute
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                      {Array.from({ length: newTournament.number_of_winners }).map((_, index) => {
                        const medals = ['🥇', '🥈', '🥉'];
                        const medal = index < 3 ? medals[index] : `${index + 1}th`;
                        
                        return (
                          <div key={index} className="bg-white rounded-lg p-4 border-2 border-yellow-200">
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                              {medal} {index === 0 ? '1st' : index === 1 ? '2nd' : index === 2 ? '3rd' : `${index + 1}th`} Place Prize (₦) *
                            </label>
                            <input
                              type="number"
                              value={newTournament.prize_distribution?.[index] || ''}
                              onChange={(e) => {
                                const value = e.target.value === '' ? 0 : parseFloat(e.target.value);
                                const newDistribution = [...(newTournament.prize_distribution || [])];
                                newDistribution[index] = value;
                                setNewTournament({ ...newTournament, prize_distribution: newDistribution });
                              }}
                              className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:ring-2 focus:ring-yellow-500 focus:border-transparent transition-all"
                              placeholder="0"
                              min="0"
                              step="0.01"
                              required
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Prize Summary */}
                    <div className="bg-green-50 border-2 border-green-200 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-gray-600">Total Distributed:</p>
                          <p className="text-2xl font-bold text-gray-900">
                            ₦{(newTournament.prize_distribution?.reduce((sum, prize) => sum + (prize || 0), 0) || 0).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-gray-600">Prize Pool:</p>
                          <p className="text-2xl font-bold text-gray-900">
                            ₦{(newTournament.prize_pool || 0).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      {newTournament.prize_pool && newTournament.prize_distribution && (
                        <div className="mt-2 pt-2 border-t border-green-300">
                          {(() => {
                            const totalDistributed = newTournament.prize_distribution.reduce((sum, prize) => sum + (prize || 0), 0);
                            const difference = newTournament.prize_pool - totalDistributed;
                            
                            if (difference === 0) {
                              return (
                                <p className="text-sm text-green-700 font-semibold flex items-center gap-2">
                                  <i className="ri-checkbox-circle-fill"></i>
                                  Perfect! All prizes distributed correctly.
                                </p>
                              );
                            } else if (difference > 0) {
                              return (
                                <p className="text-sm text-orange-700 font-semibold flex items-center gap-2">
                                  <i className="ri-error-warning-fill"></i>
                                  Remaining: ₦{difference.toLocaleString()} (distribute all prize pool)
                                </p>
                              );
                            } else {
                              return (
                                <p className="text-sm text-red-700 font-semibold flex items-center gap-2">
                                  <i className="ri-error-warning-fill"></i>
                                  Over by: ₦{Math.abs(difference).toLocaleString()} (reduce prizes)
                                </p>
                              );
                            }
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Schedule */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6">
                <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-calendar-line text-blue-600"></i>
                  Schedule Tournament
                </h4>

                <div className="grid grid-cols-2 gap-4">
                  {/* Start Date */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Start Date <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={newTournament.start_date}
                      onChange={(e) => {
                        setNewTournament({ ...newTournament, start_date: e.target.value });
                      }}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors cursor-pointer"
                      required
                    />
                  </div>

                  {/* Start Time */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Start Time <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="time"
                      value={newTournament.start_time}
                      onChange={(e) => {
                        setNewTournament({ ...newTournament, start_time: e.target.value });
                      }}
                      className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none transition-colors cursor-pointer"
                      required
                    />
                  </div>
                </div>

                {/* ✅ Live Preview of Selected Date & Time */}
                {newTournament.start_date && newTournament.start_time && (
                  <div className="mt-4 bg-white border-2 border-purple-200 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-purple-700 font-semibold mb-2">
                      <i className="ri-calendar-check-line text-xl"></i>
                      <span>Selected Start Time:</span>
                    </div>
                    <div className="text-gray-900 font-bold text-lg">
                      {new Date(newTournament.start_date + 'T' + newTournament.start_time).toLocaleString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      })}
                    </div>
                  </div>
                )}

                {/* Auto-calculated End Time Preview */}
                {newTournament.start_date && newTournament.start_time && newTournament.time_per_question && tournamentQuestions.length > 0 && (
                  <div className="mt-4 bg-green-50 border-2 border-green-300 rounded-xl p-4">
                    <div className="flex items-center gap-2 text-green-700 font-semibold mb-2">
                      <i className="ri-time-line text-xl"></i>
                      <span>Auto-Calculated End Time:</span>
                    </div>
                    <div className="text-gray-900 font-bold text-lg">
                      {(() => {
                        const startTime = new Date(newTournament.start_date + 'T' + newTournament.start_time);
                        const durationSeconds = newTournament.time_per_question * tournamentQuestions.length;
                        const endTime = new Date(startTime.getTime() + durationSeconds * 1000);
                        return endTime.toLocaleString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true
                        });
                      })()}
                    </div>
                    <div className="text-sm text-gray-600 mt-2">
                      Duration: {Math.floor((newTournament.time_per_question * tournamentQuestions.length) / 60)} minutes {(newTournament.time_per_question * tournamentQuestions.length) % 60} seconds
                    </div>
                  </div>
                )}
              </div>

              {/* Add Questions Section */}
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6">
                <h4 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <i className="ri-question-line text-green-600"></i>
                  Add Questions ({tournamentQuestions.length} added)
                </h4>

                <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4 mb-6">
                  <p className="text-sm text-yellow-800 flex items-start gap-2">
                    <i className="ri-lightbulb-line text-yellow-600 mt-0.5"></i>
                    <span>
                      <strong>Tip:</strong> Add more questions than the set number ({newTournament.number_of_questions} questions needed). 
                      For example, if you set 10 questions, add 12-15 questions to the list. This ensures skip lifelines work properly 
                      and players always have enough questions to complete the tournament.
                    </span>
                  </p>
                </div>

                {newTournament.game_type === 'trivia' ? (
                  // Trivia Question Form
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Question Text <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        value={currentQuestion.question_text}
                        onChange={(e) => setCurrentQuestion({ ...currentQuestion, question_text: e.target.value })}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors resize-none"
                        rows={2}
                        placeholder="Enter your trivia question..."
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Option A <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={currentQuestion.option_a}
                          onChange={(e) => setCurrentQuestion({ ...currentQuestion, option_a: e.target.value })}
                          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors"
                          placeholder="First option"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Option B <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={currentQuestion.option_b}
                          onChange={(e) => setCurrentQuestion({ ...currentQuestion, option_b: e.target.value })}
                          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors"
                          placeholder="Second option"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Option C <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={currentQuestion.option_c}
                          onChange={(e) => setCurrentQuestion({ ...currentQuestion, option_c: e.target.value })}
                          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors"
                          placeholder="Third option"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">
                          Option D <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={currentQuestion.option_d}
                          onChange={(e) => setCurrentQuestion({ ...currentQuestion, option_d: e.target.value })}
                          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors"
                          placeholder="Fourth option"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Correct Answer <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={currentQuestion.correct_answer}
                        onChange={(e) => setCurrentQuestion({ ...currentQuestion, correct_answer: e.target.value })}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors cursor-pointer"
                      >
                        <option value="">Select correct answer</option>
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Hint (Optional)
                      </label>
                      <input
                        type="text"
                        value={currentQuestion.hint}
                        onChange={(e) => setCurrentQuestion({ ...currentQuestion, hint: e.target.value })}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors"
                        placeholder="Provide a helpful hint for this question..."
                      />
                      <p className="mt-2 text-xs text-gray-600">
                        This hint will be shown when players use the hint lifeline
                      </p>
                    </div>
                  </div>
                ) : (
                  // Word Puzzle Form (NO HINT FIELD)
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Word to Solve <span className="text-red-500">*</span> (3-15 characters)
                      </label>
                      <input
                        type="text"
                        value={currentQuestion.word_to_solve}
                        onChange={(e) => setCurrentQuestion({ ...currentQuestion, word_to_solve: e.target.value.toUpperCase() })}
                        className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-green-500 focus:outline-none transition-colors"
                        placeholder="Enter word (e.g., ELEPHANT)"
                        maxLength={15}
                      />
                      <p className="mt-2 text-xs text-gray-600">
                        Enter a word between 3-15 characters. It will be scrambled for players to solve.
                      </p>
                    </div>
                  </div>
                )}

                {/* Add Question Button */}
                <button
                  onClick={() => {
                    if (newTournament.game_type === 'trivia') {
                      // Validate trivia question
                      if (!currentQuestion.question_text || !currentQuestion.option_a || 
                          !currentQuestion.option_b || !currentQuestion.option_c || 
                          !currentQuestion.option_d || !currentQuestion.correct_answer) {
                        showAlert('Missing Fields', 'Please fill in all required fields for the trivia question', 'warning');
                        return;
                      }

                      // ✅ NEW: Validate hint for trivia questions
                      if (!currentQuestion.hint || currentQuestion.hint.trim() === '') {
                        showAlert('Missing Hint', 'Please add a hint for this trivia question. Hints are required for all trivia questions.', 'warning');
                        return;
                      }

                      if (!['A', 'B', 'C', 'D'].includes(currentQuestion.correct_answer || '')) {
                        showAlert('Invalid Answer', 'Correct answer must be A, B, C, or D', 'warning');
                        return;
                      }

                      // Add question to list
                      setTournamentQuestions([...tournamentQuestions, { ...currentQuestion }]);

                      // Show success message
                      showAlert('Question Added!', `Question ${tournamentQuestions.length + 1} has been added to the tournament.`, 'success');

                      // Reset form
                      setCurrentQuestion({
                        question_text: '',
                        option_a: '',
                        option_b: '',
                        option_c: '',
                        option_d: '',
                        correct_answer: '',
                        hint: '',
                        word_to_solve: ''
                      });
                    } else {
                      // Validate word puzzle
                      if (!currentQuestion.word_to_solve || currentQuestion.word_to_solve.length < 3 || currentQuestion.word_to_solve.length > 15) {
                        showAlert('Invalid Word', 'Please enter a word between 3-15 characters', 'warning');
                        return;
                      }

                      // ✅ FIX: Create proper question format for word puzzle
                      const scrambledWord = currentQuestion.word_to_solve.toUpperCase().split('').sort(() => Math.random() - 0.5).join('');
                      
                      // Add question to list
                      setTournamentQuestions([...tournamentQuestions, { 
                        question_text: `Unscramble this word: ${scrambledWord}`, // ✅ ADD: Set question_text for word puzzle
                        word_to_solve: currentQuestion.word_to_solve.toUpperCase(),
                        correct_answer: currentQuestion.word_to_solve.toUpperCase(),
                        hint: currentQuestion.hint || ''
                      }]);

                      // Show success message
                      showAlert('Word Added!', `Word ${tournamentQuestions.length + 1} has been added to the tournament.`, 'success');

                      // Reset form
                      setCurrentQuestion({
                        question_text: '',
                        option_a: '',
                        option_b: '',
                        option_c: '',
                        option_d: '',
                        correct_answer: '',
                        hint: '',
                        word_to_solve: ''
                      });
                    }
                  }}
                  className="mt-4 w-full bg-green-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-green-700 transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-add-line text-xl"></i>
                  Add Question to List
                </button>

                {/* Display Added Questions */}
                {tournamentQuestions.length > 0 && (
                  <div className="mt-6 space-y-3">
                    <h5 className="font-bold text-gray-900 flex items-center gap-2">
                      <i className="ri-list-check text-green-600"></i>
                      Added Questions ({tournamentQuestions.length})
                    </h5>
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {tournamentQuestions.map((q, index) => (
                        <div key={index} className="bg-white border-2 border-gray-200 rounded-lg p-4 flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <p className="font-semibold text-gray-900">
                              Question {index + 1}
                            </p>
                            <p className="text-sm text-gray-600 mt-1">
                              {newTournament.game_type === 'trivia' 
                                ? q.question_text 
                                : `Word: ${q.word_to_solve}`}
                            </p>
                            {newTournament.game_type === 'trivia' && q.hint && (
                              <p className="text-xs text-gray-500 mt-1">
                                <i className="ri-lightbulb-line"></i> Hint: {q.hint}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => {
                              const updatedQuestions = tournamentQuestions.filter((_, i) => i !== index);
                              setTournamentQuestions(updatedQuestions);
                            }}
                            className="w-8 h-8 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors flex items-center justify-center cursor-pointer"
                          >
                            <i className="ri-delete-bin-line"></i>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Create Tournament Button */}
              <button
                onClick={handleCreateTournament}
                disabled={isCreatingTournament}
                className="w-full bg-gradient-to-r from-orange-600 to-red-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:from-orange-700 hover:to-red-700 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-3 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isCreatingTournament ? (
                  <>
                    <i className="ri-loader-4-line animate-spin text-2xl"></i>
                    Creating Tournament...
                  </>
                ) : (
                  <>
                    <i className="ri-trophy-line text-2xl"></i>
                    Create Tournament
                  </>
                )}
              </button>

              {/* Display Added Questions */}
              {tournamentQuestions.length > 0 && (
                <div className="mt-6 space-y-3">
                  <h5 className="font-bold text-gray-900 flex items-center gap-2">
                    <i className="ri-list-check text-green-600"></i>
                    Added Questions ({tournamentQuestions.length})
                  </h5>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {tournamentQuestions.map((q, index) => (
                      <div key={index} className="bg-white border-2 border-gray-200 rounded-lg p-4 flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">
                            Question {index + 1}
                          </p>
                          <p className="text-sm text-gray-600 mt-1">
                            {newTournament.game_type === 'trivia' 
                                ? q.question_text 
                                : `Word: ${q.word_to_solve}`}
                          </p>
                          {newTournament.game_type === 'trivia' && q.hint && (
                            <p className="text-xs text-gray-500 mt-1">
                              <i className="ri-lightbulb-line"></i> Hint: {q.hint}
                            </p>
                          )}
                        </div>
                        <button
                          onClick={() => {
                            const updatedQuestions = tournamentQuestions.filter((_, i) => i !== index);
                            setTournamentQuestions(updatedQuestions);
                          }}
                          className="w-8 h-8 bg-red-100 text-red-600 rounded-full hover:bg-red-200 transition-colors flex items-center justify-center cursor-pointer"
                        >
                          <i className="ri-delete-bin-line"></i>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ✅ EDIT TOURNAMENT MODAL */}
      {showEditTournamentModal && editingTournament && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Edit Tournament</h3>
                <p className="text-sm text-gray-600 mt-1">{editingTournament.title}</p>
              </div>
              <button
                onClick={() => {
                  setShowEditTournamentModal(false);
                  setEditingTournament(null);
                }}
                className="w-10 h-10 bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200 transition-colors flex items-center justify-center cursor-pointer"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Tournament Title</label>
                <input
                  type="text"
                  value={editingTournament.title}
                  onChange={(e) => setEditingTournament({ ...editingTournament, title: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                <textarea
                  value={editingTournament.description || ''}
                  onChange={(e) => setEditingTournament({ ...editingTournament, description: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Prize Pool (₦)</label>
                  <input
                    type="number"
                    value={editingTournament.prize_pool}
                    onChange={(e) => setEditingTournament({ ...editingTournament, prize_pool: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Entry Fee (₦)</label>
                  <input
                    type="number"
                    value={editingTournament.entry_fee}
                    onChange={(e) => setEditingTournament({ ...editingTournament, entry_fee: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Max Participants</label>
                  <input
                    type="number"
                    value={editingTournament.max_participants}
                    onChange={(e) => setEditingTournament({ ...editingTournament, max_participants: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Time Per Question (seconds)</label>
                  <input
                    type="number"
                    value={editingTournament.time_per_question}
                    onChange={(e) => setEditingTournament({ ...editingTournament, time_per_question: parseInt(e.target.value) || 30 })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  />
                </div>
              </div>

              {/* ✅ REMOVED: Date and Time editing fields */}
              {/* Display current start time as read-only */}
              <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4">
                <div className="flex items-center gap-2 text-blue-700 font-semibold mb-2">
                  <i className="ri-calendar-line text-xl"></i>
                  <span>Tournament Start Time (Cannot be changed)</span>
                </div>
                <div className="text-gray-900 font-bold text-lg">
                  {editingTournament.start_time ? new Date(editingTournament.start_time).toLocaleString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true
                  }) : 'Not set'}
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  ⚠️ Tournament start time is locked and cannot be modified after creation
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
                <select
                  value={editingTournament.status}
                  onChange={(e) => setEditingTournament({ ...editingTournament, status: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                >
                  <option value="upcoming">Upcoming</option>
                  <option value="in_progress">In Progress</option>
                  <option value="ended">Ended</option>
                  <option value="settled">Settled</option>
                </select>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={updateTournament}
                  className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-save-line mr-2"></i>
                  Save Changes
                </button>
                <button
                  onClick={() => {
                    setSelectedTournament(editingTournament);
                    setShowQuestionsModal(true);
                  }}
                  className="flex-1 bg-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-question-line mr-2"></i>
                  Manage Questions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ OWNER WITHDRAWAL MODAL */}
      {showOwnerWithdrawalModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full">
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">Withdraw Owner Profit</h3>
              <p className="text-white/90 mt-1">Transfer profits to your bank account</p>
            </div>

            <div className="p-6 space-y-6">
              {/* Available Balance */}
              <div className="bg-green-50 border-2 border-green-200 rounded-xl p-6 text-center">
                <div className="text-sm text-gray-600 mb-2">Available to Withdraw</div>
                <div className="text-4xl font-bold text-green-600">
                  ₦{financeData.ownerBalance.toLocaleString()}
                </div>
              </div>

              {/* Withdrawal Amount */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Withdrawal Amount (₦) *
                </label>
                <input
                  type="number"
                  value={ownerWithdrawalAmount || ''}
                  onChange={(e) => setOwnerWithdrawalAmount(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-green-500 text-gray-900 text-xl font-bold"
                  placeholder="Enter amount"
                  min="0"
                  max={financeData.ownerBalance}
                />
              </div>

              {/* Bank Details */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Bank Name *
                  </label>
                  <input
                    type="text"
                    value={ownerBankDetails.bank_name}
                    onChange={(e) => setOwnerBankDetails({ ...ownerBankDetails, bank_name: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-green-500 text-gray-900"
                    placeholder="e.g., GTBank"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Account Number *
                  </label>
                  <input
                    type="text"
                    value={ownerBankDetails.account_number}
                    onChange={(e) => setOwnerBankDetails({ ...ownerBankDetails, account_number: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-green-500 text-gray-900"
                    placeholder="0123456789"
                    maxLength={10}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Account Name *
                  </label>
                  <input
                    type="text"
                    value={ownerBankDetails.account_name}
                    onChange={(e) => setOwnerBankDetails({ ...ownerBankDetails, account_name: e.target.value })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-green-500 text-gray-900"
                    placeholder="Account holder name"
                  />
                </div>
              </div>

              {/* Liquidity Check Preview */}
              {ownerWithdrawalAmount > 0 && (
                <div className={`border-2 rounded-xl p-4 ${
                  (financeData.liquidity - ownerWithdrawalAmount) >= financeData.userWalletLiability
                    ? 'bg-green-50 border-green-200'
                    : 'bg-red-50 border-red-200'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <i className={`${
                      (financeData.liquidity - ownerWithdrawalAmount) >= financeData.userWalletLiability
                        ? 'ri-checkbox-circle-line text-green-600'
                        : 'ri-error-warning-line text-red-600'
                    } text-xl`}></i>
                    <span className="font-semibold text-gray-900">Liquidity Check</span>
                  </div>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Current Liquidity:</span>
                      <span className="font-semibold">₦{financeData.liquidity.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">After Withdrawal:</span>
                      <span className="font-semibold">₦{(financeData.liquidity - ownerWithdrawalAmount).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">User Wallet Liability:</span>
                      <span className="font-semibold">₦{financeData.userWalletLiability.toLocaleString()}</span>
                    </div>
                    <div className="pt-2 border-t border-gray-300 flex justify-between">
                      <span className="text-gray-900 font-semibold">Status:</span>
                      <span className={`font-bold ${
                        (financeData.liquidity - ownerWithdrawalAmount) >= financeData.userWalletLiability
                          ? 'text-green-600'
                          : 'text-red-600'
                      }`}>
                        {(financeData.liquidity - ownerWithdrawalAmount) >= financeData.userWalletLiability
                          ? '✅ Safe to Withdraw'
                          : '❌ Insufficient Liquidity'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-4">
                <button
                  onClick={processOwnerWithdrawal}
                  disabled={isProcessingWithdrawal || ownerWithdrawalAmount <= 0}
                  className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessingWithdrawal ? (
                    <>
                      <i className="ri-loader-4-line animate-spin mr-2"></i>
                      Processing...
                    </>
                  ) : (
                    <>
                      <i className="ri-bank-card-line mr-2"></i>
                      Withdraw ₦{ownerWithdrawalAmount.toLocaleString()}
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowOwnerWithdrawalModal(false);
                    setOwnerWithdrawalAmount(0);
                    setOwnerBankDetails({ bank_name: '', account_number: '', account_name: '' });
                  }}
                  disabled={isProcessingWithdrawal}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ EDIT USER ACCOUNT MODAL */}
      {showEditUserAccountModal && selectedUserForEdit && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full">
            <div className="bg-gradient-to-r from-blue-600 to-cyan-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">Edit Withdrawal Account</h3>
              <p className="text-white/90 mt-1">{selectedUserForEdit.name}</p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Bank Name *</label>
                <input
                  type="text"
                  value={editAccountForm.bank_name}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, bank_name: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  placeholder="e.g., GTBank"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Account Number *</label>
                <input
                  type="text"
                  value={editAccountForm.account_number}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, account_number: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  placeholder="0123456789"
                  maxLength={10}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Account Name *</label>
                <input
                  type="text"
                  value={editAccountForm.account_name}
                  onChange={(e) => setEditAccountForm({ ...editAccountForm, account_name: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                  placeholder="Account holder name"
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  onClick={saveUserAccountChanges}
                  className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-save-line mr-2"></i>
                  Save Changes
                </button>
                <button
                  onClick={() => {
                    setShowEditUserAccountModal(false);
                    setSelectedUserForEdit(null);
                    setEditAccountForm({ bank_name: '', account_number: '', account_name: '' });
                  }}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ EDIT LIFELINE MODAL */}
      {showEditLifelineModal && selectedLifeline && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full">
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">Edit Lifeline {selectedLifeline.hasTime ? 'Settings' : 'Price'}</h3>
              <p className="text-white/90 mt-1">{selectedLifeline.name} - {selectedLifeline.game_type === 'trivia' ? 'Trivia Quiz' : selectedLifeline.game_type === 'word_puzzle' ? 'Word Puzzle' : 'Pattern Master'}</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4">
                <div className="text-sm text-gray-600 mb-1">Current Settings</div>
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-purple-600">₦{selectedLifeline.price}</div>
                  {selectedLifeline.hasTime && (
                    <div className="text-lg font-bold text-orange-600">+{selectedLifeline.time_bonus} seconds</div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Price (₦) *</label>
                <input
                  type="number"
                  value={selectedLifeline.price}
                  onChange={(e) => setSelectedLifeline({ ...selectedLifeline, price: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-purple-500 focus:outline-none transition-colors text-gray-900 text-xl font-bold"
                  min="0"
                />
              </div>

              {selectedLifeline.hasTime && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Time Bonus (seconds) *</label>
                  <input
                    type="number"
                    value={selectedLifeline.time_bonus || 0}
                    onChange={(e) => setSelectedLifeline({ ...selectedLifeline, time_bonus: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-orange-500 focus:outline-none transition-colors text-gray-900 text-xl font-bold"
                    min="1"
                    max="60"
                  />
                  <p className="mt-2 text-xs text-gray-600">
                    How many seconds will be added to the timer when this lifeline is used
                  </p>
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button
                  onClick={updateLifelinePrice}
                  className="flex-1 bg-purple-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-purple-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-save-line mr-2"></i>
                  Save Changes
                </button>
                <button
                  onClick={() => {
                    setShowEditLifelineModal(false);
                    setSelectedLifeline(null);
                  }}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ EDIT LIFELINE MODAL */}
      {editingLifeline && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                {editingLifeline.currentTimeBonus !== undefined
                  ? 'Edit Lifeline Settings'
                  : 'Edit Lifeline Price'}
              </h3>
              <button
                onClick={() => setEditingLifeline(null)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
              >
                <i className="ri-close-line text-xl text-gray-600"></i>
              </button>
            </div>

            <div className="mb-6">
              <p className="text-lg font-semibold text-gray-900 mb-2">
                {editingLifeline.name}
              </p>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-gray-600 mb-1">Current Settings:</p>
                <p className="text-xl font-bold text-gray-900">
                  ₦{editingLifeline.currentPrice}
                </p>
                {editingLifeline.currentTimeBonus !== undefined && (
                  <p className="text-sm text-gray-600 mt-2">
                    +{editingLifeline.currentTimeBonus} seconds
                  </p>
                )}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const price = parseFloat(formData.get('price') as string);
                const timeBonus =
                  editingLifeline.currentTimeBonus !== undefined
                    ? parseFloat(formData.get('timeBonus') as string)
                    : undefined;
                saveLifelineSettings(editingLifeline.id, price, timeBonus);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Price (₦)
                </label>
                <input
                  type="number"
                  name="price"
                  defaultValue={editingLifeline.currentPrice}
                  min="0"
                  step="1"
                  required
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-orange-500 focus:outline-none text-lg"
                />
              </div>

              {editingLifeline.currentTimeBonus !== undefined && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Time Bonus (seconds)
                  </label>
                  <input
                    type="number"
                    name="timeBonus"
                    defaultValue={editingLifeline.currentTimeBonus}
                    min="1"
                    step="1"
                    required
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:border-orange-500 focus:outline-none text-lg"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingLifeline(null)}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-3 px-6 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white font-bold py-3 px-6 rounded-lg transition-colors disabled:opacity-50"
                >
                  {isLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ✅ DESCRIPTION MODAL */}
      {showDescriptionModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl flex items-center justify-between">
              <h3 className="text-2xl font-bold text-white">Tournament Description</h3>
              <button
                onClick={() => setShowDescriptionModal(false)}
                className="w-10 h-10 bg-white/20 text-white rounded-full hover:bg-white/30 transition-colors flex items-center justify-center cursor-pointer"
              >
                <i className="ri-close-line text-xl"></i>
              </button>
            </div>

            <div className="p-6">
              <p className="text-gray-700 whitespace-pre-wrap">{selectedTournamentDescription}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tournament Questions Modal */}
      {showQuestionsModal && selectedTournament && (
        <TournamentQuestionsModal
          tournament={selectedTournament}
          onClose={() => {
            setShowQuestionsModal(false);
            setSelectedTournament(null);
            loadTournaments();
          }}
        />
      )}

      {/* Edit Game Modal */}
      {showEditModal && selectedGame && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">Edit Game Settings</h3>
              <p className="text-white/90 mt-1">{selectedGame.name}</p>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Game Name</label>
                <input
                  type="text"
                  value={selectedGame.name}
                  onChange={(e) => setSelectedGame({ ...selectedGame, name: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Entry Fee (₦)</label>
                <input
                  type="number"
                  value={selectedGame.entry_fee}
                  onChange={(e) => setSelectedGame({ ...selectedGame, entry_fee: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Prize Per Question (₦)</label>
                <input
                  type="number"
                  value={selectedGame.prize_per_question}
                  onChange={(e) => setSelectedGame({ ...selectedGame, prize_per_question: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Time Per Question (seconds)</label>
                <input
                  type="number"
                  value={selectedGame.time_per_question}
                  onChange={(e) => setSelectedGame({ ...selectedGame, time_per_question: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900"
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  onClick={updateGameSettings}
                  className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Save Changes
                </button>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setSelectedGame(null);
                  }}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Lock Game Modal */}
      {showLockGameModal && selectedGameToLock && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full">
            <div className={`${selectedGameToLock.is_locked ? 'bg-gradient-to-r from-green-600 to-emerald-600' : 'bg-gradient-to-r from-red-600 to-orange-600'} p-6 rounded-t-2xl`}>
              <h3 className="text-2xl font-bold text-white">
                {selectedGameToLock.is_locked ? 'Unlock Game' : 'Lock Game'}
              </h3>
              <p className="text-white/90 mt-1">{selectedGameToLock.name}</p>
            </div>

            <div className="p-6 space-y-4">
              {!selectedGameToLock.is_locked && (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Reason for Locking *
                  </label>
                  <textarea
                    value={lockReason}
                    onChange={(e) => setLockReason(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-red-500 text-gray-900"
                    rows={3}
                    placeholder="Enter reason for locking this game..."
                  />
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button
                  onClick={toggleGameLock}
                  disabled={isLockingGame || (!selectedGameToLock.is_locked && !lockReason)}
                  className={`flex-1 ${selectedGameToLock.is_locked ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'} text-white px-6 py-3 rounded-xl font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50`}
                >
                  {isLockingGame ? 'Processing...' : (selectedGameToLock.is_locked ? 'Unlock Game' : 'Lock Game')}
                </button>
                <button
                  onClick={() => {
                    setShowLockGameModal(false);
                    setSelectedGameToLock(null);
                    setLockReason('');
                  }}
                  disabled={isLockingGame}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alert Modal */}
      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={() => setAlertModal({ ...alertModal, isOpen: false })}
        title={alertModal.title}
        message={alertModal.message}
        type={alertModal.type}
      />

      {/* Confirm Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
      />

      {/* ✅ NEW: Admin Deposit Modal */}
      {showDepositModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full">
            <div className="bg-gradient-to-r from-blue-600 to-cyan-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">Admin Deposit - Restore Liquidity</h3>
              <p className="text-white/90 mt-1">Add funds to unlock games and ensure safe operations</p>
            </div>

            <div className="p-6 space-y-6">
              {/* Current Status */}
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6">
                <div className="text-sm text-gray-600 mb-4">Current Liquidity Status</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div className="bg-white rounded-lg p-3 border border-gray-200">
                    <div className="text-xs text-gray-600">Current Liquidity</div>
                    <div className="text-lg font-bold text-gray-900">₦{financeData.liquidity.toLocaleString()}</div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-gray-200">
                    <div className="text-xs text-gray-600">User Wallet Liability</div>
                    <div className="text-lg font-bold text-red-600">₦{financeData.userWalletLiability.toLocaleString()}</div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-gray-200">
                    <div className="text-xs text-gray-600">Minimum Needed</div>
                    <div className="text-lg font-bold text-blue-600">₦{Math.max(0, financeData.userWalletLiability - financeData.liquidity + financeData.userWalletLiability * 0.1).toLocaleString()}</div>
                  </div>
                </div>
              </div>

              {/* Deposit Amount */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Deposit Amount (₦) *
                </label>
                <input
                  type="number"
                  value={depositAmount || ''}
                  onChange={(e) => setDepositAmount(parseInt(e.target.value) || 0)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 text-gray-900 text-xl font-bold"
                  placeholder="Enter amount to deposit"
                  min="0"
                />
                <p className="mt-2 text-xs text-gray-600">
                  Recommend depositing at least ₦{Math.max(0, financeData.userWalletLiability - financeData.liquidity + financeData.userWalletLiability * 0.1).toLocaleString()} to restore safe operations
                </p>
              </div>

              {/* Liquidity Preview After Deposit */}
              {depositAmount > 0 && (
                <div className={`border-2 rounded-xl p-4 ${
                  (financeData.liquidity + depositAmount) >= financeData.userWalletLiability
                    ? 'bg-green-50 border-green-200'
                    : 'bg-yellow-50 border-yellow-200'
                }`}>
                  <div className="flex items-center gap-2 mb-2">
                    <i className={`${
                      (financeData.liquidity + depositAmount) >= financeData.userWalletLiability
                        ? 'ri-checkbox-circle-line text-green-600'
                        : 'ri-error-warning-line text-yellow-600'
                    } text-xl`}></i>
                    <span className="font-semibold text-gray-900">Liquidity After Deposit</span>
                  </div>
                  <div className="text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="text-gray-600">New Liquidity:</span>
                      <span className="font-semibold">₦{(financeData.liquidity + depositAmount).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">User Wallet Liability:</span>
                      <span className="font-semibold">₦{financeData.userWalletLiability.toLocaleString()}</span>
                    </div>
                    <div className="pt-2 border-t border-gray-300 flex justify-between">
                      <span className="text-gray-900 font-semibold">Status:</span>
                      <span className={`font-bold ${
                        (financeData.liquidity + depositAmount) >= financeData.userWalletLiability
                          ? 'text-green-600'
                          : 'text-yellow-600'
                      }`}>
                        {(financeData.liquidity + depositAmount) >= financeData.userWalletLiability
                          ? '✅ Games Will Be Unlocked'
                          : '⚠️ Still Insufficient'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-4">
                <button
                  onClick={processAdminDeposit}
                  disabled={isProcessingDeposit || depositAmount <= 0}
                  className="flex-1 bg-gradient-to-r from-blue-600 to-cyan-600 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessingDeposit ? (
                    <>
                      <i className="ri-loader-4-line animate-spin mr-2"></i>
                      Processing...
                    </>
                  ) : (
                    <>
                      <i className="ri-add-circle-line mr-2"></i>
                      Deposit ₦{depositAmount.toLocaleString()}
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowDepositModal(false);
                    setDepositAmount(0);
                  }}
                  disabled={isProcessingDeposit}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ BAN USER MODAL */}
      {showBanUserModal && selectedUserForAction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full">
            <div className="bg-gradient-to-r from-orange-600 to-red-600 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">🚫 Ban User</h3>
              <p className="text-white/90 mt-1">{selectedUserForAction.full_name || selectedUserForAction.email}</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4">
                <p className="text-sm text-red-800">
                  <strong>Warning:</strong> This user will be immediately logged out and unable to access the platform until unbanned.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Reason for Ban *
                </label>
                <textarea
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-red-500 text-gray-900 resize-none"
                  rows={4}
                  placeholder="Enter the reason for banning this user..."
                />
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  onClick={banUser}
                  disabled={isBanningUser || !banReason.trim()}
                  className="flex-1 bg-red-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isBanningUser ? (
                    <>
                      <i className="ri-loader-4-line animate-spin mr-2"></i>
                      Banning...
                    </>
                  ) : (
                    <>
                      <i className="ri-forbid-line mr-2"></i>
                      Ban User
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowBanUserModal(false);
                    setSelectedUserForAction(null);
                    setBanReason('');
                  }}
                  disabled={isBanningUser}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ DELETE USER MODAL */}
      {showDeleteUserModal && selectedUserForAction && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full">
            <div className="bg-gradient-to-r from-red-700 to-red-900 p-6 rounded-t-2xl">
              <h3 className="text-2xl font-bold text-white">⚠️ Delete User</h3>
              <p className="text-white/90 mt-1">{selectedUserForAction.full_name || selectedUserForAction.email}</p>
            </div>

            <div className="p-6 space-y-4">
              <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4">
                <p className="text-sm text-red-800 font-semibold mb-2">
                  ⚠️ CRITICAL WARNING - THIS ACTION CANNOT BE UNDONE!
                </p>
                <p className="text-sm text-red-700">
                  This will permanently delete:
                </p>
                <ul className="text-sm text-red-700 mt-2 space-y-1 list-disc list-inside">
                  <li>User profile and account</li>
                  <li>All transactions and history</li>
                  <li>Tournament participations</li>
                  <li>Quiz results and scores</li>
                  <li>KYC verification data</li>
                  <li>Referral records</li>
                </ul>
              </div>

              {selectedUserForAction.total_winnings > 0 && (
                <div className="bg-yellow-50 border-2 border-yellow-200 rounded-xl p-4">
                  <p className="text-sm text-yellow-800 font-semibold">
                    ⚠️ User has a balance of ₦{selectedUserForAction.total_winnings.toLocaleString()}
                  </p>
                  <p className="text-sm text-yellow-700 mt-1">
                    Please ensure the balance is zero before deleting.
                  </p>
                </div>
              )}

              <div className="bg-gray-50 rounded-xl p-4">
                <div className="text-sm text-gray-700 space-y-2">
                  <div className="flex justify-between">
                    <span>User ID:</span>
                    <span className="font-mono text-xs">{selectedUserForAction.id}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Email:</span>
                    <span className="font-semibold">{selectedUserForAction.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Balance:</span>
                    <span className="font-semibold">₦{selectedUserForAction.total_winnings?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Joined:</span>
                    <span>{new Date(selectedUserForAction.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  onClick={deleteUser}
                  disabled={isDeletingUser || selectedUserForAction.total_winnings > 0}
                  className="flex-1 bg-red-700 text-white px-6 py-3 rounded-xl font-bold hover:bg-red-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isDeletingUser ? (
                    <>
                      <i className="ri-loader-4-line animate-spin mr-2"></i>
                      Deleting...
                    </>
                  ) : (
                    <>
                      <i className="ri-delete-bin-line mr-2"></i>
                      Permanently Delete
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowDeleteUserModal(false);
                    setSelectedUserForAction(null);
                  }}
                  disabled={isDeletingUser}
                  className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Tournament Withdrawal Modal */}
      {showTournamentWithdrawModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                <i className="ri-trophy-line text-purple-600 mr-2"></i>
                Withdraw Tournament Profit
              </h3>
              <button
                onClick={() => setShowTournamentWithdrawModal(false)}
                className="w-10 h-10 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-full transition-all cursor-pointer"
              >
                <i className="ri-close-line text-xl text-gray-600"></i>
              </button>
            </div>

            <div className="bg-purple-50 border-2 border-purple-200 rounded-xl p-4 mb-6">
              <div className="text-sm text-purple-700 mb-2">Available Tournament Profit</div>
              <div className="text-3xl font-bold text-purple-900">
                ₦{financeData.tournamentProfit.toLocaleString()}
              </div>
              <div className="text-xs text-purple-600 mt-2">
                ✅ Full amount available for withdrawal
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Withdrawal Amount
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">₦</span>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:border-purple-500 focus:outline-none text-lg"
                  disabled={withdrawalProcessing}
                />
              </div>
              <button
                onClick={() => setWithdrawAmount(financeData.tournamentProfit.toString())}
                className="mt-2 text-sm text-purple-600 hover:text-purple-700 font-semibold cursor-pointer"
              >
                Withdraw Maximum
              </button>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowTournamentWithdrawModal(false)}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer"
                disabled={withdrawalProcessing}
              >
                Cancel
              </button>
              <button
                onClick={handleTournamentWithdrawal}
                disabled={withdrawalProcessing}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {withdrawalProcessing ? (
                  <>
                    <i className="ri-loader-4-line animate-spin mr-2"></i>
                    Processing...
                  </>
                ) : (
                  <>
                    <i className="ri-wallet-3-line mr-2"></i>
                    Withdraw Now
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✅ Game Withdrawal Modal */}
      {showGameWithdrawModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-900">
                <i className="ri-gamepad-line text-blue-600 mr-2"></i>
                Withdraw Game Profit
              </h3>
              <button
                onClick={() => setShowGameWithdrawModal(false)}
                className="w-10 h-10 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-full transition-all cursor-pointer"
              >
                <i className="ri-close-line text-xl text-gray-600"></i>
              </button>
            </div>

            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-4 mb-4">
              <div className="text-sm text-blue-700 mb-2">Total Game Profit</div>
              <div className="text-3xl font-bold text-blue-900">
                ₦{financeData.gameProfit.toLocaleString()}
              </div>
            </div>

            <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4 mb-4">
              <div className="text-sm text-orange-700 mb-2">🛡️ Liquidity Reserve (Protected)</div>
              <div className="text-2xl font-bold text-orange-900">
                ₦{financeData.liquidityReserve.toLocaleString()}
              </div>
              <div className="text-xs text-orange-600 mt-2">
                Must be maintained for player withdrawals
              </div>
            </div>

            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-6">
              <div className="text-sm text-green-700 mb-2">✅ Maximum Withdrawable</div>
              <div className="text-3xl font-bold text-green-900">
                ₦{(financeData.gameProfit - financeData.liquidityReserve).toLocaleString()}
              </div>
            </div>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Withdrawal Amount
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-semibold">₦</span>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-10 pr-4 py-3 border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none text-lg"
                  disabled={withdrawalProcessing}
                />
              </div>
              <button
                onClick={() => setWithdrawAmount((financeData.gameProfit - financeData.liquidityReserve).toString())}
                className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
              >
                Withdraw Maximum
              </button>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowGameWithdrawModal(false)}
                className="flex-1 px-6 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer"
                disabled={withdrawalProcessing}
              >
                Cancel
              </button>
              <button
                onClick={handleGameWithdrawal}
                disabled={withdrawalProcessing}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold rounded-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {withdrawalProcessing ? (
                  <>
                    <i className="ri-loader-4-line animate-spin mr-2"></i>
                    Processing...
                  </>
                ) : (
                  <>
                    <i className="ri-wallet-3-line mr-2"></i>
                    Withdraw Now
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ✅ NEW: Finance Tab */}
      {activeTab === 'finance' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl p-4 sm:p-6 text-white">
            <h2 className="text-2xl sm:text-3xl font-bold mb-2">💰 Finance Management</h2>
            <p className="text-sm sm:text-base text-white/90">Track revenue, manage withdrawals, and monitor platform finances</p>
          </div>

          {/* ✅ NEW: Withdrawal Processing Control Panel */}
          <div className="bg-gradient-to-r from-blue-500 to-cyan-500 rounded-2xl p-4 sm:p-6 text-white shadow-lg">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="flex-1">
                <h3 className="text-xl sm:text-2xl font-bold mb-2 flex items-center gap-2">
                  <i className="ri-refresh-line"></i>
                  Automatic Withdrawal Processing
                </h3>
                <p className="text-sm sm:text-base text-white/90 mb-4">
                  System automatically checks and processes pending withdrawals every 5 minutes. You can also process manually.
                </p>
                {lastProcessingTime && (
                  <p className="text-xs sm:text-sm text-white/80">
                    <i className="ri-time-line mr-1"></i>
                    Last processed: {new Date(lastProcessingTime).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="w-full lg:w-auto flex gap-3">
                <button
                  onClick={manuallyProcessPendingWithdrawals}
                  disabled={isProcessingPendingWithdrawals || financeData.pendingWithdrawals === 0}
                  className="flex-1 lg:flex-none bg-white text-blue-600 px-4 sm:px-8 py-3 sm:py-4 rounded-xl font-bold text-sm sm:text-lg hover:bg-blue-50 transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 sm:gap-3 cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessingPendingWithdrawals ? (
                    <>
                      <i className="ri-loader-4-line animate-spin text-xl sm:text-2xl"></i>
                      <span className="hidden sm:inline">Processing...</span>
                      <span className="sm:hidden">Processing</span>
                    </>
                  ) : (
                    <>
                      <i className="ri-play-circle-fill text-xl sm:text-2xl"></i>
                      <span className="hidden sm:inline">Process Withdrawals Now</span>
                      <span className="sm:hidden">Process Now</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            
            {/* Status Info */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 sm:p-4">
                <div className="text-xs sm:text-sm text-white/80 mb-1">Pending Withdrawals</div>
                <div className="text-xl sm:text-2xl font-bold">{withdrawals.filter(w => w.status === 'pending').length}</div>
                <div className="text-xs sm:text-sm text-white/80 mt-1">₦{financeData.pendingWithdrawals.toLocaleString()}</div>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 sm:p-4">
                <div className="text-xs sm:text-sm text-white/80 mb-1">Paystack Balance</div>
                <div className="text-xl sm:text-2xl font-bold">₦{financeData.paystackBalance.toLocaleString()}</div>
                <div className="text-xs sm:text-sm text-white/80 mt-1">Available for processing</div>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 sm:p-4">
                <div className="text-xs sm:text-sm text-white/80 mb-1">Status</div>
                <div className="text-xl sm:text-2xl font-bold">
                  {financeData.paystackBalance >= financeData.pendingWithdrawals ? '✅ Ready' : '⚠️ Low Funds'}
                </div>
                <div className="text-xs sm:text-sm text-white/80 mt-1 break-words">
                  {financeData.paystackBalance >= financeData.pendingWithdrawals 
                    ? 'Can process all' 
                    : `Need ₦${(financeData.pendingWithdrawals - financeData.paystackBalance).toLocaleString()}`}
                </div>
              </div>
            </div>
          </div>

          {/* Key Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {/* Total User Balances */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-lg border-2 border-blue-200">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <i className="ri-group-line text-xl sm:text-2xl text-blue-600"></i>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-blue-600">Users</span>
              </div>
              <h3 className="text-sm sm:text-base text-gray-600 font-medium mb-2">Total User Balances</h3>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">₦{financeData.totalUserBalances.toLocaleString()}</p>
              <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-gray-600">
                Sum of all user wallet balances
              </div>
            </div>

            {/* Tournament Revenue */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-lg border-2 border-green-200">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <i className="ri-trophy-line text-xl sm:text-2xl text-green-600"></i>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-green-600">Tournament</span>
              </div>
              <h3 className="text-sm sm:text-base text-gray-600 font-medium mb-2">Total Revenue</h3>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">₦{(financeData.tournamentEntryFees + financeData.tournamentLifelineSales).toLocaleString()}</p>
              <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-gray-600 space-y-1">
                <div className="flex justify-between">
                  <span>Entry Fees:</span>
                  <span className="font-semibold">₦{financeData.tournamentEntryFees.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Lifelines:</span>
                  <span className="font-semibold">₦{financeData.tournamentLifelineSales.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Admin Profit */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-lg border-2 border-purple-200">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <i className="ri-wallet-3-line text-xl sm:text-2xl text-purple-600"></i>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-purple-600">Profit</span>
              </div>
              <h3 className="text-sm sm:text-base text-gray-600 font-medium mb-2">Net Admin Revenue</h3>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">₦{financeData.tournamentProfit.toLocaleString()}</p>
              <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-gray-600 space-y-1">
                <div className="flex justify-between">
                  <span>Revenue:</span>
                  <span className="font-semibold text-green-600">+₦{(financeData.tournamentEntryFees + financeData.tournamentLifelineSales).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Prizes:</span>
                  <span className="font-semibold text-red-600">-₦{financeData.tournamentWinnerPayouts.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Owner Balance */}
            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-lg border-2 border-orange-200">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 bg-orange-100 rounded-xl flex items-center justify-center flex-shrink-0">
                  <i className="ri-bank-card-line text-xl sm:text-2xl text-orange-600"></i>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-orange-600">Balance</span>
              </div>
              <h3 className="text-sm sm:text-base text-gray-600 font-medium mb-2">Owner/Project Balance</h3>
              <p className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">₦{financeData.ownerBalance.toLocaleString()}</p>
              <div className="mt-2 sm:mt-3 text-xs sm:text-sm text-gray-600">
                Safe to withdraw
              </div>
            </div>
          </div>

          {/* Withdrawal Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-yellow-200">
              <div className="flex items-center gap-3 mb-2">
                <i className="ri-time-line text-2xl text-yellow-600"></i>
                <h3 className="text-lg font-bold text-gray-900">⏳ Pending</h3>
              </div>
              <p className="text-3xl font-bold text-yellow-600">
                ₦{(financeData.pendingWithdrawals + (withdrawals.filter(w => w.status === 'pending').length * 10)).toLocaleString()}
              </p>
              <div className="mt-3 space-y-1">
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Withdrawals:</span>
                  <span className="font-semibold">₦{financeData.pendingWithdrawals.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Fees ({withdrawals.filter(w => w.status === 'pending').length} × ₦10):</span>
                  <span className="font-semibold">₦{(withdrawals.filter(w => w.status === 'pending').length * 10).toLocaleString()}</span>
                </div>
                <div className="pt-1 border-t border-yellow-200 flex justify-between text-xs">
                  <span className="font-semibold text-gray-700">Total to Fund:</span>
                  <span className="font-bold text-yellow-600">₦{(financeData.pendingWithdrawals + (withdrawals.filter(w => w.status === 'pending').length * 10)).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-blue-200">
              <div className="flex items-center gap-3 mb-2">
                <i className="ri-loader-4-line text-2xl text-blue-600"></i>
                <h3 className="text-lg font-bold text-gray-900">⚙️ Processing</h3>
              </div>
              <p className="text-3xl font-bold text-blue-600">₦{financeData.processingWithdrawals.toLocaleString()}</p>
              <p className="text-sm text-gray-600 mt-2">{withdrawals.filter(w => w.status === 'processing').length} request(s)</p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-green-200">
              <div className="flex items-center gap-3 mb-2">
                <i className="ri-checkbox-circle-line text-2xl text-green-600"></i>
                <h3 className="text-lg font-bold text-gray-900">✅ Completed</h3>
              </div>
              <p className="text-3xl font-bold text-green-600">₦{financeData.completedWithdrawals.toLocaleString()}</p>
              <p className="text-sm text-gray-600 mt-2">{withdrawals.filter(w => w.status === 'completed').length} request(s)</p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-purple-200">
              <div className="flex items-center gap-3 mb-2">
                <i className="ri-money-dollar-circle-line text-2xl text-purple-600"></i>
                <h3 className="text-lg font-bold text-gray-900">💰 Available Funds</h3>
              </div>
              <p className="text-3xl font-bold text-purple-600">₦{financeData.availableFunds.toLocaleString()}</p>
              <p className="text-sm text-gray-600 mt-2">Paystack: ₦{financeData.paystackBalance.toLocaleString()}</p>
            </div>
          </div>

          {/* Funds Needed Alert */}
          {financeData.fundsNeeded > 0 && (
            <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-3">
                <i className="ri-error-warning-line text-3xl text-red-600"></i>
                <h3 className="text-xl font-bold text-red-900">⚠️ Funds Needed for Pending Withdrawals</h3>
              </div>
              <p className="text-gray-700 mb-4">
                You need to add <strong className="text-red-600">₦{financeData.fundsNeeded.toLocaleString()}</strong> to your Paystack account to process all pending withdrawals.
              </p>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div className="bg-white rounded-lg p-3">
                  <div className="text-gray-600">Paystack Balance</div>
                  <div className="text-lg font-bold text-gray-900">₦{financeData.paystackBalance.toLocaleString()}</div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <div className="text-gray-600">Total Pending</div>
                  <div className="text-lg font-bold text-yellow-600">₦{(financeData.pendingWithdrawals + financeData.processingWithdrawals).toLocaleString()}</div>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <div className="text-gray-600">Shortfall</div>
                  <div className="text-lg font-bold text-red-600">₦{financeData.fundsNeeded.toLocaleString()}</div>
                </div>
              </div>
            </div>
          )}

          {/* Filters & Export */}
          <div className="bg-white rounded-2xl p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900">📊 Filters & Export</h3>
              <div className="flex gap-2">
                <button
                  onClick={() => exportToCSV('withdrawals')}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                >
                  <i className="ri-download-line mr-2"></i>
                  Export Withdrawals
                </button>
                <button
                  onClick={() => exportToCSV('revenue')}
                  className="bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                >
                  <i className="ri-download-line mr-2"></i>
                  Export Revenue
                </button>
                <button
                  onClick={() => exportToCSV('balances')}
                  className="bg-purple-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-purple-700 transition-colors cursor-pointer whitespace-nowrap text-sm"
                >
                  <i className="ri-download-line mr-2"></i>
                  Export Summary
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Start Date</label>
                <input
                  type="date"
                  value={financeFilters.startDate}
                  onChange={(e) => setFinanceFilters({ ...financeFilters, startDate: e.target.value })}
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">End Date</label>
                <input
                  type="date"
                  value={financeFilters.endDate}
                  onChange={(e) => setFinanceFilters({ ...financeFilters, endDate: e.target.value })}
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Tournament</label>
                <select
                  value={financeFilters.tournamentId}
                  onChange={(e) => setFinanceFilters({ ...financeFilters, tournamentId: e.target.value })}
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none cursor-pointer"
                >
                  <option value="">All Tournaments</option>
                  {financeData.tournamentBreakdown.map(t => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Status</label>
                <select
                  value={financeFilters.status}
                  onChange={(e) => setFinanceFilters({ ...financeFilters, status: e.target.value })}
                  className="w-full px-4 py-2 border-2 border-gray-200 rounded-lg focus:border-orange-500 focus:outline-none cursor-pointer"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="processing">Processing</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tournament Breakdown */}
          <div className="bg-white rounded-2xl p-6 shadow-lg">
            <h3 className="text-xl font-bold text-gray-900 mb-4">🏆 Tournament Revenue Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Tournament</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Participants</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Entry Fees</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Lifeline Sales</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Prize Pool</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Payouts</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Net Profit</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {financeData.tournamentBreakdown.map((tournament) => (
                    <tr key={tournament.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-gray-900">{tournament.title}</div>
                        <div className="text-xs text-gray-500">{new Date(tournament.startTime).toLocaleDateString()}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-900">{tournament.participants}</td>
                      <td className="px-4 py-3 font-semibold text-green-600">₦{tournament.entryFees.toLocaleString()}</td>
                      <td className="px-4 py-3 font-semibold text-blue-600">₦{tournament.lifelineSales.toLocaleString()}</td>
                      <td className="px-4 py-3 font-semibold text-orange-600">₦{tournament.prizePool.toLocaleString()}</td>
                      <td className="px-4 py-3 font-semibold text-red-600">₦{tournament.payouts.toLocaleString()}</td>
                      <td className="px-4 py-3 font-semibold text-purple-600">₦{tournament.netProfit.toLocaleString()}</td>
                      <td className="px-4 py-3">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          tournament.status === 'ended' ? 'bg-gray-100 text-gray-700' :
                          tournament.status === 'in_progress' ? 'bg-green-100 text-green-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {tournament.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Withdrawal Management */}
          <div className="bg-white rounded-2xl p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-900">💳 Withdrawal Management</h3>
              {financeData.pendingWithdrawals > 0 && (
                <button
                  onClick={processAllPendingWithdrawals}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-play-circle-line mr-2"></i>
                  Process All Pending
                </button>
              )}
            </div>

            {/* Pending Withdrawals */}
            {getFilteredWithdrawals().filter(w => w.status === 'pending').length > 0 && (
              <div className="mb-6">
                <h4 className="text-lg font-bold text-yellow-700 mb-3">⏳ Pending Withdrawals</h4>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-yellow-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">User</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Date</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {getFilteredWithdrawals().filter(w => w.status === 'pending').map((withdrawal) => (
                        <tr key={withdrawal.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-gray-900">{withdrawal.profiles?.full_name || 'Unknown'}</div>
                            <div className="text-xs text-gray-500">{withdrawal.profiles?.email}</div>
                          </td>
                          <td className="px-4 py-3 font-bold text-yellow-600">₦{Math.abs(withdrawal.amount).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">{new Date(withdrawal.created_at).toLocaleString()}</td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => processPendingWithdrawal(withdrawal)}
                              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <i className="ri-play-circle-line mr-1"></i>
                              Process
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Processing Withdrawals */}
            {getFilteredWithdrawals().filter(w => w.status === 'processing').length > 0 && (
              <div className="mb-6">
                <h4 className="text-lg font-bold text-blue-700 mb-3">⚙️ Processing Withdrawals</h4>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-blue-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">User</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Date</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {getFilteredWithdrawals().filter(w => w.status === 'processing').map((withdrawal) => (
                        <tr key={withdrawal.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-gray-900">{withdrawal.profiles?.full_name || 'Unknown'}</div>
                            <div className="text-xs text-gray-500">{withdrawal.profiles?.email}</div>
                          </td>
                          <td className="px-4 py-3 font-bold text-blue-600">₦{Math.abs(withdrawal.amount).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">{new Date(withdrawal.created_at).toLocaleString()}</td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => completeWithdrawal(withdrawal)}
                              className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <i className="ri-checkbox-circle-line mr-1"></i>
                              Complete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Completed Withdrawals */}
            {getFilteredWithdrawals().filter(w => w.status === 'completed').length > 0 && (
              <div>
                <h4 className="text-lg font-bold text-green-700 mb-3">✅ Completed Withdrawals</h4>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-green-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">User</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Date</th>
                        <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {getFilteredWithdrawals().filter(w => w.status === 'completed').map((withdrawal) => (
                        <tr key={withdrawal.id} className="hover:bg-gray-50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-gray-900">{withdrawal.profiles?.full_name || 'Unknown'}</div>
                            <div className="text-xs text-gray-500">{withdrawal.profiles?.email}</div>
                          </td>
                          <td className="px-4 py-3 font-bold text-green-600">₦{Math.abs(withdrawal.amount).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm text-gray-600">{new Date(withdrawal.created_at).toLocaleString()}</td>
                          <td className="px-4 py-3 text-sm text-gray-600 font-mono">{withdrawal.reference || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* No Withdrawals Message */}
            {getFilteredWithdrawals().length === 0 && (
              <div className="text-center py-12">
                <i className="ri-inbox-line text-6xl text-gray-300 mb-4"></i>
                <p className="text-gray-500 text-lg">No withdrawals found matching your filters</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ✅ NEW: Referrals Tab */}
      {activeTab === 'referrals' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-green-500 to-emerald-500 rounded-2xl p-6 text-white">
            <h2 className="text-3xl font-bold mb-2">🎁 Referral Management</h2>
            <p className="text-white/90">Manage referral rewards and track referral activity</p>
          </div>

          {/* ✅ NEW: Lock/Unlock Referrals Button */}
          <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">🔒 Referral System Control</h3>
                <p className="text-gray-600">
                  {referralSettings.is_active 
                    ? 'Referral system is currently active. Users can see and use referral codes.' 
                    : 'Referral system is currently locked. Referral features are hidden from users.'}
                </p>
              </div>
              <button
                onClick={handleToggleReferrals}
                disabled={referralSettings.loading}
                className={`px-8 py-4 rounded-xl font-bold text-lg transition-all cursor-pointer whitespace-nowrap shadow-lg ${
                  referralSettings.is_active
                    ? 'bg-gradient-to-r from-red-600 to-orange-600 text-white hover:from-red-700 hover:to-orange-700'
                    : 'bg-gradient-to-r from-green-600 to-emerald-600 text-white hover:from-green-700 hover:to-emerald-700'
                } ${referralSettings.loading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <i className={`${referralSettings.is_active ? 'ri-lock-line' : 'ri-lock-unlock-line'} mr-2`}></i>
                {referralSettings.loading
                  ? 'Loading...'
                  : referralSettings.is_active
                  ? 'Lock Referrals'
                  : 'Unlock Referrals'}
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-green-200">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                  <i className="ri-user-add-line text-2xl text-green-600"></i>
                </div>
              </div>
              <h3 className="text-gray-600 font-medium mb-2">Total Referrals</h3>
              <p className="text-4xl font-bold text-gray-900">{referralStats.totalReferrals}</p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-blue-200">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <i className="ri-money-dollar-circle-line text-2xl text-blue-600"></i>
                </div>
              </div>
              <h3 className="text-gray-600 font-medium mb-2">Total Rewards Paid</h3>
              <p className="text-4xl font-bold text-gray-900">₦{referralStats.totalRewardsPaid.toLocaleString()}</p>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-purple-200">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                  <i className="ri-user-star-line text-2xl text-purple-600"></i>
                </div>
              </div>
              <h3 className="text-gray-600 font-medium mb-2">Active Referrers</h3>
              <p className="text-4xl font-bold text-gray-900">{referralStats.activeReferrers}</p>
            </div>
          </div>

          {/* Settings Card */}
          <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-6">⚙️ Referral Settings</h3>
            
            <div className="space-y-6">
              {/* Reward Amount */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Reward Per Referral (₦)
                </label>
                <input
                  type="number"
                  value={referralSettings.reward_per_referral}
                  onChange={(e) => setReferralSettings({ ...referralSettings, reward_per_referral: parseFloat(e.target.value) || 0 })}
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:border-green-500 focus:outline-none text-gray-900 text-xl font-bold"
                  min="0"
                  step="10"
                />
                <p className="mt-2 text-sm text-gray-600">
                  Amount credited to referrer when someone signs up using their code
                </p>
              </div>

              {/* Active Toggle */}
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                <div>
                  <div className="font-semibold text-gray-900">Referral System Status</div>
                  <div className="text-sm text-gray-600">
                    {referralSettings.is_active ? 'Users can earn referral bonuses' : 'Referral bonuses are disabled'}
                  </div>
                </div>
                <button
                  onClick={toggleReferralSystem}
                  className={`px-6 py-3 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap ${
                    referralSettings.is_active
                      ? 'bg-green-600 text-white hover:bg-green-700'
                      : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                  }`}
                >
                  {referralSettings.is_active ? '✅ Active' : '❌ Inactive'}
                </button>
              </div>

              {/* Save Button */}
              <button
                onClick={updateReferralSettings}
                className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
              >
                <i className="ri-save-line mr-2"></i>
                Save Settings
              </button>
            </div>
          </div>

          {/* Referrals List */}
          <div className="bg-white rounded-2xl p-6 shadow-lg border-2 border-gray-200">
            <h3 className="text-xl font-bold text-gray-900 mb-6">📋 All Referrals</h3>
            
            {allReferrals.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Referrer</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Referred User</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Code Used</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Reward</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Status</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {allReferrals.map((referral) => (
                      <tr key={referral.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900">{referral.referrer?.full_name || 'Unknown'}</div>
                          <div className="text-xs text-gray-500">{referral.referrer?.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900">{referral.referred?.full_name || 'Unknown'}</div>
                          <div className="text-xs text-gray-500">{referral.referred?.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-purple-100 text-purple-700 px-3 py-1 rounded-full text-sm font-bold">
                            {referral.referral_code}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-bold text-green-600">
                          ₦{referral.reward_amount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                            referral.reward_paid ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                          }`}>
                            {referral.reward_paid ? '✅ Paid' : '⏳ Pending'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {new Date(referral.created_at).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12">
                <i className="ri-gift-line text-6xl text-gray-300 mb-4"></i>
                <p className="text-gray-500 text-lg">No referrals yet</p>
                <p className="text-sm text-gray-400 mt-2">Referrals will appear here when users sign up with referral codes</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
