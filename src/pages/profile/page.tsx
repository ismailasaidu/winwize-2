import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, authHelpers } from '../../lib/supabase';

export default function ProfilePage() {
  const navigate = useNavigate();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: '', email: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [gameHistory, setGameHistory] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalTournaments: 0,
    tournamentsWon: 0,
    winRate: 0,
    totalEarnings: 0,
    averageScore: 0,
    bestScore: 0,
    winStreak: 0,
    lastTournamentRank: 0,
    lastTournamentDate: null as Date | null,
    overallRank: 0,
  });

  // Referral state
  const [referralStats, setReferralStats] = useState({
    totalReferrals: 0,
    totalEarned: 0,
    referralCode: '',
    referrals: [] as any[]
  });
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  // ✅ ADD: Referral lock state
  const [isReferralLocked, setIsReferralLocked] = useState(false);

  useEffect(() => {
    loadUserData();
    checkReferralStatus();
  }, []);

  // ✅ ADD: Check if referrals are locked
  const checkReferralStatus = async () => {
    try {
      const { data, error } = await supabase
        .from('referral_settings')
        .select('is_active')
        .single();

      if (!error && data) {
        setIsReferralLocked(!data.is_active);
      }
    } catch (error) {
      console.error('Error checking referral status:', error);
    }
  };

  const loadUserData = async () => {
    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) {
        navigate('/login');
        return;
      }

      const profile = await authHelpers.getProfile(user.id);
      setUserProfile(profile);
      setEditForm({ full_name: profile.full_name, email: profile.email });

      await loadRealStatistics(user.id, profile);
      await loadGameHistory(user.id);
      await loadReferralData(user.id, profile);

      setIsLoading(false);
    } catch (error) {
      console.error('Error loading user data:', error);
      setIsLoading(false);
    }
  };

  const loadReferralData = async (userId: string, profile: any) => {
    try {
      const { data: referrals, error } = await supabase
        .from('referrals')
        .select(`
          *,
          referred:referred_id (
            full_name,
            email,
            created_at
          )
        `)
        .eq('referrer_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const totalReferrals = referrals?.length || 0;
      const totalEarned = referrals?.reduce((sum, r) => sum + (r.reward_paid ? r.reward_amount : 0), 0) || 0;

      setReferralStats({
        totalReferrals,
        totalEarned,
        referralCode: profile.referral_code || '',
        referrals: referrals || []
      });
    } catch (error) {
      console.error('Error loading referral data:', error);
    }
  };

  const copyReferralCode = () => {
    const referralLink = `https://winwize.ng/signup?ref=${referralStats.referralCode}`;
    navigator.clipboard.writeText(referralLink);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  const shareReferralCode = () => {
    const referralLink = `https://winwize.ng/signup?ref=${referralStats.referralCode}`;
    const text = `Join me on WinWize and win real cash! Use my referral code: ${referralStats.referralCode}`;
    
    if (navigator.share) {
      navigator.share({
        title: 'Join WinWize!',
        text: text,
        url: referralLink
      });
    } else {
      copyReferralCode();
    }
  };

  const loadRealStatistics = async (userId: string, profile: any) => {
    try {
      // Get all quiz results for the user
      const { data: quizResults, error: quizError } = await supabase
        .from('quiz_results')
        .select('*')
        .eq('user_id', userId)
        .eq('is_tournament', true)
        .order('completed_at', { ascending: false });

      if (quizError) throw quizError;

      // Get tournament wins from tournament_winners table
      const { data: tournamentWins, error: winsError } = await supabase
        .from('tournament_winners')
        .select('*')
        .eq('user_id', userId);

      if (winsError) throw winsError;

      const totalTournaments = quizResults?.length || 0;
      const totalEarnings = profile.total_winnings || 0;
      const tournamentsWon = tournamentWins?.length || 0;
      const winRate = totalTournaments > 0 ? Math.round((tournamentsWon / totalTournaments) * 100) : 0;

      let averageScore = 0;
      let bestScore = 0;

      if (quizResults && quizResults.length > 0) {
        const scores = quizResults.map(r => r.score || 0);
        const totalScore = scores.reduce((a, b) => a + b, 0);
        averageScore = Math.round(totalScore / scores.length);
        bestScore = Math.max(...scores);
      }

      // Calculate win streak from tournament_winners
      let currentStreak = 0;
      if (tournamentWins && tournamentWins.length > 0) {
        // Sort by created_at descending
        const sortedWins = [...tournamentWins].sort((a, b) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        
        // Count consecutive wins from most recent
        for (const win of sortedWins) {
          if (win.prize_amount && win.prize_amount > 0) {
            currentStreak++;
          } else {
            break;
          }
        }
      }

      setStats({
        totalTournaments,
        tournamentsWon,
        winRate,
        totalEarnings,
        averageScore,
        bestScore,
        winStreak: currentStreak,
        lastTournamentRank: 0,
        lastTournamentDate: null,
        overallRank: 0,
      });
    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  };

  const loadGameHistory = async (userId: string) => {
    try {
      // Get quiz results
      const { data: quizResults, error: quizError } = await supabase
        .from('quiz_results')
        .select('*')
        .eq('user_id', userId)
        .eq('is_tournament', true)
        .order('completed_at', { ascending: false })
        .limit(50);

      if (quizError) throw quizError;

      if (!quizResults || quizResults.length === 0) {
        setGameHistory([]);
        return;
      }

      // Get tournament winners data for prizes
      const { data: tournamentWins } = await supabase
        .from('tournament_winners')
        .select('*')
        .eq('user_id', userId);

      // Create a map of tournament_id to prize info
      const winsMap = new Map();
      if (tournamentWins) {
        tournamentWins.forEach(win => {
          winsMap.set(win.tournament_id, {
            prize: win.prize_amount || 0,
            position: win.position
          });
        });
      }

      // Get tournament details
      const tournamentIds = [...new Set(quizResults.map(r => r.tournament_id).filter(Boolean))];
      
      let tournamentsMap = new Map();
      if (tournamentIds.length > 0) {
        const { data: tournaments } = await supabase
          .from('tournaments')
          .select('id, name, title, game_type')
          .in('id', tournamentIds);

        if (tournaments) {
          tournaments.forEach(t => {
            tournamentsMap.set(t.id, t);
          });
        }
      }

      const history = quizResults.map((result) => {
        let tournamentName = 'Tournament';
        let gameType = 'trivia';

        if (result.tournament_id && tournamentsMap.has(result.tournament_id)) {
          const tournament = tournamentsMap.get(result.tournament_id);
          tournamentName = tournament.title || tournament.name;
          gameType = tournament.game_type || 'trivia';
        }

        // Get prize info from wins map
        const winInfo = result.tournament_id ? winsMap.get(result.tournament_id) : null;
        const prize = winInfo ? winInfo.prize : 0;

        let gameDate = 'N/A';
        let gameTime = 'N/A';

        if (result.completed_at) {
          const completedDate = new Date(result.completed_at);
          gameDate = completedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
          gameTime = completedDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        }

        // Use completion_time instead of time_taken
        const timeTaken = result.completion_time 
          ? `${Math.floor(result.completion_time / 60)}:${String(result.completion_time % 60).padStart(2, '0')}` 
          : 'N/A';

        return {
          id: result.id,
          date: gameDate,
          time: gameTime,
          game: tournamentName,
          gameType: gameType,
          score: result.score || 0,
          prize: prize || 0,
          result: prize > 0 ? 'Won' : 'Lost',
          timeTaken: timeTaken
        };
      });

      setGameHistory(history);
    } catch (error) {
      console.error('Error loading tournament history:', error);
      setGameHistory([]);
    }
  };

  const handleEditProfile = async () => {
    try {
      const user = await authHelpers.getCurrentUser();
      if (!user) return;

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: editForm.full_name,
          email: editForm.email
        })
        .eq('id', user.id);

      if (error) throw error;

      alert('Profile updated successfully!');
      setShowEditModal(false);
      loadUserData();
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile');
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      navigate('/login');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-pink-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-teal-600 font-semibold">Loading profile...</p>
        </div>
      </div>
    );
  }

  const memberSince = userProfile?.created_at 
    ? new Date(userProfile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'N/A';

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50">
      {/* Edit Profile Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-900">Edit Profile</h3>
              <button
                onClick={() => setShowEditModal(false)}
                className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-xl text-gray-600"></i>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Full Name</label>
                <input
                  type="text"
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-teal-500 focus:outline-none text-sm"
                  placeholder="Enter your full name"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:border-teal-500 focus:outline-none text-sm"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowEditModal(false)}
                className="flex-1 bg-gray-100 text-gray-700 px-6 py-3 rounded-xl font-bold hover:bg-gray-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                onClick={handleEditProfile}
                className="flex-1 bg-teal-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-teal-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sign Out Confirmation Modal */}
      {showSignOutConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="ri-logout-box-line text-3xl text-red-600"></i>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Sign Out?</h3>
              <p className="text-gray-600">Are you sure you want to sign out of your account?</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowSignOutConfirm(false)}
                className="flex-1 bg-gray-200 text-gray-900 px-6 py-3 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                onClick={handleSignOut}
                className="flex-1 bg-red-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Referral Modal */}
      {showReferralModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-900">🎁 Referral Program</h3>
              <button
                onClick={() => setShowReferralModal(false)}
                className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer"
              >
                <i className="ri-close-line text-xl text-gray-600"></i>
              </button>
            </div>

            {/* Referral Stats */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 border-2 border-green-200">
                <div className="text-sm text-gray-600 mb-1">Total Referrals</div>
                <div className="text-3xl font-bold text-green-600">{referralStats.totalReferrals}</div>
              </div>
              <div className="bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl p-4 border-2 border-teal-200">
                <div className="text-sm text-gray-600 mb-1">Total Earned</div>
                <div className="text-3xl font-bold text-teal-600">₦{referralStats.totalEarned.toLocaleString()}</div>
              </div>
            </div>

            {/* Referral Code */}
            <div className="bg-gradient-to-r from-orange-50 to-pink-50 rounded-xl p-6 border-2 border-orange-200 mb-6">
              <div className="text-sm font-semibold text-gray-700 mb-3">Your Referral Code</div>
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-white rounded-lg px-4 py-3 border-2 border-gray-200">
                  <div className="text-2xl font-bold text-orange-600 text-center tracking-wider">
                    {referralStats.referralCode}
                  </div>
                </div>
                <button
                  onClick={copyReferralCode}
                  className="bg-orange-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-orange-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copySuccess ? (
                    <>
                      <i className="ri-check-line mr-2"></i>
                      Copied!
                    </>
                  ) : (
                    <>
                      <i className="ri-file-copy-line mr-2"></i>
                      Copy
                    </>
                  )}
                </button>
              </div>
              <div className="mt-3 text-xs text-gray-600">
                Share this code with friends to earn rewards when they sign up!
              </div>
            </div>

            {/* Share Buttons */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                onClick={shareReferralCode}
                className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                <i className="ri-share-line mr-2"></i>
                Share Link
              </button>
              <button
                onClick={copyReferralCode}
                className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer whitespace-nowrap"
              >
                <i className="ri-links-line mr-2"></i>
                Copy Link
              </button>
            </div>

            {/* Referral List */}
            <div>
              <h4 className="text-lg font-bold text-gray-900 mb-4">Your Referrals ({referralStats.totalReferrals})</h4>
              {referralStats.referrals.length > 0 ? (
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {referralStats.referrals.map((referral) => (
                    <div key={referral.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="font-semibold text-gray-900">
                            {referral.referred?.full_name || 'User'}
                          </div>
                          <div className="text-xs text-gray-500">
                            {new Date(referral.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-bold ${referral.reward_paid ? 'text-green-600' : 'text-yellow-600'}`}>
                            {referral.reward_paid ? '✅ Paid' : '⏳ Pending'}
                          </div>
                          <div className="text-lg font-bold text-gray-900">
                            ₦{referral.reward_amount.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <i className="ri-user-add-line text-5xl mb-4"></i>
                  <p>No referrals yet</p>
                  <p className="text-sm mt-1">Share your code to start earning!</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation */}
      <nav className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-teal-500 to-purple-600 rounded-xl flex items-center justify-center">
                <i className="ri-user-line text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">My Profile</span>
            </Link>
            <div className="flex items-center gap-3 sm:gap-4">
              <Link to="/dashboard" className="text-gray-600 hover:text-teal-600 transition-colors">
                <i className="ri-dashboard-line text-xl sm:text-2xl"></i>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Profile Header Card */}
        <div className="bg-gradient-to-r from-teal-600 to-purple-600 rounded-3xl p-6 sm:p-8 mb-6 sm:mb-8 text-white shadow-xl">
          <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 mb-6">
            <div className="w-24 h-24 sm:w-28 sm:h-28 bg-white rounded-full flex items-center justify-center flex-shrink-0 shadow-lg">
              <span className="text-teal-600 font-bold text-4xl sm:text-5xl">{userProfile?.full_name?.charAt(0) || 'U'}</span>
            </div>
            <div className="flex-1 text-center sm:text-left">
              <h1 className="text-3xl sm:text-4xl font-bold mb-2">{userProfile?.full_name || 'Player'}</h1>
              <p className="text-white/90 mb-3 text-sm sm:text-base">{userProfile?.email}</p>
              <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
                <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg">
                  <div className="text-xs text-white/80">Member Since</div>
                  <div className="font-semibold">{memberSince}</div>
                </div>
                <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg">
                  <div className="text-xs text-white/80">Tournaments Played</div>
                  <div className="font-semibold">{stats.totalTournaments}</div>
                </div>
                <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg">
                  <div className="text-xs text-white/80">Win Rate</div>
                  <div className="font-semibold">{stats.winRate}%</div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => navigate('/leaderboard')}
              className="bg-white text-teal-600 px-4 py-3 rounded-xl font-semibold hover:bg-gray-100 transition-all shadow-lg cursor-pointer flex items-center justify-center"
            >
              <i className="ri-trophy-line mr-2"></i>
              <span className="hidden sm:inline">View Leaderboard</span>
              <span className="sm:hidden">Leaderboard</span>
            </button>
            <button
              onClick={() => setShowSignOutConfirm(true)}
              className="bg-white/20 text-white px-4 py-3 rounded-xl font-semibold hover:bg-white/30 transition-all cursor-pointer flex items-center justify-center"
            >
              <i className="ri-logout-box-line mr-2"></i>
              <span className="hidden sm:inline">Sign Out</span>
              <span className="sm:hidden">Logout</span>
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="bg-white rounded-2xl p-4 sm:p-6 border-2 border-teal-100 shadow-sm hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-teal-100 rounded-xl flex items-center justify-center">
                <i className="ri-trophy-line text-teal-600 text-xl sm:text-2xl"></i>
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{stats.totalTournaments}</div>
            </div>
            <div className="text-xs sm:text-sm text-gray-600 font-semibold">Tournaments Played</div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-6 border-2 border-green-100 shadow-sm hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-green-100 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-line text-green-600 text-xl sm:text-2xl"></i>
              </div>
              <div className="text-xl sm:text-3xl font-bold text-gray-900">₦{stats.totalEarnings.toLocaleString()}</div>
            </div>
            <div className="text-xs sm:text-sm text-gray-600 font-semibold">Total Earnings</div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-6 border-2 border-orange-100 shadow-sm hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                <i className="ri-award-line text-orange-600 text-xl sm:text-2xl"></i>
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{stats.tournamentsWon}</div>
            </div>
            <div className="text-xs sm:text-sm text-gray-600 font-semibold">Tournaments Won</div>
          </div>

          <div className="bg-white rounded-2xl p-4 sm:p-6 border-2 border-red-100 shadow-sm hover:shadow-lg transition-shadow">
            <div className="flex items-center gap-2 sm:gap-3 mb-2 sm:mb-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-red-100 rounded-xl flex items-center justify-center">
                <i className="ri-fire-line text-red-600 text-xl sm:text-2xl"></i>
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-gray-900">{stats.winStreak}</div>
            </div>
            <div className="text-xs sm:text-sm text-gray-600 font-semibold">Win Streak</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-2xl border-2 border-gray-100 mb-6 sm:mb-8 shadow-sm">
          <div className="flex border-b-2 border-gray-100 overflow-x-auto">
            {['overview', 'history', 'statistics'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 min-w-[120px] px-6 py-4 font-bold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab
                    ? 'text-teal-600 border-b-4 border-teal-600'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="p-6">
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <h3 className="text-2xl font-bold text-gray-900 mb-4">Quick Stats</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-xl p-6 border-2 border-teal-200">
                    <div className="text-sm text-gray-600 mb-2">Average Score</div>
                    <div className="text-4xl font-bold text-teal-600">{stats.averageScore}</div>
                  </div>
                  <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border-2 border-green-200">
                    <div className="text-sm text-gray-600 mb-2">Best Score</div>
                    <div className="text-4xl font-bold text-green-600">{stats.bestScore}</div>
                  </div>
                  <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-6 border-2 border-orange-200">
                    <div className="text-sm text-gray-600 mb-2">Win Rate</div>
                    <div className="text-4xl font-bold text-orange-600">{stats.winRate}%</div>
                  </div>
                </div>

                <div className="bg-gradient-to-r from-pink-50 to-purple-50 rounded-xl p-6 border-2 border-pink-200">
                  <h4 className="font-bold text-gray-900 mb-4 text-lg">Recent Activity</h4>
                  {gameHistory.length > 0 ? (
                    <div className="space-y-3">
                      {gameHistory.slice(0, 5).map((game) => (
                        <div key={game.id} className="flex items-center justify-between bg-white rounded-lg p-4 shadow-sm">
                          <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                              game.result === 'Won' ? 'bg-green-100' : 'bg-red-100'
                            }`}>
                              <i className={`${game.result === 'Won' ? 'ri-trophy-line text-green-600' : 'ri-close-line text-red-600'} text-lg`}></i>
                            </div>
                            <div>
                              <div className="font-semibold text-gray-900">{game.game}</div>
                              <div className="text-xs text-gray-500">{game.date} • {game.time}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-gray-900">Score: {game.score}</div>
                            {game.prize > 0 && (
                              <div className="text-xs text-green-600 font-semibold">+₦{game.prize.toLocaleString()}</div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <i className="ri-inbox-line text-5xl mb-4"></i>
                      <p>No tournaments played yet</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'history' && (
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-4">Tournament History</h3>
                {gameHistory.length > 0 ? (
                  <div className="space-y-3">
                    {gameHistory.map((game) => (
                      <div key={game.id} className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-4 border-2 border-gray-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ${
                              game.result === 'Won' ? 'bg-green-100' : 'bg-red-100'
                            }`}>
                              <i className={`${game.result === 'Won' ? 'ri-trophy-line text-green-600' : 'ri-close-line text-red-600'} text-xl`}></i>
                            </div>
                            <div>
                              <div className="font-bold text-gray-900">{game.game}</div>
                              <div className="text-xs text-gray-500">{game.date} • {game.time}</div>
                              <div className="text-xs text-gray-600 mt-1">
                                <span className="bg-teal-100 text-teal-600 px-2 py-1 rounded">
                                  {game.gameType === 'trivia' ? 'Trivia Quiz' : game.gameType === 'word_puzzle' ? 'Word Puzzle' : 'Pattern Master'}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-center">
                              <div className="text-xs text-gray-500">Score</div>
                              <div className="font-bold text-gray-900 text-lg">{game.score}</div>
                            </div>
                            <div className="text-center">
                              <div className="text-xs text-gray-500">Time</div>
                              <div className="font-bold text-gray-900 text-lg">{game.timeTaken}</div>
                            </div>
                            {game.prize > 0 && (
                              <div className="text-center">
                                <div className="text-xs text-gray-500">Prize</div>
                                <div className="font-bold text-green-600 text-lg">₦{game.prize.toLocaleString()}</div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-gray-500">
                    <i className="ri-inbox-line text-6xl mb-4"></i>
                    <p className="text-lg">No tournament history yet</p>
                    <p className="text-sm mt-2">Join tournaments to see your history here!</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'statistics' && (
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-6">Detailed Statistics</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-xl p-6 border-2 border-teal-200">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-teal-600 rounded-xl flex items-center justify-center">
                        <i className="ri-trophy-line text-white text-2xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Total Tournaments</div>
                        <div className="text-3xl font-bold text-gray-900">{stats.totalTournaments}</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-6 border-2 border-green-200">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-green-600 rounded-xl flex items-center justify-center">
                        <i className="ri-award-line text-white text-2xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Tournaments Won</div>
                        <div className="text-3xl font-bold text-gray-900">{stats.tournamentsWon}</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-6 border-2 border-orange-200">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-orange-600 rounded-xl flex items-center justify-center">
                        <i className="ri-percent-line text-white text-2xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Win Rate</div>
                        <div className="text-3xl font-bold text-gray-900">{stats.winRate}%</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-6 border-2 border-red-200">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-red-600 rounded-xl flex items-center justify-center">
                        <i className="ri-fire-line text-white text-2xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Current Streak</div>
                        <div className="text-3xl font-bold text-gray-900">{stats.winStreak}</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-pink-50 to-pink-100 rounded-xl p-6 border-2 border-pink-200">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-pink-600 rounded-xl flex items-center justify-center">
                        <i className="ri-bar-chart-line text-white text-2xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Average Score</div>
                        <div className="text-3xl font-bold text-gray-900">{stats.averageScore}</div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-xl p-6 border-2 border-purple-200">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-purple-600 rounded-xl flex items-center justify-center">
                        <i className="ri-star-line text-white text-2xl"></i>
                      </div>
                      <div>
                        <div className="text-sm text-gray-600">Best Score</div>
                        <div className="text-3xl font-bold text-gray-900">{stats.bestScore}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            onClick={() => navigate('/dashboard')}
            className="bg-white border-2 border-teal-200 rounded-xl p-6 hover:shadow-lg transition-all cursor-pointer"
          >
            <i className="ri-dashboard-line text-teal-600 text-3xl mb-3"></i>
            <div className="font-bold text-gray-900">Dashboard</div>
            <div className="text-xs text-gray-500 mt-1">View your dashboard</div>
          </button>

          <button
            onClick={() => navigate('/wallet')}
            className="bg-white border-2 border-green-200 rounded-xl p-6 hover:shadow-lg transition-all cursor-pointer"
          >
            <i className="ri-wallet-line text-green-600 text-3xl mb-3"></i>
            <div className="font-bold text-gray-900">Wallet</div>
            <div className="text-xs text-gray-500 mt-1">Manage your funds</div>
          </button>

          <button
            onClick={() => navigate('/leaderboard')}
            className="bg-white border-2 border-orange-200 rounded-xl p-6 hover:shadow-lg transition-all cursor-pointer"
          >
            <i className="ri-trophy-line text-orange-600 text-3xl mb-3"></i>
            <div className="font-bold text-gray-900">Leaderboard</div>
            <div className="text-xs text-gray-500 mt-1">Check your ranking</div>
          </button>
        </div>

        {/* Platform Info Section */}
        <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-8 mb-6 sm:mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-xl flex items-center justify-center">
              <i className="ri-information-line text-white text-xl sm:text-2xl"></i>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Platform Information</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* Tournament Types */}
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-4 sm:p-6">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <i className="ri-trophy-line text-white text-lg"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-800 text-base sm:text-lg mb-1">Tournament Types</h3>
                  <p className="text-gray-600 text-sm">Available competitions</p>
                </div>
              </div>
              <div className="space-y-2 ml-0 sm:ml-13">
                <div className="flex items-center gap-2">
                  <i className="ri-checkbox-circle-fill text-green-500 text-lg"></i>
                  <span className="text-gray-700 font-medium text-sm sm:text-base">Trivia Tournaments</span>
                </div>
                <div className="flex items-center gap-2">
                  <i className="ri-checkbox-circle-fill text-green-500 text-lg"></i>
                  <span className="text-gray-700 font-medium text-sm sm:text-base">Word Puzzle Tournaments</span>
                </div>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-purple-200">
                  <i className="ri-time-line text-orange-500 text-lg"></i>
                  <span className="text-gray-600 text-sm">More games coming soon!</span>
                </div>
              </div>
            </div>

            {/* Payment Features */}
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl p-4 sm:p-6">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 bg-green-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <i className="ri-flashlight-line text-white text-lg"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-800 text-base sm:text-lg mb-1">Instant Transactions</h3>
                  <p className="text-gray-600 text-sm">Lightning-fast payments</p>
                </div>
              </div>
              <div className="space-y-2 ml-0 sm:ml-13">
                <div className="flex items-center gap-2">
                  <i className="ri-flashlight-fill text-green-500 text-lg"></i>
                  <span className="text-gray-700 font-medium text-sm sm:text-base">Instant Withdrawals</span>
                </div>
                <div className="flex items-center gap-2">
                  <i className="ri-flashlight-fill text-green-500 text-lg"></i>
                  <span className="text-gray-700 font-medium text-sm sm:text-base">Instant Funding</span>
                </div>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-green-200">
                  <i className="ri-shield-check-line text-blue-500 text-lg"></i>
                  <span className="text-gray-600 text-sm">Secure & verified payments</span>
                </div>
              </div>
            </div>

            {/* How It Works */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 sm:p-6">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <i className="ri-lightbulb-line text-white text-lg"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-800 text-base sm:text-lg mb-1">How It Works</h3>
                  <p className="text-gray-600 text-sm">Simple steps to win</p>
                </div>
              </div>
              <div className="space-y-2 ml-0 sm:ml-13">
                <div className="flex items-start gap-2">
                  <span className="text-blue-500 font-bold text-sm flex-shrink-0">1.</span>
                  <span className="text-gray-700 text-sm">Join tournaments with entry fees</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-blue-500 font-bold text-sm flex-shrink-0">2.</span>
                  <span className="text-gray-700 text-sm">Compete in Trivia or Word Puzzles</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-blue-500 font-bold text-sm flex-shrink-0">3.</span>
                  <span className="text-gray-700 text-sm">Win prizes based on your rank</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-blue-500 font-bold text-sm flex-shrink-0">4.</span>
                  <span className="text-gray-700 text-sm">Withdraw winnings instantly</span>
                </div>
              </div>
            </div>

            {/* Support & Features */}
            <div className="bg-gradient-to-br from-orange-50 to-red-50 rounded-xl p-4 sm:p-6">
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
                  <i className="ri-customer-service-2-line text-white text-lg"></i>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-gray-800 text-base sm:text-lg mb-1">Platform Features</h3>
                  <p className="text-gray-600 text-sm">What we offer</p>
                </div>
              </div>
              <div className="space-y-2 ml-0 sm:ml-13">
                <div className="flex items-center gap-2">
                  <i className="ri-shield-check-fill text-green-500 text-lg"></i>
                  <span className="text-gray-700 text-sm sm:text-base">KYC Verification</span>
                </div>
                <div className="flex items-center gap-2">
                  <i className="ri-trophy-fill text-yellow-500 text-lg"></i>
                  <span className="text-gray-700 text-sm sm:text-base">Global Leaderboard</span>
                </div>
                <div className="flex items-center gap-2">
                  <i className="ri-notification-3-fill text-blue-500 text-lg"></i>
                  <span className="text-gray-700 text-sm sm:text-base">Real-time Notifications</span>
                </div>
                <div className="flex items-center gap-2">
                  <i className="ri-wallet-3-fill text-purple-500 text-lg"></i>
                  <span className="text-gray-700 text-sm sm:text-base">Secure Wallet System</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Stats Banner */}
          <div className="mt-6 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 rounded-xl p-4 sm:p-6 text-white">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl sm:text-3xl font-bold mb-1">2</div>
                <div className="text-xs sm:text-sm opacity-90">Tournament Types</div>
              </div>
              <div className="text-center">
                <div className="text-2xl sm:text-3xl font-bold mb-1">⚡</div>
                <div className="text-xs sm:text-sm opacity-90">Instant Payments</div>
              </div>
              <div className="text-center">
                <div className="text-2xl sm:text-3xl font-bold mb-1">24/7</div>
                <div className="text-xs sm:text-sm opacity-90">Available</div>
              </div>
              <div className="text-center">
                <div className="text-2xl sm:text-3xl font-bold mb-1">🎮</div>
                <div className="text-xs sm:text-sm opacity-90">More Coming</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
