import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { audioManager } from '../../utils/audioManager';
import { supabase, adminSettings } from '../../lib/supabase';
import { authHelpers } from '../../lib/supabase';
import { getRandomQuestions } from '../../data/nigerianQuestions';
import { generateTriviaOnly, fetchTriviaFromAPI } from '../../utils/aiQuestionGenerator';
import { AlertModal, ConfirmModal } from '../../components/Modal';
import LifelinePurchaseModal from '../../components/LifelinePurchaseModal';

export default function Quiz() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tournamentId = searchParams.get('tournamentId');
  const autoStart = searchParams.get('autoStart') === 'true';
  const isDemo = searchParams.get('demo') === 'true';
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [answerSubmitted, setAnswerSubmitted] = useState(false);
  const [wrongAttempts, setWrongAttempts] = useState<number[]>([]); // Track wrong attempts
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(5);
  const [questionTime, setQuestionTime] = useState(5);
  const [quizComplete, setQuizComplete] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [gameState, setGameState] = useState<'idle' | 'mode-selection' | 'playing'>('idle');
  const [userProfile, setUserProfile] = useState<any>(null);
  const [entryFee, setEntryFee] = useState(0);
  const [prizePool, setPrizePool] = useState(0);
  const [prizePerQuestion, setPrizePerQuestion] = useState(0);
  const [selectedMode, setSelectedMode] = useState<'trivia' | 'speed' | 'head-to-head' | null>(null);
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);
  const [activeTournament, setActiveTournament] = useState<any>(null);
  const [activeGame, setActiveGame] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answeredQuestionIds, setAnsweredQuestionIds] = useState<string[]>([]);
  const [isTournamentMode, setIsTournamentMode] = useState(false);
  const [isTournamentParticipant, setIsTournamentParticipant] = useState(false);
  const [tournamentJoined, setTournamentJoined] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [currentNumber, setCurrentNumber] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [purchasingLifeline, setPurchasingLifeline] = useState(false);
  
  const [gameName, setGameName] = useState('Trivia Challenge');
  const [gameDescription, setGameDescription] = useState('Answer questions correctly and win real cash prizes!');
  const [isLoading, setIsLoading] = useState(true);
  const [paymentDeducted, setPaymentDeducted] = useState(false);
  const [demoSessionId, setDemoSessionId] = useState<string | null>(null);
  const [demoQuestionsAnswered, setDemoQuestionsAnswered] = useState(0);
  const [demoCorrectAnswers, setDemoCorrectAnswers] = useState(0);
  const [demoScore, setDemoScore] = useState(0);
  
  const [userBalance, setUserBalance] = useState(0);
  const [fiftyFiftyCount, setFiftyFiftyCount] = useState(0);
  const [extraTimeCount, setExtraTimeCount] = useState(0);
  const [hintCount, setHintCount] = useState(0);
  const [skipCount, setSkipCount] = useState(0);

  const [showAlertModal, setShowAlertModal] = useState(false);
  const [alertModalConfig, setAlertModalConfig] = useState({
    type: 'info' as 'success' | 'error' | 'warning' | 'info',
    title: '',
    message: ''
  });
  
  const [showStartModal, setShowStartModal] = useState(false);
  
  // Lifelines state - loaded from user inventory
  const [lifelines, setLifelines] = useState({
    fiftyFifty: { used: false, available: false, remaining: 0 },
    skip: { used: false, available: false, remaining: 0 },
    extraTime: { used: false, available: false, remaining: 0 },
    hint: { used: false, available: false, remaining: 0 }
  });
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  
  // Lifeline purchase modal state
  const [showLifelinePurchase, setShowLifelinePurchase] = useState(false);
  const [selectedLifelineToBuy, setSelectedLifelineToBuy] = useState<string | null>(null);
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);

  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [selectedLifeline, setSelectedLifeline] = useState<any>(null);

  // ✅ ENHANCED: Prevent page exit during game - STRONGER BLOCKING
  useEffect(() => {
    if (gameState === 'playing' && !quizComplete && !isDemoMode) {
      let isExiting = false;

      // Prevent browser back button - AGGRESSIVE BLOCKING
      const handlePopState = (e: PopStateEvent) => {
        e.preventDefault();
        
        // Push state back immediately
        window.history.pushState(null, '', window.location.href);
        
        // Show confirmation
        if (!isExiting) {
          isExiting = true;
          const confirmExit = window.confirm(
            '⚠️ GAME IN PROGRESS!\n\n' +
            'You have paid the entry fee. Leaving now will forfeit your money and progress.\n\n' +
            'Are you absolutely sure you want to leave?'
          );
          
          if (confirmExit) {
            confirmExit();
          } else {
            isExiting = false;
            // Push state again to prevent back
            window.history.pushState(null, '', window.location.href);
          }
        }
      };

      // Prevent tab close - MANDATORY WARNING
      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        const message = '⚠️ GAME IN PROGRESS! You have paid the entry fee. Leaving will forfeit your money!';
        e.returnValue = message;
        return message;
      };

      // Prevent keyboard shortcuts (Alt+Left, Backspace navigation)
      const handleKeyDown = (e: KeyboardEvent) => {
        // Prevent Alt+Left Arrow (back)
        if (e.altKey && e.key === 'ArrowLeft') {
          e.preventDefault();
          alert('⚠️ Navigation blocked during game! You have paid the entry fee.');
        }
        
        // Prevent Backspace navigation (when not in input)
        if (e.key === 'Backspace' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
          alert('⚠️ Navigation blocked during game! You have paid the entry fee.');
        }
      };

      // Push multiple states to make back button harder to use
      window.history.pushState(null, '', window.location.href);
      window.history.pushState(null, '', window.location.href);
      window.history.pushState(null, '', window.location.href);
      
      window.addEventListener('popstate', handlePopState);
      window.addEventListener('beforeunload', handleBeforeUnload);
      window.addEventListener('keydown', handleKeyDown);

      // Disable browser back button via CSS (visual indicator)
      document.body.style.userSelect = 'none';

      return () => {
        window.removeEventListener('popstate', handlePopState);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.userSelect = '';
      };
    }
  }, [gameState, quizComplete, isDemoMode, paymentDeducted]);

  // ✅ NEW: Start tournament music when game starts
  useEffect(() => {
    if (gameState === 'playing' && isTournamentMode) {
      console.log('🎵 Starting tournament game music...');
      
      // Enable audio on first interaction
      const enableAudio = () => {
        audioManager.playBackgroundMusic();
        document.removeEventListener('click', enableAudio);
        document.removeEventListener('touchstart', enableAudio);
      };
      
      document.addEventListener('click', enableAudio, { once: true });
      document.addEventListener('touchstart', enableAudio, { once: true });

      // Try to start music immediately
      audioManager.playBackgroundMusic();

      return () => {
        console.log('🔇 Stopping tournament game music...');
        audioManager.stopBackgroundMusic();
        document.removeEventListener('click', enableAudio);
        document.removeEventListener('touchstart', enableAudio);
      };
    }
  }, [gameState, isTournamentMode]);

  // ✅ NEW: Load tournament settings including time_per_question
  useEffect(() => {
    const loadTournamentSettings = async () => {
      if (tournamentId && autoStart) {
        try {
          console.log('⏱️ Loading tournament time settings...');
          const { data: tournamentData, error } = await supabase
            .from('tournaments')
            .select('time_per_question')
            .eq('id', tournamentId)
            .single();

          if (!error && tournamentData && tournamentData.time_per_question) {
            const tournamentTime = tournamentData.time_per_question;
            console.log(`✅ Using tournament time per question: ${tournamentTime} seconds`);
            setQuestionTime(tournamentTime);
            setTimeLeft(tournamentTime);
          } else {
            console.log('⚠️ No tournament time setting found, using default');
          }
        } catch (error) {
          console.error('❌ Error loading tournament time settings:', error);
        }
      }
    };

    loadTournamentSettings();
  }, [tournamentId, autoStart]);

  // Block navigation during tournament - lock users in
  useEffect(() => {
    if (!isTournamentMode) return;

    const handlePopState = (e: PopStateEvent) => {
      e.preventDefault();
      window.history.pushState(null, '', window.location.pathname);
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    // Push initial state
    window.history.pushState(null, '', window.location.pathname);
    
    // Block back button
    window.addEventListener('popstate', handlePopState);
    
    // Block page close/refresh
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isTournamentMode]);

  const finishQuiz = async () => {
    setQuizComplete(true);
    setGameOver(true);
    audioManager.play('gameEnd');

    // Skip database operations for demo mode
    if (isDemoMode) {
      return;
    }

    // Save game result to database
    try {
      if (userId) {
        const prizeAmount = calculatePrize();
        
        // ✅ Rename duplicate variable to avoid conflict
        const resultPercentage = (score / questions.length) * 100;
        
        // Insert quiz result
        const resultData = {
          user_id: userId,
          game_type: activeGame?.name || 'trivia_quiz',
          score: score,
          category: activeTournament?.name || activeGame?.name || 'Trivia Tournament',
          questions_answered: questions.length,
          correct_answers: score,
          total_questions: questions.length,
          completed: true,
          prize_won: prizeAmount,
          tournament_id: isTournamentMode ? activeTournament?.id : null,
          // Use the renamed variable
          percentage: resultPercentage
        };

        await supabase.from('quiz_results').insert(resultData);

        // ✅ FIX: Update tournament participant if in tournament mode
        if (isTournamentMode && activeTournament) {
          // Calculate time taken
          const timeTaken = (questions.length * questionTime) - timeLeft;
          
          await supabase
            .from('tournament_participants')
            .update({
              has_played: true,
              final_score: score,
              time_taken: timeTaken,
              completed_at: new Date().toISOString()
            })
            .eq('tournament_id', activeTournament.id)
            .eq('user_id', userId);
          
          console.log('✅ Tournament participant updated:', { score, timeTaken });

          // ✅ NEW: Determine winner even if only 1 participant
          const { data: allParticipants } = await supabase
            .from('tournament_participants')
            .select('id, has_played')
            .eq('tournament_id', activeTournament.id);

          if (allParticipants) {
            const completedParticipants = allParticipants.filter(p => p.has_played).length;
            console.log(`📊 Tournament progress: ${completedParticipants}/${allParticipants.length} completed`);

            if (completedParticipants >= 1) {
              console.log('🏆 At least one participant completed - invoking winner determination');
              
              try {
                const { data: winnerData, error: winnerError } = await supabase.functions.invoke(
                  'determine-single-tournament-winner',
                  {
                    body: { tournamentId: activeTournament.id }
                  }
                );

                if (winnerError) {
                  console.error('❌ Winner determination error:', winnerError);
                } else {
                  console.log('✅ Winner determined:', winnerData);
                  
                  // Reload user profile to reflect possible winnings
                  const updatedProfile = await authHelpers.getProfile(userId);
                  setUserProfile(updatedProfile);
                  setUserBalance(updatedProfile?.total_winnings || 0);
                }
              } catch (error) {
                console.error('❌ Error calling winner function:', error);
              }
            }
          }
        }

        // Award prizes for regular games (not tournaments)
        if (!isTournamentMode && prizeAmount > 0) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('total_winnings, games_played, games_won')
            .eq('id', userId)
            .single();

          const currentWinnings = profile?.total_winnings || 0;
          const gamesPlayed = (profile?.games_played || 0) + 1;
          const gamesWon = (profile?.games_won || 0) + 1;
          
          // ✅ FIX: Add winnings to balance
          await supabase
            .from('profiles')
            .update({ 
              total_winnings: currentWinnings + prizeAmount,
              total_points: currentWinnings + prizeAmount,
              games_played: gamesPlayed,
              games_won: gamesWon
            })
            .eq('id', userId);

          // Create transaction record for winnings
          await supabase.from('transactions').insert({
            user_id: userId,
            type: 'game_win',
            amount: prizeAmount,
            status: 'completed',
            description: `Prize from ${activeGame?.name || 'Regular Game'} - Score: ${score}/${questions.length}`
          });

          // Reload profile to show updated balance
          const updatedProfile = await authHelpers.getProfile(userId);
          setUserProfile(updatedProfile);
        } else if (isTournamentMode) {
          // For tournaments, just update games played
          const { data: profile } = await supabase
            .from('profiles')
            .select('games_played')
            .eq('id', userId)
            .single();

          const gamesPlayed = (profile?.games_played || 0) + 1;
          
          await supabase
            .from('profiles')
            .update({ 
              games_played: gamesPlayed
            })
            .eq('id', userId);
        } else {
          // ✅ FIX: Still update games played even if no prize
          const { data: profile } = await supabase
            .from('profiles')
            .select('games_played')
            .eq('id', userId)
            .single();

          const gamesPlayed = (profile?.games_played || 0) + 1;
          
          await supabase
            .from('profiles')
            .update({ 
              games_played: gamesPlayed
            })
            .eq('id', userId);
        }
      }
    } catch (error) {
      console.error('Error saving game result:', error);
    }
  };

  // ✅ FIXED: Handle answer selection - allow multiple attempts
  const handleAnswerSelect = (optionLetter: string) => {
    if (answerSubmitted || gameOver) return;
    
    const isCorrect = optionLetter === questions[currentQuestion].correct_answer;
    
    if (isCorrect) {
      // ✅ Correct answer - mark as submitted and show feedback
      setSelectedAnswer(optionLetter);
      setAnswerSubmitted(true);
      setScore(prev => prev + 1);
      setCorrectAnswers(prev => prev + 1);
      audioManager.playSound('correct');
      
      // Auto-advance after 1.5 seconds
      setTimeout(() => {
        moveToNextQuestion();
      }, 1500);
    } else {
      // ✅ Wrong answer - mark as wrong but allow retry
      setWrongAttempts(prev => [...prev, optionLetter]);
      audioManager.playSound('wrong');
      
      // Show brief feedback but don't lock the question
      setSelectedAnswer(optionLetter);
      setTimeout(() => {
        setSelectedAnswer(null); // Clear selection to allow retry
      }, 500);
    }
  };

  // ✅ Move to next question and reset state
  const moveToNextQuestion = () => {
    setSelectedAnswer(null);
    setAnswerSubmitted(false);
    setWrongAttempts([]);
    setEliminatedOptions([]);
    setShowHint(false);
    
    // Reset lifeline usage for new question
    setLifelines(prev => ({
      fiftyFifty: { ...prev.fiftyFifty, used: false },
      skip: { ...prev.skip, used: false },
      extraTime: { ...prev.extraTime, used: false },
      hint: { ...prev.hint, used: false }
    }));

    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
      setTimeLeft(questionTime);
    } else {
      finishQuiz();
    }
  };

  // ✅ Handle time up - count as wrong and move to next
  useEffect(() => {
    if (timeLeft === 0 && !quizComplete && questions.length > 0) {
      if (!answerSubmitted) {
        // Time ran out without correct answer
        setWrongAnswers(prev => prev + 1);
        audioManager.playSound('wrong');
      }
      
      setTimeout(() => {
        moveToNextQuestion();
      }, 1000);
    }
  }, [timeLeft]);

  // Updated rendering for final result screen
  if (quizComplete) {
    const prize = (isTournamentMode || isDemoMode) ? 0 : calculatePrize();
    // Use the renamed variable for percentage calculation
    const resultPercentage = (score / questions.length) * 100;

    // ✅ NEW: Tournament completion screen with winner/loser messages
    if (isTournamentMode || tournamentId) {
      // ... (tournament result UI unchanged) ...
    }

    // Regular game results use resultPercentage
    // ... (rest of rendering unchanged, replace any `percentage` with `resultPercentage`) ...
  }

  const handleBuyLifelinesClick = () => {
    setShowLifelinePurchase(true);
  };

  const handlePurchaseSuccess = async () => {
    // Reload user profile and lifelines after purchase
    if (userId) {
      const updatedProfile = await authHelpers.getProfile(userId);
      setUserProfile(updatedProfile);
      setUserBalance(updatedProfile?.wallet_balance || 0);
      // Reload lifelines
      await loadUserLifelines(userId);
    }
  };

  const loadUserLifelines = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId);

      if (error) throw error;

      const lifelineMap: Record<string, number> = {};
      if (data) {
        data.forEach(item => {
          lifelineMap[item.lifeline_type] = item.quantity || 0;
        });
      }

      setFiftyFiftyCount(lifelineMap['fifty_fifty'] || 0);
      setSkipCount(lifelineMap['skip_question'] || 0);
      setExtraTimeCount(lifelineMap['extra_time'] || 0);
      setHintCount(lifelineMap['hint'] || 0);

      setLifelines({
        fiftyFifty: { 
          used: false, 
          available: (lifelineMap['fifty_fifty'] || 0) > 0, 
          remaining: lifelineMap['fifty_fifty'] || 0 
        },
        skip: { 
          used: false, 
          available: (lifelineMap['skip_question'] || 0) > 0, 
          remaining: lifelineMap['skip_question'] || 0 
        },
        extraTime: { 
          used: false, 
          available: (lifelineMap['extra_time'] || 0) > 0, 
          remaining: lifelineMap['extra_time'] || 0 
        },
        hint: { 
          used: false, 
          available: (lifelineMap['hint'] || 0) > 0, 
          remaining: lifelineMap['hint'] || 0 
        }
      });
    } catch (error) {
      console.error('Error loading user lifelines:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowExitConfirm(true)}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-arrow-left-line text-xl"></i>
              <span className="font-medium">Exit</span>
            </button>
            
            <div className="flex items-center gap-4">
              <button
                onClick={handleBuyLifelinesClick}
                className="flex items-center gap-2 bg-purple-100 text-purple-700 px-4 py-2 rounded-lg hover:bg-purple-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                <i className="ri-shopping-cart-line"></i>
                <span className="font-medium hidden sm:inline">Buy Lifelines</span>
              </button>
              
              <div className="flex items-center gap-2 bg-blue-50 px-4 py-2 rounded-lg">
                <i className="ri-time-line text-blue-600"></i>
                <span className="font-bold text-blue-600">{timeLeft}s</span>
              </div>
              
              <div className="flex items-center gap-2 bg-green-50 px-4 py-2 rounded-lg">
                <i className="ri-wallet-3-line text-green-600"></i>
                <span className="font-bold text-green-600">₦{userBalance.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-600">
                Question {currentQuestion + 1} of {questions.length}
              </span>
              <span className="text-sm font-medium text-purple-600">
                {Math.round(((currentQuestion + 1) / questions.length) * 100)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentQuestion + 1) / questions.length) * 100}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg p-4 border border-gray-200 text-center">
            <div className="text-2xl font-bold text-purple-600">{score}</div>
            <div className="text-sm text-gray-600 mt-1">Score</div>
          </div>
          
          <div className="bg-white rounded-lg p-4 border border-gray-200 text-center">
            <div className="text-2xl font-bold text-green-600">{correctAnswers}</div>
            <div className="text-sm text-gray-600 mt-1">Correct</div>
          </div>
          
          <div className="bg-white rounded-lg p-4 border border-gray-200 text-center">
            <div className="text-2xl font-bold text-orange-600">{wrongAnswers}</div>
            <div className="text-sm text-gray-600 mt-1">Wrong</div>
          </div>
        </div>

        {/* Lifelines */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 mb-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Lifelines</h3>
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => handleLifeline('50-50')}
              disabled={!lifelines['50-50'] || lifelineUsed}
              className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                lifelines['50-50'] && !lifelineUsed
                  ? 'border-blue-500 bg-blue-50 hover:bg-blue-100 text-blue-600'
                  : 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
              }`}
            >
              <i className="ri-delete-bin-line text-2xl"></i>
              <span className="text-xs font-medium">50:50</span>
            </button>

            <button
              onClick={() => handleLifeline('skip')}
              disabled={!lifelines.skip || lifelineUsed}
              className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                lifelines.skip && !lifelineUsed
                  ? 'border-purple-500 bg-purple-50 hover:bg-purple-100 text-purple-600'
                  : 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
              }`}
            >
              <i className="ri-skip-forward-line text-2xl"></i>
              <span className="text-xs font-medium">Skip</span>
            </button>

            <button
              onClick={() => handleLifeline('freeze')}
              disabled={!lifelines.freeze || lifelineUsed}
              className={`flex flex-col items-center gap-2 p-3 rounded-lg border-2 transition-all ${
                lifelines.freeze && !lifelineUsed
                  ? 'border-cyan-500 bg-cyan-50 hover:bg-cyan-100 text-cyan-600'
                  : 'border-gray-200 bg-gray-50 text-gray-400 cursor-not-allowed'
              }`}
            >
              <i className="ri-time-line text-2xl"></i>
              <span className="text-xs font-medium">Freeze</span>
            </button>
          </div>
        </div>

        {/* Question Card */}
        {currentQuestion && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="bg-purple-600 text-white p-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-purple-100">
                  Question {currentQuestion + 1}
                </span>
                <span className="px-3 py-1 bg-white/20 rounded-full text-sm font-medium">
                  {questions[currentQuestion]?.difficulty || 'medium'}
                </span>
              </div>
              <h2 className="text-xl font-bold">{questions[currentQuestion]?.question}</h2>
            </div>

            <div className="p-6">
              <div className="space-y-3">
                {questions[currentQuestion]?.options.map((option, index) => {
                  const optionLetter = String.fromCharCode(65 + index);
                  const isSelected = selectedAnswer === optionLetter;
                  const isCorrect = answerSubmitted && optionLetter === questions[currentQuestion].correct_answer;
                  const isWrongAttempt = wrongAttempts.includes(optionLetter);
                  const isEliminated = eliminatedOptions.includes(index);

                  return (
                    <button
                      key={index}
                      onClick={() => handleAnswerSelect(optionLetter)}
                      disabled={answerSubmitted || isEliminated || isWrongAttempt}
                      className={`w-full p-4 rounded-lg border-2 text-left transition-all cursor-pointer ${
                        isEliminated
                          ? 'opacity-30 cursor-not-allowed bg-gray-50 border-gray-200'
                          : isCorrect
                          ? 'bg-green-50 border-green-500 text-green-900'
                          : isWrongAttempt
                          ? 'bg-red-50 border-red-300 text-red-700 opacity-60 cursor-not-allowed'
                          : isSelected
                          ? 'bg-purple-50 border-purple-500 text-purple-900'
                          : 'bg-white border-gray-300 hover:border-purple-400 text-gray-900'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                          isCorrect
                            ? 'bg-green-500 text-white'
                            : isWrongAttempt
                            ? 'bg-red-400 text-white'
                            : isSelected
                            ? 'bg-purple-500 text-white'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {optionLetter}
                        </div>
                        <span className="flex-1 font-medium">{option}</span>
                        {isCorrect && (
                          <i className="ri-check-line text-xl text-green-600"></i>
                        )}
                        {isWrongAttempt && (
                          <i className="ri-close-line text-xl text-red-600"></i>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* ✅ Show hint to try again after wrong attempt */}
              {wrongAttempts.length > 0 && !answerSubmitted && (
                <div className="mt-4 p-3 bg-yellow-50 border-l-4 border-yellow-400 rounded">
                  <p className="text-sm text-yellow-800">
                    <i className="ri-information-line mr-1"></i>
                    Try another answer! You have {timeLeft} seconds remaining.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showExitConfirm && (
        <Modal onClose={() => setShowExitConfirm(false)}>
          <div className="text-center">
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="ri-error-warning-line text-3xl text-red-600"></i>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Exit Tournament?</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to exit? Your progress will be lost and you won't be able to rejoin.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 px-6 py-3 bg-gray-100 text-gray-700 rounded-lg font-semibold hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmExit}
                className="flex-1 px-6 py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
              >
                Exit Tournament
              </button>
            </div>
          </div>
        </Modal>
      )}

      {showResults && (
        <Modal onClose={() => {}}>
          <div className="text-center">
            <div className="w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="ri-trophy-line text-4xl text-purple-600"></i>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Tournament Complete!</h3>
            <p className="text-gray-600 mb-6">Great job! Here are your results:</p>
            
            <div className="bg-gray-50 rounded-lg p-6 mb-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-3xl font-bold text-purple-600">{score}</div>
                  <div className="text-sm text-gray-600 mt-1">Final Score</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-green-600">{correctAnswers}</div>
                  <div className="text-sm text-gray-600 mt-1">Correct</div>
                </div>
              </div>
            </div>

            <button
              onClick={() => navigate('/dashboard')}
              className="w-full px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700 transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </Modal>
      )}

      {/* Lifeline Purchase Modal */}
      <LifelinePurchaseModal
        isOpen={showLifelinePurchase}
        onClose={() => setShowLifelinePurchase(false)}
        userId={userId}
        userBalance={userBalance}
        gameType="trivia"
        onPurchaseSuccess={handlePurchaseSuccess}
      />
    </div>
  );
}