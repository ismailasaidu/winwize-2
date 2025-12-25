import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import html2canvas from 'html2canvas';

// 🎊 MASSIVE CONFETTI EXPLOSION!
const Confetti = () => {
  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {[...Array(300)].map((_, i) => (
        <div
          key={i}
          className="absolute animate-confetti"
          style={{
            left: `${Math.random() * 100}%`,
            top: '-10%',
            animationDelay: `${Math.random() * 3}s`,
            animationDuration: `${2 + Math.random() * 3}s`
          }}
        >
          <div
            className="w-3 h-3 sm:w-4 sm:h-4"
            style={{
              backgroundColor: ['#fbbf24', '#f59e0b', '#d97706', '#b45309', '#92400e', '#10b981', '#14b8a6', '#ef4444', '#8b5cf6', '#ec4899'][Math.floor(Math.random() * 10)],
              transform: `rotate(${Math.random() * 360}deg)`,
              borderRadius: Math.random() > 0.5 ? '50%' : '0'
            }}
          />
        </div>
      ))}
    </div>
  );
};

export default function TournamentResults() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tournamentId = searchParams.get('tournamentId');
  const resultCardRef = useRef<HTMLDivElement>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [tournament, setTournament] = useState<any>(null);
  const [userResult, setUserResult] = useState<any>(null);
  const [isWinner, setIsWinner] = useState(false);
  const [prizeAmount, setPrizeAmount] = useState(0);
  const [rank, setRank] = useState(0);
  const [totalParticipants, setTotalParticipants] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rewardSuccess, setRewardSuccess] = useState(false);
  const [totalCompleted, setTotalCompleted] = useState(0);
  const [totalQualified, setTotalQualified] = useState(0);

  useEffect(() => {
    if (!tournamentId) {
      navigate('/dashboard');
      return;
    }

    loadResults();
  }, [tournamentId, navigate]);

  // ✅ FIXED: Block back navigation - redirect to dashboard silently
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      e.preventDefault();
      // Silently redirect to dashboard without any alerts
      navigate('/dashboard', { replace: true });
    };

    // Push initial state to enable popstate detection
    window.history.pushState(null, '', window.location.pathname);
    
    // Listen for back button
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [navigate]);

  const loadResults = async () => {
    try {
      setIsLoading(true);
      setError(null);

      // ✅ FIX: Add retry logic for authentication
      let user = null;
      let retryCount = 0;
      const maxRetries = 3;

      while (retryCount < maxRetries) {
        try {
          const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
          
          if (authError) {
            console.error(`Auth attempt ${retryCount + 1} failed:`, authError);
            
            // If it's a network error, retry
            if (authError.message.includes('Failed to fetch') || authError.message.includes('network')) {
              retryCount++;
              if (retryCount < maxRetries) {
                console.log(`Retrying authentication... (${retryCount}/${maxRetries})`);
                await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second before retry
                continue;
              }
            }
            
            // If it's an auth error (not network), try to refresh session
            const { data: { session }, error: sessionError } = await supabase.auth.getSession();
            if (sessionError || !session) {
              console.error('Session refresh failed, redirecting to login');
              navigate('/login');
              return;
            }
            
            user = session.user;
            break;
          }
          
          user = authUser;
          break;
        } catch (err) {
          console.error(`Auth attempt ${retryCount + 1} error:`, err);
          retryCount++;
          if (retryCount < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
        }
      }

      if (!user) {
        console.error('Failed to authenticate after retries');
        navigate('/login');
        return;
      }

      console.log('🎯 ===== LOADING TOURNAMENT RESULTS =====');
      console.log('User ID:', user.id);
      console.log('Tournament ID:', tournamentId);

      // Get tournament details
      const { data: tournamentData, error: tournamentError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .single();

      if (tournamentError) throw tournamentError;
      setTournament(tournamentData);

      console.log('🏆 Tournament:', tournamentData.title);
      console.log('💰 Total Prize Pool:', tournamentData.prize_pool);
      console.log('🎖️ Number of Winners:', tournamentData.number_of_winners);
      console.log('📊 Game Questions:', tournamentData.game_questions || tournamentData.number_of_questions);

      // Get user's result with explicit field selection
      const { data: userResultData, error: userResultError } = await supabase
        .from('tournament_participants')
        .select('id, user_id, tournament_id, final_score, score, correct_answers, wrong_answers, time_taken, has_completed, completed_at')
        .eq('tournament_id', tournamentId)
        .eq('user_id', user.id)
        .single();

      if (userResultError && userResultError.code !== 'PGRST116') {
        throw userResultError;
      }
      
      console.log('📊 ===== USER RESULT DATA =====');
      console.log('Raw data:', JSON.stringify(userResultData, null, 2));
      console.log('correct_answers:', userResultData?.correct_answers);
      console.log('wrong_answers:', userResultData?.wrong_answers);
      console.log('final_score:', userResultData?.final_score);
      console.log('score:', userResultData?.score);
      console.log('time_taken:', userResultData?.time_taken);
      console.log('has_completed:', userResultData?.has_completed);
      console.log('===============================');
      
      setUserResult(userResultData);

      // ✅ NEW: UPDATE TOTAL POINTS FOR THIS USER
      console.log('⭐ ===== UPDATING TOTAL POINTS =====');
      const correctAnswers = userResultData?.correct_answers || 0;
      console.log('Correct answers in this tournament:', correctAnswers);

      // Get current total_points and games_played from profile
      const { data: currentProfile, error: profileFetchError } = await supabase
        .from('profiles')
        .select('total_points, games_played')
        .eq('id', user.id)
        .single();

      if (profileFetchError) {
        console.error('❌ Error fetching profile for points update:', profileFetchError);
      } else {
        const currentTotalPoints = Number(currentProfile?.total_points) || 0;
        const currentGamesPlayed = Number(currentProfile?.games_played) || 0;
        const newTotalPoints = currentTotalPoints + correctAnswers;
        const newGamesPlayed = currentGamesPlayed + 1;

        console.log('Current total_points:', currentTotalPoints);
        console.log('Adding points:', correctAnswers);
        console.log('New total_points:', newTotalPoints);
        console.log('Current games_played:', currentGamesPlayed);
        console.log('New games_played:', newGamesPlayed);

        // Update total_points and games_played in profile
        const { data: updatedProfile, error: profileUpdateError } = await supabase
          .from('profiles')
          .update({ 
            total_points: newTotalPoints,
            games_played: newGamesPlayed
          })
          .eq('id', user.id)
          .select();

        if (profileUpdateError) {
          console.error('❌ Error updating total_points:', profileUpdateError);
        } else {
          console.log('✅ Total points updated successfully!');
          console.log('✅ Updated profile:', updatedProfile);
        }
      }
      console.log('====================================');

      // ✅ CRITICAL FIX: Get ONLY participants who completed AND have at least 1 correct answer
      const { data: allParticipants, error: participantsError } = await supabase
        .from('tournament_participants')
        .select('user_id, correct_answers, wrong_answers, final_score, time_taken, has_completed')
        .eq('tournament_id', tournamentId)
        .eq('has_completed', true)
        .gt('correct_answers', 0) // ✅ MUST HAVE AT LEAST 1 CORRECT ANSWER
        .order('correct_answers', { ascending: false }) // ✅ Sort by correct_answers, not final_score
        .order('time_taken', { ascending: true });

      if (participantsError) throw participantsError;

      console.log('👥 ===== ALL QUALIFIED PARTICIPANTS =====');
      console.log('Total qualified (with at least 1 correct):', allParticipants?.length || 0);
      allParticipants?.forEach((p, i) => {
        console.log(`${i + 1}. User: ${p.user_id.substring(0, 8)}... - Correct: ${p.correct_answers} - Time: ${p.time_taken}s`);
      });
      console.log('========================================');

      // ✅ NEW: Also get total participants who completed (including those with 0 correct)
      const { data: allCompletedParticipants, error: completedError } = await supabase
        .from('tournament_participants')
        .select('user_id, correct_answers')
        .eq('tournament_id', tournamentId)
        .eq('has_completed', true);

      if (completedError) throw completedError;

      const completedCount = allCompletedParticipants?.length || 0;
      const qualifiedCount = allParticipants?.length || 0;

      console.log('📊 ===== PARTICIPANT COUNTS =====');
      console.log('Total completed:', completedCount);
      console.log('Total qualified (1+ correct):', qualifiedCount);
      console.log('Participants with 0 correct:', completedCount - qualifiedCount);
      console.log('=================================');

      setTotalCompleted(completedCount);
      setTotalQualified(qualifiedCount);
      setTotalParticipants(completedCount); // ✅ FIX: Show total completed, not just qualified

      // ✅ CRITICAL FIX: Calculate user's rank ONLY among qualified players
      const userRank = allParticipants?.findIndex(p => p.user_id === user.id) ?? -1;
      const finalRank = userRank >= 0 ? userRank + 1 : 0;
      setRank(finalRank);

      console.log('🏅 ===== RANKING CALCULATION =====');
      console.log('User rank index:', userRank);
      console.log('Final rank:', finalRank);
      console.log('Total qualified participants:', allParticipants?.length);
      console.log('==================================');

      // ✅ CRITICAL FIX: User must be in qualified list to win
      const userCorrectAnswers = userResultData?.correct_answers || 0;
      const isQualified = userCorrectAnswers > 0 && finalRank > 0;

      console.log('🎯 ===== QUALIFICATION CHECK =====');
      console.log('User correct answers:', userCorrectAnswers);
      console.log('Is qualified (has rank):', isQualified);
      console.log('==================================');

      // 🏆 DETERMINE IF USER IS A WINNER
      const numberOfWinners = tournamentData.number_of_winners || 1;
      
      // ✅ CRITICAL FIX: Must be qualified AND in top N positions
      const userIsWinner = isQualified && finalRank <= numberOfWinners;

      console.log('🎯 ===== WINNER DETERMINATION =====');
      console.log('Number of winners:', numberOfWinners);
      console.log('User rank:', finalRank);
      console.log('Is qualified:', isQualified);
      console.log('Is winner:', userIsWinner);
      console.log('===================================');

      if (userIsWinner) {
        // 💰 CALCULATE PRIZE BASED ON POSITION
        const prizePool = tournamentData.prize_pool || 0;
        let calculatedPrize = 0;

        if (numberOfWinners === 1) {
          // Single winner gets everything
          calculatedPrize = prizePool;
        } else if (numberOfWinners === 2) {
          // 60-40 split
          calculatedPrize = finalRank === 1 ? prizePool * 0.6 : prizePool * 0.4;
        } else if (numberOfWinners === 3) {
          // 50-30-20 split
          if (finalRank === 1) calculatedPrize = prizePool * 0.5;
          else if (finalRank === 2) calculatedPrize = prizePool * 0.3;
          else calculatedPrize = prizePool * 0.2;
        } else {
          // More winners: distribute evenly
          calculatedPrize = prizePool / numberOfWinners;
        }

        calculatedPrize = Math.floor(calculatedPrize);

        console.log('💵 ===== PRIZE CALCULATION =====');
        console.log('Prize pool:', prizePool);
        console.log('User rank:', finalRank);
        console.log('Calculated prize:', calculatedPrize);
        console.log('================================');

        setIsWinner(true);
        setPrizeAmount(calculatedPrize);
        
        // ✅ FIX: Only show confetti for WINNERS
        setShowConfetti(true);

        // 💰 REWARD THE WINNER AUTOMATICALLY!
        await rewardWinner(user.id, calculatedPrize, finalRank);

        // Keep confetti going for 12 seconds!
        setTimeout(() => setShowConfetti(false), 12000);
      } else {
        console.log('❌ ===== USER DID NOT WIN =====');
        console.log('Reason:', !isQualified ? 'Not qualified (0 correct answers or not completed)' : `Rank ${finalRank} is not in top ${numberOfWinners}`);
        console.log('===============================');
        // ✅ FIX: NO confetti for non-winners
        setShowConfetti(false);
      }

    } catch (error: any) {
      console.error('❌ ===== ERROR LOADING RESULTS =====');
      console.error('Error:', error);
      console.error('Error message:', error.message);
      console.error('====================================');
      setError(error.message || 'Failed to load tournament results');
    } finally {
      setIsLoading(false);
    }
  };

  // 💰 REWARD WINNER - Add prize to their wallet!
  const rewardWinner = async (userId: string, amount: number, position: number) => {
    try {
      console.log('💰 Rewarding winner with ₦' + amount);

      // ✅ FIX: Get current balance with explicit query
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('total_winnings, wallet_balance')
        .eq('id', userId)
        .single();

      if (profileError) {
        console.error('❌ Error fetching profile:', profileError);
        throw profileError;
      }

      const currentTotalWinnings = Number(profile?.total_winnings) || 0;
      const currentWalletBalance = Number(profile?.wallet_balance) || 0;
      const newTotalWinnings = currentTotalWinnings + amount;
      const newWalletBalance = currentWalletBalance + amount;

      console.log('💵 Current total_winnings:', currentTotalWinnings);
      console.log('💵 Current wallet_balance:', currentWalletBalance);
      console.log('💵 Adding prize:', amount);
      console.log('💵 New total_winnings:', newTotalWinnings);
      console.log('💵 New wallet_balance:', newWalletBalance);

      // ✅ FIX: Update BOTH wallet_balance AND total_winnings
      const { data: updateData, error: updateError } = await supabase
        .from('profiles')
        .update({ 
          total_winnings: newTotalWinnings,
          wallet_balance: newWalletBalance
        })
        .eq('id', userId)
        .select();

      if (updateError) {
        console.error('❌ Error updating balance:', updateError);
        throw updateError;
      }

      console.log('✅ Balance updated successfully:', updateData);

      // ✅ FIX: Check if winner already exists to avoid duplicates
      const { data: existingWinner, error: checkError } = await supabase
        .from('tournament_winners')
        .select('id')
        .eq('tournament_id', tournamentId)
        .eq('user_id', userId)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('⚠️ Error checking existing winner:', checkError);
      }

      if (existingWinner) {
        console.log('⚠️ Winner already recorded, skipping duplicate insertion');
      } else {
        // ✅ FIX: Record in tournament_winners table (for leaderboard)
        const { data: winnerData, error: winnerError } = await supabase
          .from('tournament_winners')
          .insert({
            tournament_id: tournamentId,
            user_id: userId,
            position: position,
            prize_amount: amount,
            score: userResult?.final_score || 0,
            time_taken: userResult?.time_taken || 0,
            correct_answers: userResult?.correct_answers || 0,
            created_at: new Date().toISOString()
          })
          .select();

        if (winnerError) {
          console.error('❌ Error recording winner:', winnerError);
          throw winnerError;
        } else {
          console.log('✅ Winner recorded in leaderboard:', winnerData);
        }
      }

      // Record transaction
      const { data: transactionData, error: transactionError } = await supabase
        .from('transactions')
        .insert({
          user_id: userId,
          type: 'tournament_win',
          amount: amount,
          status: 'completed',
          description: `🏆 Tournament Prize - ${position === 1 ? '1st' : position === 2 ? '2nd' : position === 3 ? '3rd' : position + 'th'} Place: ${tournament?.title}`,
          reference: `tournament_${tournamentId}_prize_${position}_${Date.now()}`,
          created_at: new Date().toISOString()
        })
        .select();

      if (transactionError) {
        console.error('⚠️ Error recording transaction:', transactionError);
      } else {
        console.log('✅ Transaction recorded:', transactionData);
      }

      setRewardSuccess(true);
      console.log('✅ Winner rewarded successfully!');
      console.log('✅ New wallet_balance: ₦' + newWalletBalance);
      console.log('✅ New total_winnings: ₦' + newTotalWinnings);
      console.log('✅ Winner added to leaderboard!');

      // ✅ NEW: Force a small delay to ensure database updates propagate
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error: any) {
      console.error('❌ Error rewarding winner:', error);
      setError('Prize awarded but there was an issue updating your balance. Please contact support.');
    }
  };

  // ✅ NEW: Share result card
  const shareResults = async (platform: 'whatsapp' | 'twitter' | 'facebook' | 'download') => {
    if (!resultCardRef.current) return;

    try {
      // Generate image from result card
      const canvas = await html2canvas(resultCardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false
      });

      const imageUrl = canvas.toDataURL('image/png');
      
      // ✅ FIX: Change domain to winwize.ng
      const shareText = isWinner 
        ? `🎉 I just won ${rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : rank + 'th'} place in ${tournament?.title}! Prize: ₦${prizeAmount.toLocaleString()} 💰\n\nJoin WinWize and compete for cash prizes! 🏆`
        : `I just competed in ${tournament?.title} on WinWize! 🎮\n\nScore: ${userResult?.final_score || 0} | Rank: #${rank}\n\nJoin me and compete for real cash prizes! 💰`;

      const shareUrl = 'https://winwize.ng';

      if (platform === 'download') {
        // Download image
        const link = document.createElement('a');
        link.download = `winwize-result-${Date.now()}.png`;
        link.href = imageUrl;
        link.click();
      } else {
        // ✅ NEW: Convert canvas to blob for sharing
        canvas.toBlob(async (blob) => {
          if (!blob) {
            console.error('Failed to create image blob');
            return;
          }

          // Try to use Web Share API if available (works on mobile)
          if (navigator.share && navigator.canShare) {
            try {
              const file = new File([blob], 'winwize-result.png', { type: 'image/png' });
              const shareData: any = {
                title: 'WinWize Tournament Result',
                text: shareText,
                url: shareUrl
              };

              // Check if files can be shared
              if (navigator.canShare({ files: [file] })) {
                shareData.files = [file];
              }

              await navigator.share(shareData);
              return;
            } catch (err) {
              console.log('Web Share API failed, falling back to platform-specific sharing');
            }
          }

          // Fallback to platform-specific sharing
          if (platform === 'whatsapp') {
            // For WhatsApp, open with text and link
            const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText + '\n\n' + shareUrl)}`;
            window.open(whatsappUrl, '_blank');
            
            // Show message to user about downloading image
            alert('💡 Tip: Download the image first, then attach it to your WhatsApp message!');
          } else if (platform === 'twitter') {
            // For Twitter, open with text and link
            const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
            window.open(twitterUrl, '_blank');
            
            // Show message to user about downloading image
            alert('💡 Tip: Download the image first, then attach it to your tweet!');
          } else if (platform === 'facebook') {
            // For Facebook, open with link
            const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(shareText)}`;
            window.open(facebookUrl, '_blank');
            
            // Show message to user about downloading image
            alert('💡 Tip: Download the image first, then attach it to your Facebook post!');
          }
        }, 'image/png');
      }
    } catch (error) {
      console.error('Error sharing results:', error);
      alert('Failed to share results. Please try again.');
    }
  };

  const handleViewLeaderboard = () => {
    navigate('/leaderboard');
  };

  const handleBackToDashboard = () => {
    navigate('/dashboard');
  };

  // 💪 Get encouraging message based on performance
  const getEncouragingMessage = () => {
    if (isWinner) {
      return `🎊 CONGRATULATIONS! You won ${rank === 1 ? '1st' : rank === 2 ? '2nd' : rank === 3 ? '3rd' : rank + 'th'} place! Your prize has been added to your wallet!`;
    }
    
    if (rank === 1) {
      return '🥇 INCREDIBLE! You came in 1st place! Outstanding performance!';
    }
    
    if (rank === 2) {
      return '🥈 FANTASTIC! You came in 2nd place! So close to the top!';
    }
    
    if (rank === 3) {
      return '🥉 EXCELLENT! You came in 3rd place! Great job!';
    }
    
    if (rank <= 5) {
      return '🌟 GREAT JOB! You finished in the top 5! Keep it up!';
    }
    
    if (rank <= 10) {
      return '💪 WELL DONE! You made it to the top 10! You\'re getting better!';
    }
    
    const percentage = (userResult?.correct_answers || 0) / (tournament?.number_of_questions || 1) * 100;
    
    if (percentage >= 70) {
      return '🎯 SOLID PERFORMANCE! You got most questions right! Keep practicing!';
    }
    
    if (percentage >= 50) {
      return '📚 GOOD EFFORT! You\'re improving! Practice makes perfect!';
    }
    
    return '💪 DON\'T GIVE UP! Every game makes you stronger! Keep learning and you\'ll win next time!';
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-xl font-bold text-gray-700">Loading Results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50 p-4">
        <div className="text-center max-w-md mx-auto p-8 bg-white rounded-3xl shadow-2xl">
          <div className="text-6xl mb-4">😕</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Oops!</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={handleBackToDashboard}
            className="px-8 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-2xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ✅ FIX: Calculate accuracy based on GAME QUESTIONS, not total questions
  const gameQuestionCount = tournament?.game_questions || tournament?.number_of_questions || 10;
  const correctCount = userResult?.correct_answers || 0;
  const wrongCount = userResult?.wrong_answers || 0;
  
  // ✅ CRITICAL FIX: Wrong count should be calculated as (game questions - correct answers)
  // This ensures the total always equals the game question count
  const actualWrongCount = Math.max(0, gameQuestionCount - correctCount);
  
  const accuracy = gameQuestionCount > 0 ? Math.round((correctCount / gameQuestionCount) * 100) : 0;
  
  // ✅ FIX: Get time_taken properly from userResult
  const timeTakenSeconds = userResult?.time_taken || 0;
  const timeTakenMinutes = Math.floor(timeTakenSeconds / 60);
  const timeTakenSecondsRemainder = timeTakenSeconds % 60;

  console.log('📊 ===== DISPLAY STATS =====');
  console.log('Game questions:', gameQuestionCount);
  console.log('Correct count:', correctCount);
  console.log('Wrong count (from DB):', wrongCount);
  console.log('Actual wrong count (calculated):', actualWrongCount);
  console.log('Total (correct + wrong):', correctCount + actualWrongCount);
  console.log('Accuracy:', accuracy + '%');
  console.log('Time taken (seconds):', timeTakenSeconds);
  console.log('Time taken (formatted):', `${timeTakenMinutes}:${String(timeTakenSecondsRemainder).padStart(2, '0')}`);
  console.log('===========================');

  return (
    <div className={`min-h-screen py-4 sm:py-8 px-4 overflow-y-auto ${
      isWinner 
        ? 'bg-gradient-to-br from-amber-100 via-yellow-200 to-amber-300' 
        : 'bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50'
    }`}>
      {/* 🎊 CONFETTI FOR WINNERS - MORE CONFETTI! */}
      {showConfetti && isWinner && <Confetti />}

      <div className="max-w-4xl mx-auto">
        {/* ✅ SHAREABLE RESULT CARD - Hidden but rendered for screenshot */}
        <div 
          ref={resultCardRef}
          className="fixed -left-[9999px] w-[600px] bg-white rounded-3xl shadow-2xl overflow-hidden"
        >
          {/* Card Header */}
          <div className={`p-8 text-center ${
            isWinner 
              ? 'bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600' 
              : 'bg-gradient-to-br from-emerald-500 to-teal-500'
          }`}>
            <div className="text-6xl mb-4">
              {isWinner ? '🏆' : rank <= 3 ? '🥇' : '🎯'}
            </div>
            <h1 className="text-4xl font-bold text-white mb-2">
              {isWinner ? 'WINNER!' : `#${rank}`}
            </h1>
            <p className="text-xl text-white/90">{tournament?.title}</p>
          </div>

          {/* Card Body */}
          <div className="p-8">
            {/* Prize Amount (if winner) */}
            {isWinner && (
              <div className="bg-gradient-to-br from-amber-50 to-yellow-100 rounded-2xl p-6 mb-6 text-center border-2 border-amber-300">
                <div className="text-sm text-amber-700 mb-2">Prize Won</div>
                <div className="text-5xl font-bold text-amber-900">₦{prizeAmount.toLocaleString()}</div>
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-blue-50 rounded-xl p-4 text-center border-2 border-blue-200">
                <div className="text-sm text-gray-600 mb-1">Rank</div>
                <div className="text-3xl font-bold text-blue-600">#{rank}</div>
              </div>
              <div className="bg-purple-50 rounded-xl p-4 text-center border-2 border-purple-200">
                <div className="text-sm text-gray-600 mb-1">Participants</div>
                <div className="text-3xl font-bold text-purple-600">{totalParticipants}</div>
              </div>
              <div className="bg-green-50 rounded-xl p-4 text-center border-2 border-green-200">
                <div className="text-sm text-gray-600 mb-1">Correct</div>
                <div className="text-3xl font-bold text-green-600">{correctCount}</div>
              </div>
              <div className="bg-red-50 rounded-xl p-4 text-center border-2 border-red-200">
                <div className="text-sm text-gray-600 mb-1">Wrong</div>
                <div className="text-3xl font-bold text-red-600">{actualWrongCount}</div>
              </div>
            </div>

            {/* Footer */}
            <div className="text-center pt-6 border-t-2 border-gray-200">
              <div className="text-2xl font-bold text-gray-900 mb-2">WinWize</div>
              <div className="text-sm text-gray-600">Play. Compete. Win Real Cash!</div>
              <div className="text-xs text-gray-500 mt-2">winwize.ng</div>
            </div>
          </div>
        </div>

        {/* 🎉 HEADER WITH CELEBRATION */}
        <div className="text-center mb-4 sm:mb-6">
          <div className={`w-20 h-20 sm:w-32 sm:h-32 mx-auto mb-3 sm:mb-4 rounded-full flex items-center justify-center shadow-2xl ${
            isWinner 
              ? 'bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 animate-bounce' 
              : rank <= 3
              ? 'bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-600'
              : 'bg-gradient-to-br from-gray-400 to-gray-500'
          }`}>
            <i className={`${
              isWinner ? 'ri-trophy-fill' : 
              rank === 1 ? 'ri-medal-fill' :
              rank === 2 ? 'ri-medal-2-fill' :
              rank === 3 ? 'ri-medal-line' :
              'ri-close-circle-line'
            } text-4xl sm:text-6xl text-white`}></i>
          </div>
          
          <h1 className="text-2xl sm:text-4xl font-bold text-gray-900 mb-2">
            {isWinner ? '🎉 YOU WON! 🎉' : 
             rank === 1 ? '🥇 CHAMPION! 🥇' :
             rank === 2 ? '🥈 RUNNER-UP! 🥈' :
             rank === 3 ? '🥉 THIRD PLACE! 🥉' :
             '❌ You Didn\'t Win This Time'}
          </h1>
          
          <p className="text-base sm:text-xl text-gray-700 font-semibold mb-2">
            {tournament?.title}
          </p>
          
          <p className="text-sm sm:text-lg text-gray-600 px-4">
            {getEncouragingMessage()}
          </p>
        </div>

        {/* ✅ NEW: CLEAR "YOU DIDN'T WIN" MESSAGE FOR NON-WINNERS */}
        {!isWinner && (
          <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl sm:rounded-3xl shadow-xl p-4 sm:p-8 mb-4 sm:mb-6 text-center border-4 border-gray-300">
            <div className="text-5xl sm:text-7xl mb-3 sm:mb-4">😔</div>
            <h2 className="text-2xl sm:text-4xl font-bold text-gray-800 mb-2 sm:mb-3">You Didn't Win</h2>
            <p className="text-base sm:text-xl text-gray-700 mb-4">
              {correctCount === 0 
                ? 'You didn\'t answer any questions correctly. Keep practicing!' 
                : rank > (tournament?.number_of_winners || 1)
                ? `You ranked #${rank} out of ${totalParticipants} players. Only the top ${tournament?.number_of_winners || 1} ${(tournament?.number_of_winners || 1) === 1 ? 'player wins' : 'players win'}.`
                : 'Better luck next time!'}
            </p>
            <div className="bg-white/50 rounded-xl p-4 inline-block">
              <p className="text-sm sm:text-base text-gray-600 font-semibold">
                💪 Don't give up! Practice more and you'll win next time!
              </p>
            </div>
          </div>
        )}

        {/* 🏆 WINNER PRIZE CARD - HUGE AND EXCITING! - ONLY FOR WINNERS */}
        {isWinner && (
          <div className="bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 rounded-2xl sm:rounded-3xl shadow-2xl p-4 sm:p-8 mb-4 sm:mb-6 text-center border-4 border-amber-300 transform hover:scale-105 transition-transform">
            <div className="text-5xl sm:text-7xl mb-3 sm:mb-4 animate-bounce">🏆</div>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mb-2 sm:mb-3">CONGRATULATIONS!</h2>
            <p className="text-lg sm:text-2xl text-amber-50 mb-4 sm:mb-6">
              You're a Tournament Winner! 
              <br />
              <span className="text-base sm:text-xl">
                {rank === 1 ? '🥇 1st Place' : rank === 2 ? '🥈 2nd Place' : rank === 3 ? '🥉 3rd Place' : `🏅 ${rank}th Place`}
              </span>
            </p>
            
            <div className="bg-white/20 backdrop-blur-sm rounded-xl sm:rounded-2xl p-4 sm:p-8 mb-3 sm:mb-4">
              <p className="text-sm sm:text-lg text-amber-50 mb-2">Your Prize</p>
              <p className="text-4xl sm:text-6xl font-bold text-white mb-2 sm:mb-3">₦{prizeAmount.toLocaleString()}</p>
              {rewardSuccess && (
                <div className="flex items-center justify-center gap-2 text-white text-sm sm:text-lg bg-white/20 rounded-lg sm:rounded-xl py-2 sm:py-3 px-3 sm:px-4">
                  <i className="ri-check-circle-fill text-xl sm:text-2xl"></i>
                  <span className="font-bold">✅ Added to your wallet!</span>
                </div>
              )}
            </div>
            
            <p className="text-amber-50 text-xs sm:text-base">
              🎊 Your prize has been credited to your account! Check your wallet now!
            </p>
          </div>
        )}

        {/* 📊 PERFORMANCE STATS CARD */}
        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden mb-4 sm:mb-6">
          {/* Header */}
          <div className={`px-4 sm:px-6 py-3 sm:py-4 text-center ${
            isWinner 
              ? 'bg-gradient-to-r from-amber-500 to-yellow-600'
              : rank <= 3
              ? 'bg-gradient-to-r from-emerald-400 to-teal-500'
              : 'bg-gradient-to-r from-gray-500 to-gray-600'
          }`}>
            <h2 className="text-xl sm:text-3xl font-bold text-white">Your Performance</h2>
          </div>

          {/* Stats Grid */}
          <div className="p-3 sm:p-6">
            {/* 🏅 RANK - BIG AND PROMINENT */}
            <div className={`rounded-xl sm:rounded-3xl p-4 sm:p-8 text-center mb-3 sm:mb-6 border-2 sm:border-4 ${
              rank === 1 ? 'bg-gradient-to-br from-amber-50 to-yellow-100 border-amber-300' :
              rank === 2 ? 'bg-gradient-to-br from-gray-50 to-gray-100 border-gray-300' :
              rank === 3 ? 'bg-gradient-to-br from-orange-50 to-amber-100 border-orange-300' :
              'bg-gradient-to-br from-gray-50 to-gray-100 border-gray-200'
            }`}>
              <div className="text-4xl sm:text-6xl mb-2 sm:mb-3">
                {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '📊'}
              </div>
              <p className="text-sm sm:text-lg text-gray-600 mb-1 sm:mb-2 font-semibold">Your Position</p>
              <p className={`text-4xl sm:text-6xl font-bold mb-1 sm:mb-2 ${
                rank === 1 ? 'text-amber-600' :
                rank === 2 ? 'text-gray-600' :
                rank === 3 ? 'text-orange-600' :
                'text-gray-600'
              }`}>#{rank}</p>
              <p className="text-base sm:text-xl text-gray-500 font-semibold">
                out of {totalParticipants} {totalParticipants === 1 ? 'qualified player' : 'qualified players'}
              </p>
              {!isWinner && (
                <div className="mt-3 sm:mt-4 bg-red-100 border-2 border-red-300 rounded-lg p-2 sm:p-3">
                  <p className="text-xs sm:text-sm text-red-700 font-bold">
                    ❌ Not in winning positions (Top {tournament?.number_of_winners || 1})
                  </p>
                </div>
              )}
            </div>

            {/* ✅❌ CORRECT AND WRONG ANSWERS - SHOW PROPER COUNTS */}
            <div className="grid grid-cols-2 gap-2 sm:gap-4 mb-3 sm:mb-4">
              {/* Correct Answers */}
              <div className="bg-gradient-to-br from-emerald-100 to-green-100 rounded-lg sm:rounded-2xl p-3 sm:p-6 text-center border-2 sm:border-4 border-emerald-300 shadow-lg">
                <div className="text-4xl sm:text-6xl mb-1 sm:mb-2">✅</div>
                <p className="text-xs sm:text-base text-gray-700 mb-1 font-bold">Correct</p>
                <p className="text-3xl sm:text-5xl font-bold text-emerald-600 mb-1">{correctCount}</p>
                <p className="text-xs sm:text-sm text-gray-600">
                  {accuracy}% accuracy
                </p>
              </div>

              {/* Wrong Answers */}
              <div className="bg-gradient-to-br from-red-100 to-orange-100 rounded-lg sm:rounded-2xl p-3 sm:p-6 text-center border-2 sm:border-4 border-red-300 shadow-lg">
                <div className="text-4xl sm:text-6xl mb-1 sm:mb-2">❌</div>
                <p className="text-xs sm:text-base text-gray-700 mb-1 font-bold">Wrong</p>
                <p className="text-3xl sm:text-5xl font-bold text-red-600 mb-1">{actualWrongCount}</p>
                <p className="text-xs sm:text-sm text-gray-600">
                  {gameQuestionCount > 0 ? Math.round((actualWrongCount / gameQuestionCount) * 100) : 0}% missed
                </p>
              </div>
            </div>

            {/* ✅ FIX: Show total questions answered properly */}
            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-lg sm:rounded-2xl p-3 sm:p-4 text-center border-2 border-blue-200 mb-3 sm:mb-4">
              <p className="text-sm sm:text-base text-gray-700 font-semibold">
                📝 Total Questions: <span className="text-blue-600 font-bold">{gameQuestionCount}</span>
              </p>
              <p className="text-xs sm:text-sm text-gray-600 mt-1">
                ✅ Correct: <span className="font-bold text-emerald-600">{correctCount}</span> | 
                ❌ Wrong: <span className="font-bold text-red-600">{actualWrongCount}</span>
              </p>
              {totalQualified > 0 && (
                <p className="text-xs sm:text-sm text-gray-600 mt-2">
                  🏆 <span className="font-bold text-emerald-600">{totalQualified}</span> out of <span className="font-bold">{totalCompleted || totalQualified}</span> players qualified (1+ correct answer)
                </p>
              )}
            </div>

            {/* Time Taken */}
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg sm:rounded-2xl p-3 sm:p-6 text-center border-2 border-purple-200">
              <div className="text-3xl sm:text-5xl mb-1 sm:mb-2">⏱️</div>
              <p className="text-xs sm:text-sm text-gray-600 mb-1 font-semibold">Time Taken</p>
              <p className="text-2xl sm:text-4xl font-bold text-purple-600">
                {timeTakenMinutes}:{String(timeTakenSecondsRemainder).padStart(2, '0')}
              </p>
              <p className="text-xs text-gray-500 mt-1">minutes</p>
            </div>
          </div>
        </div>

        {/* 💪 MOTIVATIONAL MESSAGE CARD - DIFFERENT FOR WINNERS AND NON-WINNERS */}
        <div className={`rounded-xl sm:rounded-3xl p-4 sm:p-8 mb-4 sm:mb-6 text-center shadow-xl ${
          isWinner 
            ? 'bg-gradient-to-br from-amber-100 to-yellow-100 border-2 sm:border-4 border-amber-300'
            : rank <= 5
            ? 'bg-gradient-to-br from-emerald-100 to-teal-100 border-2 sm:border-4 border-emerald-300'
            : 'bg-gradient-to-br from-gray-100 to-gray-200 border-2 sm:border-4 border-gray-300'
        }`}>
          <div className="text-3xl sm:text-5xl mb-2 sm:mb-3">
            {isWinner ? '🎊' : rank <= 5 ? '🌟' : '💪'}
          </div>
          <p className={`text-lg sm:text-2xl font-bold mb-2 ${
            isWinner ? 'text-amber-800' : rank <= 5 ? 'text-emerald-800' : 'text-gray-800'
          }`}>
            {isWinner 
              ? 'You\'re a Tournament Champion!' 
              : rank <= 5 
              ? 'Outstanding Performance!' 
              : 'Keep Going, Champion!'}
          </p>
          <p className={`text-sm sm:text-lg ${
            isWinner ? 'text-amber-700' : rank <= 5 ? 'text-emerald-700' : 'text-gray-700'
          }`}>
            {isWinner 
              ? 'Your prize has been credited to your wallet. Check it out and celebrate your victory!' 
              : rank <= 5 
              ? 'You were so close to winning! Keep practicing and you\'ll be a champion soon!' 
              : 'Every game makes you better! Learn from this experience and come back stronger!'}
          </p>
        </div>

        {/* ✅ SHARE RESULTS SECTION */}
        <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden mb-4 sm:mb-6">
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 px-4 sm:px-6 py-3 sm:py-4 text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-white">📱 Share Your Results</h2>
            <p className="text-sm text-white/90 mt-1">Show off your achievement!</p>
          </div>

          <div className="p-4 sm:p-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              {/* WhatsApp */}
              <button
                onClick={() => shareResults('whatsapp')}
                className="bg-gradient-to-br from-green-500 to-green-600 text-white p-4 sm:p-6 rounded-xl hover:shadow-xl transition-all cursor-pointer group"
              >
                <i className="ri-whatsapp-line text-3xl sm:text-4xl mb-2 group-hover:scale-110 transition-transform"></i>
                <div className="text-sm sm:text-base font-bold">WhatsApp</div>
              </button>

              {/* Twitter */}
              <button
                onClick={() => shareResults('twitter')}
                className="bg-gradient-to-br from-blue-400 to-blue-500 text-white p-4 sm:p-6 rounded-xl hover:shadow-xl transition-all cursor-pointer group"
              >
                <i className="ri-twitter-x-line text-3xl sm:text-4xl mb-2 group-hover:scale-110 transition-transform"></i>
                <div className="text-sm sm:text-base font-bold">Twitter</div>
              </button>

              {/* Facebook */}
              <button
                onClick={() => shareResults('facebook')}
                className="bg-gradient-to-br from-blue-600 to-blue-700 text-white p-4 sm:p-6 rounded-xl hover:shadow-xl transition-all cursor-pointer group"
              >
                <i className="ri-facebook-circle-line text-3xl sm:text-4xl mb-2 group-hover:scale-110 transition-transform"></i>
                <div className="text-sm sm:text-base font-bold">Facebook</div>
              </button>

              {/* Download */}
              <button
                onClick={() => shareResults('download')}
                className="bg-gradient-to-br from-gray-600 to-gray-700 text-white p-4 sm:p-6 rounded-xl hover:shadow-xl transition-all cursor-pointer group"
              >
                <i className="ri-download-line text-3xl sm:text-4xl mb-2 group-hover:scale-110 transition-transform"></i>
                <div className="text-sm sm:text-base font-bold">Download</div>
              </button>
            </div>

            <p className="text-center text-sm text-gray-600 mt-4">
              Share your results and invite friends to join WinWize!
            </p>
          </div>
        </div>

        {/* 🎮 ACTION BUTTONS */}
        <div className="space-y-3 pb-4 sm:pb-6">
          {isWinner && (
            <button
              onClick={() => navigate('/wallet')}
              className="w-full px-4 sm:px-6 py-3 sm:py-4 bg-gradient-to-r from-amber-500 to-yellow-600 text-white rounded-xl sm:rounded-2xl font-bold text-base sm:text-xl hover:shadow-2xl transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 sm:gap-3 animate-pulse"
            >
              <i className="ri-wallet-3-line text-xl sm:text-3xl"></i>
              Check Your Wallet - ₦{prizeAmount.toLocaleString()} Added!
            </button>
          )}
          
          <button
            onClick={handleViewLeaderboard}
            className="w-full px-4 sm:px-6 py-3 sm:py-4 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl sm:rounded-2xl font-bold text-base sm:text-xl hover:shadow-2xl transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 sm:gap-3"
          >
            <i className="ri-trophy-line text-xl sm:text-3xl"></i>
            View Full Leaderboard
          </button>

          <button
            onClick={handleBackToDashboard}
            className="w-full px-4 sm:px-6 py-3 sm:py-4 bg-white text-gray-700 rounded-xl sm:rounded-2xl font-bold text-base sm:text-xl hover:shadow-xl transition-all cursor-pointer whitespace-nowrap border-2 border-gray-200 flex items-center justify-center gap-2 sm:gap-3"
          >
            <i className="ri-home-line text-xl sm:text-3xl"></i>
            Back to Dashboard
          </button>
        </div>
      </div>

      {/* 🎨 CSS for Confetti Animation */}
      <style>{`
        @keyframes confetti {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(720deg);
            opacity: 0;
          }
        }
        .animate-confetti {
          animation: confetti linear forwards;
        }
      `}</style>
    </div>
  );
}
