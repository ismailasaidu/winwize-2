import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase, authHelpers } from '../../lib/supabase';
import SEOHead from '../../components/SEOHead';

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [leaderboardData, setLeaderboardData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<'all' | 'week' | 'month' | 'today'>('week');
  const [gameFilter, setGameFilter] = useState<string>('all');

  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://braincash.ng';

  useEffect(() => {
    loadLeaderboard();
  }, [timeFilter, gameFilter]);

  const loadLeaderboard = async () => {
    try {
      setIsLoading(true);

      console.log('🏆 Loading leaderboard data...');

      // ✅ FIX: Load tournament winners with proper data
      const { data: tournamentWinners, error: tournamentError } = await supabase
        .from('tournament_winners')
        .select('*')
        .order('position', { ascending: true })
        .order('created_at', { ascending: false });

      if (tournamentError) {
        console.error('❌ Error loading tournament winners:', tournamentError);
        throw tournamentError;
      }

      console.log('📊 Tournament winners loaded:', tournamentWinners?.length || 0);

      if (!tournamentWinners || tournamentWinners.length === 0) {
        console.log('⚠️ No tournament winners found');
        setLeaderboardData([]);
        setIsLoading(false);
        return;
      }

      // Get all unique user IDs and tournament IDs
      const userIds = new Set<string>();
      const tournamentIds = new Set<string>();
      const participantKeys = new Set<string>();

      tournamentWinners.forEach(winner => {
        userIds.add(winner.user_id);
        if (winner.tournament_id) {
          tournamentIds.add(winner.tournament_id);
          participantKeys.add(`${winner.tournament_id}_${winner.user_id}`);
        }
      });

      console.log('👥 Fetching profiles for', userIds.size, 'users');
      console.log('🎮 Fetching tournaments for', tournamentIds.size, 'tournaments');

      // Fetch user profiles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', Array.from(userIds));

      if (profilesError) {
        console.error('❌ Error loading profiles:', profilesError);
      }

      // Fetch tournament details
      const { data: tournaments, error: tournamentsError } = await supabase
        .from('tournaments')
        .select('id, name, title')
        .in('id', Array.from(tournamentIds));

      if (tournamentsError) {
        console.error('❌ Error loading tournaments:', tournamentsError);
      }

      // ✅ NEW: Fetch tournament participants data as fallback for score/time
      const { data: participants, error: participantsError } = await supabase
        .from('tournament_participants')
        .select('tournament_id, user_id, correct_answers, final_score, time_taken')
        .in('tournament_id', Array.from(tournamentIds));

      if (participantsError) {
        console.error('❌ Error loading participants:', participantsError);
      }

      // Create lookup maps
      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
      const tournamentMap = new Map(tournaments?.map(t => [t.id, t]) || []);
      const participantMap = new Map(
        participants?.map(p => [`${p.tournament_id}_${p.user_id}`, p]) || []
      );

      console.log('✅ Profiles loaded:', profiles?.length || 0);
      console.log('✅ Tournaments loaded:', tournaments?.length || 0);
      console.log('✅ Participants loaded:', participants?.length || 0);

      // Combine results
      const allResults: any[] = [];

      // Add tournament winners with joined data
      tournamentWinners.forEach(winner => {
        const profile = profileMap.get(winner.user_id);
        const tournament = tournamentMap.get(winner.tournament_id);
        const participant = participantMap.get(`${winner.tournament_id}_${winner.user_id}`);

        // ✅ Use participant data as fallback if winner data is missing
        const score = winner.score || winner.correct_answers || participant?.correct_answers || participant?.final_score || 0;
        const timeTaken = winner.time_taken || participant?.time_taken || 0;

        allResults.push({
          user_id: winner.user_id,
          tournament_id: winner.tournament_id,
          full_name: profile?.full_name || 'Anonymous Player',
          email: profile?.email || '',
          score: score,
          time_taken: timeTaken,
          prize_amount: winner.prize_amount || 0,
          tournament_name: tournament?.title || tournament?.name || 'Tournament',
          created_at: winner.created_at,
          position: winner.position || 0,
          rank: winner.position || 0
        });
      });

      console.log('📋 Total results:', allResults.length);

      // Sort by position (ascending) and then by created_at (descending for same position)
      allResults.sort((a, b) => {
        if (a.position !== b.position) {
          return a.position - b.position;
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

      // Assign display ranks
      allResults.forEach((result, index) => {
        result.displayRank = index + 1;
      });

      console.log('✅ Leaderboard loaded successfully with', allResults.length, 'winners');
      setLeaderboardData(allResults);
      
    } catch (error) {
      console.error('❌ Error loading leaderboard:', error);
      setLeaderboardData([]);
    } finally {
      setIsLoading(false);
    }
  };

  const currentData = leaderboardData;

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      <SEOHead
        title="Leaderboard - Top Players & Winners | Winwize Nigeria"
        description="View Winwize leaderboard and see top players winning real cash prizes. Check rankings, earnings, and compete to reach the top of the trivia leaderboard."
        keywords="Winwize leaderboard, top players Nigeria, quiz winners, trivia rankings"
        canonical={`${siteUrl}/leaderboard`}
      />

      {/* Navigation */}
      <nav className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">Winwize</span>
            </Link>
            <div className="flex items-center gap-3 sm:gap-6">
              <Link to="/" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm sm:text-base">Home</Link>
              <Link to="/signup" className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-full font-semibold hover:from-blue-600 hover:to-blue-700 transition-all whitespace-nowrap text-sm sm:text-base cursor-pointer">Get Started</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-12 sm:py-20 bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="max-w-7xl mx-auto text-center text-white px-4 sm:px-6">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold mb-3 sm:mb-4">🏆 Top Tournament Winners</h1>
          <p className="text-base sm:text-xl text-white/90 max-w-2xl mx-auto">
            See who's dominating tournaments and earning the most cash prizes
          </p>
        </div>
      </section>

      {/* Filters */}
      <section className="py-6 sm:py-8 px-4 sm:px-6 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            {/* Time Filter */}
            <div className="flex bg-gray-100 rounded-full p-1 w-full md:w-auto overflow-x-auto">
              {[
                { key: 'today', label: 'Today' },
                { key: 'week', label: 'This Week' },
                { key: 'month', label: 'This Month' },
                { key: 'all', label: 'All Time' }
              ].map((filter) => (
                <button
                  key={filter.key}
                  onClick={() => setTimeFilter(filter.key as any)}
                  className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-full font-semibold transition-all cursor-pointer whitespace-nowrap text-sm sm:text-base ${
                    timeFilter === filter.key
                      ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {/* Game Type Filter */}
            <div className="flex items-center gap-3 w-full md:w-auto">
              <span className="text-gray-600 font-medium text-sm sm:text-base">Game Type:</span>
              <select
                value={gameFilter}
                onChange={(e) => setGameFilter(e.target.value)}
                className="bg-white border-2 border-gray-200 rounded-xl px-3 sm:px-4 py-2 sm:py-2.5 font-semibold text-gray-700 hover:border-blue-500 transition-colors cursor-pointer pr-8 text-sm sm:text-base flex-1 md:flex-none"
              >
                <option value="all">All Games</option>
                <option value="trivia">Trivia Quiz</option>
                <option value="word_puzzle">Word Puzzle</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {isLoading ? (
        <div className="py-20 text-center">
          <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin"></i>
          <p className="text-gray-600 mt-4">Loading leaderboard...</p>
        </div>
      ) : currentData.length === 0 ? (
        <div className="py-20 text-center">
          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="ri-trophy-line text-4xl text-gray-400"></i>
          </div>
          <p className="text-gray-600 font-semibold mb-2">No tournament winners yet</p>
          <p className="text-gray-500 text-sm">Be the first to win a tournament and claim the top spot!</p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          {currentData.length >= 3 && (
            <section className="py-12 px-6 bg-white">
              <div className="max-w-4xl mx-auto">
                <div className="grid grid-cols-3 gap-4 items-end">
                  {/* 2nd Place */}
                  <div className="text-center">
                    <div className="relative inline-block mb-4">
                      <div className="w-20 h-20 md:w-24 md:h-24 bg-gradient-to-br from-gray-300 to-gray-400 rounded-full flex items-center justify-center text-white text-2xl md:text-3xl font-bold mx-auto">
                        {currentData[1].full_name.charAt(0)}
                      </div>
                      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-8 bg-gray-400 rounded-full flex items-center justify-center text-white font-bold text-sm">
                        2
                      </div>
                    </div>
                    <div className="font-bold text-gray-900 text-sm md:text-base truncate">{currentData[1].full_name}</div>
                    <div className="text-green-600 font-bold text-lg md:text-xl">₦{currentData[1].prize_amount.toLocaleString()}</div>
                    <div className="bg-gray-200 h-24 md:h-32 rounded-t-xl mt-4"></div>
                  </div>

                  {/* 1st Place */}
                  <div className="text-center">
                    <div className="relative inline-block mb-4">
                      <div className="w-24 h-24 md:w-32 md:h-32 bg-gradient-to-br from-yellow-400 to-yellow-500 rounded-full flex items-center justify-center text-white text-3xl md:text-4xl font-bold mx-auto shadow-xl">
                        {currentData[0].full_name.charAt(0)}
                      </div>
                      <div className="absolute -top-2 left-1/2 -translate-x-1/2">
                        <i className="ri-vip-crown-fill text-3xl md:text-4xl text-yellow-500"></i>
                      </div>
                      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-8 bg-yellow-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                        1
                      </div>
                    </div>
                    <div className="font-bold text-gray-900 text-sm md:text-base truncate">{currentData[0].full_name}</div>
                    <div className="text-green-600 font-bold text-xl md:text-2xl">₦{currentData[0].prize_amount.toLocaleString()}</div>
                    <div className="bg-yellow-100 h-32 md:h-40 rounded-t-xl mt-4"></div>
                  </div>

                  {/* 3rd Place */}
                  <div className="text-center">
                    <div className="relative inline-block mb-4">
                      <div className="w-20 h-20 md:w-24 md:h-24 bg-gradient-to-br from-orange-400 to-orange-500 rounded-full flex items-center justify-center text-white text-2xl md:text-3xl font-bold mx-auto">
                        {currentData[2].full_name.charAt(0)}
                      </div>
                      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                        3
                      </div>
                    </div>
                    <div className="font-bold text-gray-900 text-sm md:text-base truncate">{currentData[2].full_name}</div>
                    <div className="text-green-600 font-bold text-lg md:text-xl">₦{currentData[2].prize_amount.toLocaleString()}</div>
                    <div className="bg-orange-100 h-20 md:h-24 rounded-t-xl mt-4"></div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Full Leaderboard */}
          <section className="py-12 px-6 bg-gray-50">
            <div className="max-w-5xl mx-auto">
              <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-200">
                  <h2 className="text-2xl font-bold text-gray-900">🏆 Top Tournament Winners</h2>
                  <p className="text-sm text-gray-600 mt-1">Only tournament winners are displayed on the leaderboard</p>
                </div>
                <div className="divide-y divide-gray-100">
                  {currentData.map((player, index) => (
                    <div key={`${player.user_id}-${player.tournament_id}-${index}`} className="p-4 md:p-6 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                            player.position === 1 ? 'bg-yellow-100 text-yellow-600' :
                            player.position === 2 ? 'bg-gray-100 text-gray-600' :
                            player.position === 3 ? 'bg-orange-100 text-orange-600' :
                            'bg-blue-50 text-blue-600'
                          }`}>
                            {player.displayRank || index + 1}
                          </div>
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold ${
                            player.position === 1 ? 'bg-gradient-to-br from-yellow-400 to-yellow-500' :
                            player.position === 2 ? 'bg-gradient-to-br from-gray-300 to-gray-400' :
                            player.position === 3 ? 'bg-gradient-to-br from-orange-400 to-orange-500' :
                            'bg-gradient-to-br from-blue-500 to-blue-600'
                          }`}>
                            {player.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-gray-900">{player.full_name}</div>
                            <div className="text-sm text-gray-500">{player.tournament_name}</div>
                            <div className="text-xs text-gray-400 mt-1">
                              Score: {player.score} • Time: {Math.floor(player.time_taken / 60)}:{String(player.time_taken % 60).padStart(2, '0')}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold text-green-600">₦{player.prize_amount.toLocaleString()}</div>
                          <div className="text-sm text-gray-500 flex items-center justify-end gap-1">
                            <i className={`${
                              player.position === 1 ? 'ri-trophy-fill text-yellow-500' :
                              player.position === 2 ? 'ri-medal-fill text-gray-400' :
                              player.position === 3 ? 'ri-medal-2-fill text-orange-500' :
                              'ri-award-fill text-blue-500'
                            }`}></i>
                            {player.position === 1 ? '1st' : player.position === 2 ? '2nd' : player.position === 3 ? '3rd' : player.position + 'th'} Place
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* CTA Section */}
      <section className="py-20 px-6 bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl md:text-5xl font-bold text-white mb-6">Want to See Your Name Here?</h2>
          <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">Join tournaments, compete with the best, and win real cash prizes!</p>
          <Link to="/signup" className="inline-block bg-white text-blue-600 px-10 py-4 rounded-full font-bold text-lg hover:bg-gray-100 transition-all shadow-xl whitespace-nowrap cursor-pointer">
            Get Started Free
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="border-t border-gray-800 pt-6 sm:pt-8 flex flex-col md:flex-row justify-between items-center gap-3 sm:gap-4">
            <p className="text-gray-400 text-xs sm:text-sm">© 2024 Winwise. All rights reserved.</p>
            <a href="https://readdy.ai/?origin=logo" className="text-gray-400 hover:text-white text-xs sm:text-sm transition-colors cursor-pointer">Powered by Readdy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
