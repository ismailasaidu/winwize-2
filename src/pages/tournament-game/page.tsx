import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
// ✅ ADD: Import audioManager
import { audioManager } from '../../utils/audioManager';

// ✅ NEW: Modal Component for alerts
const Modal = ({ isOpen, onClose, title, message, type = 'info', onConfirm }: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  type?: 'info' | 'warning' | 'error' | 'success';
  onConfirm?: () => void;
}) => {
  if (!isOpen) return null;

  const icons = {
    info: 'ri-information-line',
    warning: 'ri-alert-line',
    error: 'ri-close-circle-line',
    success: 'ri-check-circle-line'
  };

  const colors = {
    info: 'text-blue-600',
    warning: 'text-amber-600',
    error: 'text-red-600',
    success: 'text-emerald-600'
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <div className={`w-16 h-16 ${colors[type]} bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4`}>
            <i className={`${icons[type]} text-4xl`}></i>
          </div>
          <h3 className="text-2xl font-bold text-gray-900 mb-2">{title}</h3>
          <p className="text-gray-600">{message}</p>
        </div>
        <div className="flex gap-3">
          {onConfirm ? (
            <>
              <button
                onClick={onClose}
                className="flex-1 px-6 py-3 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onConfirm();
                  onClose();
                }}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
              >
                Confirm
              </button>
            </>
          ) : (
            <button
              onClick={onClose}
              className="w-full px-6 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
            >
              OK
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default function TournamentGamePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tournamentId = searchParams.get('tournamentId');

  // ✅ FIX: Add missing state variables
  const [isLoading, setIsLoading] = useState(true);
  const [tournament, setTournament] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [allQuestionsPool, setAllQuestionsPool] = useState<any[]>([]);
  const [usedQuestionIds, setUsedQuestionIds] = useState<Set<number>>(new Set());
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [wordPuzzleAnswer, setWordPuzzleAnswer] = useState('');
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [wrongAnswers, setWrongAnswers] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [showResults, setShowResults] = useState(false);
  const [isGameComplete, setIsGameComplete] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [hasWrongAnswer, setHasWrongAnswer] = useState(false);
  const [scrambledLetters, setScrambledLetters] = useState<string[]>([]);
  const [answerFeedback, setAnswerFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState('');
  const extraTimeBonus = 15;

  // Lifeline states
  const [lifelines, setLifelines] = useState({
    fiftyFifty: { remaining: 0, used: false },
    extraTime: { remaining: 0, used: false },
    skip: { remaining: 0, used: false }
  });
  const [tournamentLifelineUsage, setTournamentLifelineUsage] = useState({
    fiftyFifty: false,
    extraTime: false,
    skip: false
  });

  // ✅ NEW: Modal state
  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'info' | 'warning' | 'error' | 'success';
    onConfirm?: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    type: 'info'
  });

  const showModal = (title: string, message: string, type: 'info' | 'warning' | 'error' | 'success' = 'info', onConfirm?: () => void) => {
    setModalState({ isOpen: true, title, message, type, onConfirm });
  };

  const closeModal = () => {
    setModalState({ ...modalState, isOpen: false });
  };

  // ✅ NEW: Input ref for auto-focus
  const inputRef = useRef<HTMLInputElement>(null);

  // ✅ Load tournament data and questions
  useEffect(() => {
    const loadTournamentData = async () => {
      try {
        setIsLoading(true);
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          navigate('/login', { replace: true });
          return;
        }

        if (!tournamentId) {
          navigate('/dashboard', { replace: true });
          return;
        }

        // Load tournament details
        const { data: tournamentData, error: tournamentError } = await supabase
          .from('tournaments')
          .select('*')
          .eq('id', tournamentId)
          .single();

        if (tournamentError || !tournamentData) {
          console.error('Error loading tournament:', tournamentError);
          navigate('/dashboard', { replace: true });
          return;
        }

        setTournament(tournamentData);
        setTimeLeft(tournamentData.time_per_question || 30);

        // ✅ NEW: Try to load pre-loaded questions from sessionStorage first
        console.log('🔍 Checking for pre-loaded questions...');
        const cachedQuestions = sessionStorage.getItem(`tournament_${tournamentId}_questions`);
        
        let questionsData: any[] = [];
        
        if (cachedQuestions) {
          console.log('✅ Using pre-loaded questions from cache!');
          questionsData = JSON.parse(cachedQuestions);
        } else {
          console.log('📥 Fetching questions from database...');
          const { data: fetchedQuestions, error: questionsError } = await supabase
            .from('tournament_questions')
            .select('*')
            .eq('tournament_id', tournamentId);

          if (questionsError || !fetchedQuestions || fetchedQuestions.length === 0) {
            console.error('Error loading questions:', questionsError);
            navigate('/dashboard', { replace: true });
            return;
          }
          
          questionsData = fetchedQuestions;
        }

        // Store all questions in pool
        setAllQuestionsPool(questionsData);

        // Select questions for the game
        const gameQuestions = tournamentData.game_questions || tournamentData.number_of_questions || 5;
        const shuffled = [...questionsData].sort(() => Math.random() - 0.5);
        const selectedQuestions = shuffled.slice(0, gameQuestions);
        
        setQuestions(selectedQuestions);
        setUsedQuestionIds(new Set(selectedQuestions.map(q => q.id)));

        // Initialize scrambled letters for word puzzle
        if (tournamentData.game_type === 'word_puzzle' && selectedQuestions[0]?.word_to_solve) {
          const letters = selectedQuestions[0].word_to_solve.split('');
          setScrambledLetters([...letters].sort(() => Math.random() - 0.5));
        }

        // Load user lifelines
        const { data: lifelinesData } = await supabase
          .from('user_lifelines')
          .select('*')
          .eq('user_id', user.id);

        if (lifelinesData) {
          const fiftyFifty = lifelinesData.find(l => l.lifeline_type === 'fifty_fifty');
          const extraTime = lifelinesData.find(l => l.lifeline_type === 'extra_time');
          const skip = lifelinesData.find(l => l.lifeline_type === 'skip');

          setLifelines({
            fiftyFifty: { remaining: fiftyFifty?.quantity || 0, used: false },
            extraTime: { remaining: extraTime?.quantity || 0, used: false },
            skip: { remaining: skip?.quantity || 0, used: false }
          });
        }

        setStartTime(new Date());
        setIsLoading(false);
        
        console.log('✅ Tournament game loaded successfully!');

      } catch (error) {
        console.error('Error in loadTournamentData:', error);
        navigate('/dashboard', { replace: true });
      }
    };

    loadTournamentData();
  }, [tournamentId, navigate]);

  // ✅ MODIFIED: Start background music automatically WITHOUT modal
  useEffect(() => {
    if (!isLoading && questions.length > 0 && !showResults) {
      console.log('🎵 AUTO-STARTING GAME MUSIC (no modal)');
      
      // Start music automatically - no user interaction needed
      audioManager.playBackgroundMusic().catch(() => {
        console.log('⚠️ Autoplay blocked, will start on first interaction');
      });

      return () => {
        console.log('🔇 Stopping tournament game music...');
        audioManager.stopBackgroundMusic();
      };
    }
  }, [isLoading, questions.length, showResults]);

  // ✅ FIX: Prevent leaving tournament mid-game - STRICT LOCK
  useEffect(() => {
    if (!isLoading && questions.length > 0 && !showResults && !isGameComplete) {
      let isExiting = false;

      const handlePopState = (e: PopStateEvent) => {
        e.preventDefault();
        window.history.pushState(null, '', window.location.href);
        
        if (!isExiting) {
          isExiting = true;
          showModal(
            '⚠️ Tournament In Progress',
            'Leaving now will forfeit your entry and you will NOT receive any prizes. Are you absolutely sure you want to leave?',
            'warning',
            () => handleForceExit()
          );
          isExiting = false;
        }
      };

      const handleBeforeUnload = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        const message = '⚠️ TOURNAMENT IN PROGRESS! Leaving will forfeit your entry!';
        e.returnValue = message;
        return message;
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        // Block browser back button shortcuts
        if (e.altKey && e.key === 'ArrowLeft') {
          e.preventDefault();
          showModal('Navigation Blocked', 'Navigation is blocked during tournament!', 'warning');
        }
        
        // Block backspace navigation
        if (e.key === 'Backspace' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
          showModal('Navigation Blocked', 'Navigation is blocked during tournament!', 'warning');
        }
      };

      // Push multiple history states to make it harder to leave
      window.history.pushState(null, '', window.location.href);
      window.history.pushState(null, '', window.location.href);
      window.history.pushState(null, '', window.location.href);
      
      window.addEventListener('popstate', handlePopState);
      window.addEventListener('beforeunload', handleBeforeUnload);
      window.addEventListener('keydown', handleKeyDown);

      return () => {
        window.removeEventListener('popstate', handlePopState);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        window.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isLoading, questions.length, showResults, isGameComplete]);

  const handleForceExit = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && tournamentId) {
        // Mark as incomplete
        await supabase.from('tournament_participants').upsert({
          tournament_id: tournamentId,
          user_id: user.id,
          final_score: score,
          correct_answers: correctAnswers,
          wrong_answers: wrongAnswers,
          has_completed: false,
          completed_at: new Date().toISOString()
        }, {
          onConflict: 'tournament_id,user_id'
        });
      }
    } catch (error) {
      console.error('Error saving exit:', error);
    }
    
    // Clean up event listeners
    window.removeEventListener('beforeunload', () => {});
    window.removeEventListener('popstate', () => {});
    window.removeEventListener('keydown', () => {});
    
    navigate('/dashboard', { replace: true });
  };

  // ✅ Timer effect with AUTO-ADVANCE when time runs out
  useEffect(() => {
    if (isLoading || !questions.length || showResults) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // ✅ CRITICAL FIX: Mark as wrong BEFORE moving to next
          console.log('⏰ TIME UP - Marking as wrong and moving to next question');
          
          // Update wrong answers immediately
          setWrongAnswers(prevWrong => {
            const newWrongCount = prevWrong + 1;
            console.log('❌ Wrong answers updated (time up):', newWrongCount);
            
            // ✅ CRITICAL: Pass the updated values to handleNextQuestion
            setTimeout(() => {
              handleNextQuestion(correctAnswers, newWrongCount, score);
            }, 100);
            
            return newWrongCount;
          });
          
          // Play wrong sound
          audioManager.play('wrong');
          
          return tournament?.time_per_question || 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isLoading, questions, currentQuestionIndex, showResults, correctAnswers, score, tournament?.time_per_question]);

  const currentQuestion = questions[currentQuestionIndex];

  // ----- Lifeline handlers -------------------------------------
  const useFiftyFifty = async () => {
    // ✅ FIX: NO MODAL - Instant action
    // ✅ CRITICAL FIX: Only work for trivia games AND ensure options exist
    if (lifelines.fiftyFifty.remaining <= 0 || 
        tournamentLifelineUsage.fiftyFifty || 
        tournament?.game_type !== 'trivia' ||
        !currentQuestion?.options) {
      console.log('❌ 50:50 not available:', {
        remaining: lifelines.fiftyFifty.remaining,
        used: tournamentLifelineUsage.fiftyFifty,
        gameType: tournament?.game_type,
        hasOptions: !!currentQuestion?.options
      });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: currentLifeline } = await supabase
        .from('user_lifelines')
        .select('quantity')
        .eq('user_id', user.id)
        .eq('lifeline_type', 'fifty_fifty')
        .single();

      if (!currentLifeline || currentLifeline.quantity <= 0) {
        console.log('❌ No 50:50 lifelines available');
        return;
      }

      const newQuantity = currentLifeline.quantity - 1;
      
      await supabase
        .from('user_lifelines')
        .update({ quantity: newQuantity })
        .eq('user_id', user.id)
        .eq('lifeline_type', 'fifty_fifty');

      // ✅ CRITICAL FIX: Parse options safely
      let options: string[] = [];
      
      try {
        if (typeof currentQuestion.options === 'string') {
          options = JSON.parse(currentQuestion.options);
        } else if (Array.isArray(currentQuestion.options)) {
          options = currentQuestion.options;
        } else if (currentQuestion.options && typeof currentQuestion.options === 'object') {
          options = Object.values(currentQuestion.options);
        }
      } catch (error) {
        console.error('❌ Error parsing options for 50:50:', error);
        return;
      }

      // ✅ Final safety check
      if (!Array.isArray(options) || options.length === 0) {
        console.error('❌ Options is not a valid array for 50:50');
        return;
      }

      const correctIndex = currentQuestion.correct_answer.charCodeAt(0) - 65;
      const wrongIndices = options
        .map((_: any, idx: number) => idx)
        .filter((idx: number) => idx !== correctIndex);
      const toEliminate = wrongIndices.sort(() => Math.random() - 0.5).slice(0, 2);
      
      setEliminatedOptions(toEliminate);
      setLifelines({ ...lifelines, fiftyFifty: { remaining: newQuantity, used: true } });
      setTournamentLifelineUsage(prev => ({ ...prev, fiftyFifty: true }));
      
      console.log('✅ 50:50 used - 2 wrong answers eliminated');
    } catch (error) {
      console.error('Error using 50:50:', error);
    }
  };

  const useExtraTime = async () => {
    // ✅ FIX: NO MODAL - Instant action
    if (lifelines.extraTime.remaining <= 0 || tournamentLifelineUsage.extraTime) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: currentLifeline } = await supabase
        .from('user_lifelines')
        .select('quantity')
        .eq('user_id', user.id)
        .eq('lifeline_type', 'extra_time')
        .single();

      if (!currentLifeline || currentLifeline.quantity <= 0) {
        console.log('❌ No extra time lifelines available');
        return;
      }

      const newQuantity = currentLifeline.quantity - 1;
      
      await supabase
        .from('user_lifelines')
        .update({ quantity: newQuantity })
        .eq('user_id', user.id)
        .eq('lifeline_type', 'extra_time');

      console.log(`⏰ Adding ${extraTimeBonus} seconds to timer`);
      setTimeLeft((prev) => prev + extraTimeBonus);
      setLifelines({ ...lifelines, extraTime: { remaining: newQuantity, used: true } });
      setTournamentLifelineUsage(prev => ({ ...prev, extraTime: true }));
      
      console.log(`✅ Extra time used - +${extraTimeBonus} seconds added`);
    } catch (error) {
      console.error('Error using extra time:', error);
    }
  };

  const useSkip = async () => {
    // ✅ CRITICAL FIX: Skip pulls EXTRA question from pool
    if (lifelines.skip.remaining <= 0 || tournamentLifelineUsage.skip) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: currentLifeline } = await supabase
        .from('user_lifelines')
        .select('quantity')
        .eq('user_id', user.id)
        .eq('lifeline_type', 'skip')
        .single();

      if (!currentLifeline || currentLifeline.quantity <= 0) {
        console.log('❌ No skip lifelines available');
        return;
      }

      const newQuantity = currentLifeline.quantity - 1;
      
      await supabase
        .from('user_lifelines')
        .update({ quantity: newQuantity })
        .eq('user_id', user.id)
        .eq('lifeline_type', 'skip');

      setLifelines({ ...lifelines, skip: { remaining: newQuantity, used: true } });
      setTournamentLifelineUsage(prev => ({ ...prev, skip: true }));
      
      console.log('⏭️ SKIP LIFELINE USED - Pulling extra question from pool');
      
      // ✅ FIX: Pull an extra question from the pool that hasn't been used
      const availableQuestions = allQuestionsPool.filter(q => !usedQuestionIds.has(q.id));
      
      if (availableQuestions.length > 0) {
        // Add a new question to the end
        const newQuestion = availableQuestions[0];
        setQuestions(prev => [...prev, newQuestion]);
        setUsedQuestionIds(prev => new Set([...prev, newQuestion.id]));
        console.log('✅ Extra question added to maintain total count');
      }
      
      // Move to next question immediately (skip current)
      handleNextQuestion();
    } catch (error) {
      console.error('Error using skip:', error);
    }
  };

  const useHint = () => {
    // ✅ FIX: NO MODAL - Show hint instantly
    if (tournament?.game_type === 'word_puzzle' && currentQuestion?.correct_answer) {
      const firstChar = currentQuestion.correct_answer.charAt(0).toUpperCase();
      setShowHint(true);
      console.log(`💡 Hint shown: First letter is "${firstChar}"`);
    } else if (currentQuestion?.hint) {
      setShowHint(true);
      console.log(`💡 Hint shown: ${currentQuestion.hint}`);
    }
  };

  // ----- Answer handling ---------------------------------------
  const handleAnswerSelect = (index: number) => {
    if (isAnswered || tournament?.game_type !== 'trivia') return;
    
    console.log('🎯 ===== TRIVIA ANSWER CLICKED =====');
    console.log('📊 BEFORE:');
    console.log('   - correctAnswers:', correctAnswers);
    console.log('   - wrongAnswers:', wrongAnswers);
    console.log('   - score:', score);
    console.log('   - Selected index:', index);
    console.log('   - Current question:', currentQuestionIndex + 1);
    
    setSelectedAnswer(index);
    setIsAnswered(true);
    
    const correctIndex = currentQuestion.correct_answer.charCodeAt(0) - 65;
    const isCorrect = index === correctIndex;
    
    console.log('   - Correct index:', correctIndex);
    console.log('   - Is Correct:', isCorrect);
    
    if (isCorrect) {
      // ✅ CORRECT ANSWER - Update state immediately
      setCorrectAnswers(prevCorrect => {
        const newCorrect = prevCorrect + 1;
        console.log('✅ NEW Correct Answers:', newCorrect);
        
        setScore(prevScore => {
          const newScore = prevScore + 1;
          console.log('✅ NEW Score:', newScore);
          
          // ✅ CRITICAL: Pass the NEW values to handleNextQuestion
          setTimeout(() => {
            handleNextQuestion(newCorrect, wrongAnswers, newScore);
          }, 800);
          
          return newScore;
        });
        
        return newCorrect;
      });
      
      audioManager.play('correct');
      setAnswerFeedback('correct');
      setTimeout(() => setAnswerFeedback(null), 500);
      
    } else {
      // ❌ WRONG ANSWER - Update state immediately
      setWrongAnswers(prevWrong => {
        const newWrong = prevWrong + 1;
        console.log('❌ NEW Wrong Answers:', newWrong);
        
        // ✅ CRITICAL: Pass the NEW values to handleNextQuestion
        setTimeout(() => {
          handleNextQuestion(correctAnswers, newWrong, score);
        }, 800);
        
        return newWrong;
      });
      
      audioManager.play('wrong');
      setAnswerFeedback('wrong');
      setTimeout(() => setAnswerFeedback(null), 500);
    }
    
    console.log('====================================');
  };

  const handleSubmitAnswer = () => {
    // ✅ This is now ONLY for word puzzle
    if (tournament?.game_type === 'word_puzzle') {
      // ✅ SAFETY CHECK: Ensure currentQuestion exists
      if (!currentQuestion || !currentQuestion.correct_answer) {
        console.error('❌ Cannot submit: currentQuestion is undefined');
        return;
      }

      if (!wordPuzzleAnswer.trim() || isAnswered) return;
      
      console.log('🎯 ===== WORD PUZZLE ANSWER SUBMITTED =====');
      
      const normalizedGuess = wordPuzzleAnswer.trim().toUpperCase();
      const normalizedAnswer = currentQuestion.correct_answer.trim().toUpperCase();
      const isCorrect = normalizedGuess === normalizedAnswer;
      
      if (isCorrect) {
        // ✅ CORRECT - Mark as answered and update state
        setIsAnswered(true);
        
        setCorrectAnswers(prevCorrect => {
          const newCorrect = prevCorrect + 1;
          console.log('✅ NEW Correct Answers:', newCorrect);
          
          setScore(prevScore => {
            const newScore = prevScore + 1;
            console.log('✅ NEW Score:', newScore);
            
            // ✅ CRITICAL: Pass the NEW values
            setTimeout(() => {
              handleNextQuestion(newCorrect, wrongAnswers, newScore);
            }, 800);
            
            return newScore;
          });
          
          return newCorrect;
        });
        
        setFeedback('✅ Correct! Great job!');
        setShowFeedback(true);
        audioManager.playCorrectSound();
        setAnswerFeedback('correct');
        setTimeout(() => setAnswerFeedback(null), 500);
        
      } else {
        // ❌ WRONG - DO NOT move to next question, let user try again
        console.log('❌ Wrong answer - allowing retry');
        
        setFeedback(`❌ Wrong! Try again - you have ${timeLeft} seconds left.`);
        setShowFeedback(true);
        audioManager.playWrongSound();
        setAnswerFeedback('wrong');
        
        // Clear input and feedback after brief moment to allow retry
        setTimeout(() => {
          setWordPuzzleAnswer('');
          setShowFeedback(false);
          setAnswerFeedback(null);
        }, 1500);
      }
      
      console.log('==========================================');
    }
  };

  // ✅ REMOVE auto-submit when word puzzle answer is complete - let user click submit
  // This was causing premature submission
  // useEffect(() => {
  //   if (tournament?.game_type === 'word_puzzle' && currentQuestion?.correct_answer) {
  //     const normalizedGuess = wordPuzzleAnswer.trim().toUpperCase();
  //     const normalizedAnswer = currentQuestion.correct_answer.trim().toUpperCase();
  //     
  //     // ✅ Auto-submit when lengths match
  //     if (normalizedGuess.length === normalizedAnswer.length && !isAnswered) {
  //       console.log('🎯 Word puzzle answer complete - auto-submitting...');
  //       handleSubmitAnswer();
  //     }
  //   }
  // }, [wordPuzzleAnswer, tournament?.game_type, currentQuestion?.correct_answer, isAnswered]);

  // ✅ NEW: Handle Enter key for word puzzle
  const handleWordPuzzleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmitAnswer();
    }
  };

  const handleNextQuestion = (finalCorrect?: number, finalWrong?: number, finalScore?: number) => {
    console.log('➡️ ===== HANDLE NEXT QUESTION =====');
    console.log('📊 Received values:');
    console.log('   - finalCorrect:', finalCorrect);
    console.log('   - finalWrong:', finalWrong);
    console.log('   - finalScore:', finalScore);
    console.log('📊 Current state values:');
    console.log('   - correctAnswers (state):', correctAnswers);
    console.log('   - wrongAnswers (state):', wrongAnswers);
    console.log('   - score (state):', score);
    
    // ✅ CRITICAL FIX: ALWAYS use passed values if available
    const correctToUse = finalCorrect !== undefined ? finalCorrect : correctAnswers;
    const wrongToUse = finalWrong !== undefined ? finalWrong : wrongAnswers;
    const scoreToUse = finalScore !== undefined ? finalScore : score;
    
    console.log('📊 Values to use:');
    console.log('   - correctToUse:', correctToUse);
    console.log('   - wrongToUse:', wrongToUse);
    console.log('   - scoreToUse:', scoreToUse);
    
    // Check if we've reached the end of questions
    if (currentQuestionIndex >= questions.length - 1) {
      console.log('🏁 LAST QUESTION - CALLING finishTournament');
      console.log('📊 Final values being passed:');
      console.log('   ✅ correct:', correctToUse);
      console.log('   ❌ wrong:', wrongToUse);
      console.log('   📊 score:', scoreToUse);
      
      // ✅ CRITICAL FIX: Pass the final values to finishTournament
      finishTournament(correctToUse, wrongToUse, scoreToUse);
      return;
    }

    // Move to next question
    console.log(`➡️ Moving to question ${currentQuestionIndex + 2} of ${questions.length}`);
    setCurrentQuestionIndex((prev) => prev + 1);
    setSelectedAnswer(null);
    setWordPuzzleAnswer('');
    setIsAnswered(false);
    setEliminatedOptions([]);
    setShowHint(false);
    setHasWrongAnswer(false);
    setTimeLeft(tournament?.time_per_question || 30);
    
    // Generate NEW scrambled letters for next word puzzle question
    if (tournament?.game_type === 'word_puzzle' && questions[currentQuestionIndex + 1]?.word_to_solve) {
      const letters = questions[currentQuestionIndex + 1].word_to_solve.split('');
      const scrambled = [...letters].sort(() => Math.random() - 0.5);
      setScrambledLetters(scrambled);
    }
    
    console.log('===================================');
  };

  const finishTournament = async (finalCorrect?: number, finalWrong?: number, finalScore?: number) => {
    try {
      console.log('🏁 ===== FINISH TOURNAMENT =====');
      console.log('📊 Received parameters:');
      console.log('   - finalCorrect:', finalCorrect);
      console.log('   - finalWrong:', finalWrong);
      console.log('   - finalScore:', finalScore);
      console.log('📊 Current state:');
      console.log('   - correctAnswers (state):', correctAnswers);
      console.log('   - wrongAnswers (state):', wrongAnswers);
      console.log('   - score (state):', score);
      
      // ✅ CRITICAL FIX: ALWAYS use passed values, NEVER fall back to state
      // If no values passed, use 0 (this should never happen)
      const correctAnswersToSave = finalCorrect !== undefined ? finalCorrect : correctAnswers;
      const wrongAnswersToSave = finalWrong !== undefined ? finalWrong : wrongAnswers;
      const scoreToSave = finalScore !== undefined ? finalScore : score;
      
      console.log('💾 ===== FINAL VALUES TO SAVE =====');
      console.log('   ✅ correct_answers:', correctAnswersToSave);
      console.log('   ❌ wrong_answers:', wrongAnswersToSave);
      console.log('   📊 final_score:', scoreToSave);
      console.log('====================================');
      
      // STOP MUSIC IMMEDIATELY
      audioManager.stopBackgroundMusic();
      
      // Set game as complete FIRST to disable all locks
      setIsGameComplete(true);
      
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        console.error('❌ No user found');
        navigate('/login', { replace: true });
        return;
      }

      const endTime = new Date();
      const timeTaken = startTime ? Math.floor((endTime.getTime() - startTime.getTime()) / 1000) : 0;

      console.log('⏱️ Time taken:', timeTaken, 'seconds');

      // ✅ CRITICAL FIX: Save to ALL relevant fields with CORRECT values
      const participantData = {
        tournament_id: tournamentId,
        user_id: user.id,
        final_score: correctAnswersToSave,
        score: correctAnswersToSave,
        correct_answers: correctAnswersToSave,
        wrong_answers: wrongAnswersToSave,
        time_taken: timeTaken,
        completion_time_seconds: timeTaken,
        has_completed: true,
        has_played: true,
        completed_at: endTime.toISOString()
      };

      console.log('💾 ===== PARTICIPANT DATA TO SAVE =====');
      console.log(JSON.stringify(participantData, null, 2));
      console.log('=======================================');
      
      // ✅ FIXED: First check if record exists
      const { data: existingRecord, error: checkError } = await supabase
        .from('tournament_participants')
        .select('id, correct_answers, wrong_answers, final_score')
        .eq('tournament_id', tournamentId)
        .eq('user_id', user.id)
        .maybeSingle();

      if (checkError) {
        console.error('❌ Error checking existing record:', checkError);
      } else if (existingRecord) {
        console.log('📝 Found existing record:', existingRecord);
      }

      let saveError = null;
      let savedData = null;

      if (existingRecord) {
        // Update existing record
        console.log('📝 UPDATING EXISTING RECORD...');
        
        const { data, error } = await supabase
          .from('tournament_participants')
          .update(participantData)
          .eq('tournament_id', tournamentId)
          .eq('user_id', user.id)
          .select('id, correct_answers, wrong_answers, final_score, time_taken');
        
        saveError = error;
        savedData = data;
      } else {
        // Insert new record
        console.log('➕ INSERTING NEW RECORD...');
        
        const { data, error } = await supabase
          .from('tournament_participants')
          .insert([participantData])
          .select('id, correct_answers, wrong_answers, final_score, time_taken');
        
        saveError = error;
        savedData = data;
      }

      if (saveError) {
        console.error('❌ SAVE ERROR!');
        console.error('Error:', saveError);
        
        // Show error modal but still allow navigation
        showModal(
          'Save Error', 
          `There was an issue saving your results: ${saveError.message}. You can still view the results page.`, 
          'warning',
          () => {
            // Remove all navigation locks
            window.removeEventListener('beforeunload', () => {});
            window.removeEventListener('popstate', () => {});
            window.removeEventListener('keydown', () => {});
            
            // Navigate to tournament results page anyway
            navigate(`/tournament-results?tournamentId=${tournamentId}`, { replace: true });
          }
        );
        return;
      }

      console.log('✅ SAVE SUCCESSFUL!');
      console.log('Saved data:', JSON.stringify(savedData, null, 2));
      
      // ✅ CRITICAL: Verify the data was actually saved
      console.log('🔍 VERIFYING SAVED DATA IN DATABASE...');
      
      const { data: verifyData, error: verifyError } = await supabase
        .from('tournament_participants')
        .select('correct_answers, wrong_answers, final_score, time_taken')
        .eq('tournament_id', tournamentId)
        .eq('user_id', user.id)
        .single();
      
      if (verifyError) {
        console.error('❌ Verification failed:', verifyError);
      } else {
        console.log('✅ ===== VERIFIED DATA IN DATABASE =====');
        console.log('   ✅ correct_answers:', verifyData.correct_answers);
        console.log('   ❌ wrong_answers:', verifyData.wrong_answers);
        console.log('   📊 final_score:', verifyData.final_score);
        console.log('   ⏱️ time_taken:', verifyData.time_taken);
        console.log('========================================');
      }

      // Remove all navigation locks before navigating
      window.removeEventListener('beforeunload', () => {});
      window.removeEventListener('popstate', () => {});
      window.removeEventListener('keydown', () => {});

      // Small delay to ensure state updates
      await new Promise(resolve => setTimeout(resolve, 500));

      // Navigate to tournament results page with confetti and rewards
      console.log('🎯 NAVIGATING TO RESULTS PAGE...');
      navigate(`/tournament-results?tournamentId=${tournamentId}`, { replace: true });

    } catch (error: any) {
      console.error('❌ CRITICAL ERROR IN finishTournament!');
      console.error('Error:', error);
      
      // Show error but allow user to continue
      showModal(
        'Error', 
        `There was an error processing your results: ${error.message}. Please check the leaderboard or contact support.`, 
        'error',
        () => {
          // Remove navigation locks
          window.removeEventListener('beforeunload', () => {});
          window.removeEventListener('popstate', () => {});
          window.removeEventListener('keydown', () => {});
          
          // Try to navigate to results page as fallback
          navigate(`/tournament-results?tournamentId=${tournamentId}`, { replace: true });
        }
      );
    }
  };

  // ----- Navigation --------------------------------------------
  const handleBackClick = () => {
    if (showResults) {
      navigate('/dashboard');
    } else {
      showModal(
        '⚠️ Tournament In Progress',
        'Leaving now will forfeit your entry and you will NOT receive any prizes. Are you absolutely sure you want to leave?',
        'warning',
        () => handleForceExit()
      );
    }
  };

  // ✅ FIX: Show loading or results screen properly
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-xl font-bold text-gray-700 mb-2">Loading Tournament...</p>
          <p className="text-sm text-gray-600">Please wait while we prepare your game</p>
        </div>
      </div>
    );
  }

  // ✅ CRITICAL FIX: Check if questions loaded properly
  if (!tournament || !questions || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 via-orange-50 to-yellow-50 p-4">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <i className="ri-error-warning-line text-4xl text-red-600"></i>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Failed to Load Game</h2>
          <p className="text-gray-600 mb-6">
            We couldn't load the tournament questions. This might be a connection issue.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-6 py-3 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
            >
              <i className="ri-refresh-line mr-2"></i>
              Retry
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="flex-1 bg-gray-200 text-gray-700 px-6 py-3 rounded-xl font-bold hover:bg-gray-300 transition-all cursor-pointer whitespace-nowrap"
            >
              Exit
            </button>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------------
  // MAIN GAME SCREEN - CLEAN CENTERED DESIGN WITH GREEN THEME
  // -------------------------------------------------------------------------------
  return (
    <>
      {/* ✅ Modal Component */}
      <Modal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        title={modalState.title}
        message={modalState.message}
        type={modalState.type}
        onConfirm={modalState.onConfirm}
      />

      <div className="fixed inset-0 bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50 flex flex-col overflow-hidden">
        {/* ✅ FULL SCREEN FEEDBACK OVERLAY */}
        {answerFeedback && (
          <div className={`fixed inset-0 pointer-events-none z-50 flex items-center justify-center ${
            answerFeedback === 'correct' 
              ? 'bg-emerald-500/20 animate-pulse' 
              : 'bg-red-500/20 animate-shake'
          }`}>
            <div className={`text-6xl sm:text-9xl ${
            answerFeedback === 'correct' ? 'text-emerald-500' : 'text-red-500'
          }`}>
              {answerFeedback === 'correct' ? '✓' : '✗'}
            </div>
          </div>
        )}

        {/* Header - Fixed - MOBILE OPTIMIZED */}
        <div className="bg-white/80 backdrop-blur-sm border-b border-emerald-200 flex-shrink-0 shadow-sm">
          <div className="px-3 sm:px-4 py-2 sm:py-3">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={handleBackClick}
                className="flex items-center gap-1 sm:gap-2 text-gray-600 hover:text-emerald-600 transition-colors cursor-pointer flex-shrink-0"
              >
                <i className="ri-arrow-left-line text-lg sm:text-xl"></i>
                <span className="hidden sm:inline font-semibold text-sm">Exit</span>
              </button>

              <div className="text-center flex-1 mx-2 min-w-0">
                <h1 className="text-sm sm:text-lg font-bold text-gray-900 truncate">
                  {tournament?.title || 'Tournament'}
                </h1>
                <p className="text-xs text-gray-500">
                  Q {currentQuestionIndex + 1}/{tournament?.game_questions || tournament?.number_of_questions}
                </p>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
                <div className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-lg font-bold text-xs sm:text-sm whitespace-nowrap">
                  {score}
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-2 sm:mt-3 bg-gray-200 rounded-full h-1 sm:h-1.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                style={{ width: `${((currentQuestionIndex + 1) / (tournament?.game_questions || tournament?.number_of_questions)) * 100}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Stats Bar - Fixed - MOBILE OPTIMIZED */}
        <div className="bg-white/60 backdrop-blur-sm border-b border-emerald-100 flex-shrink-0">
          <div className="px-3 sm:px-4 py-1.5 sm:py-2">
            <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
              {/* Timer */}
              <div className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-4 py-1 sm:py-2 rounded-lg font-bold ${
                timeLeft <= 5 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'
              }`}>
                <i className="ri-timer-line text-sm sm:text-base"></i>
                <span>{timeLeft}s</span>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded-lg font-semibold">
                  ✓ {correctAnswers}
                </div>
                <div className="bg-red-100 text-red-700 px-2 py-1 rounded-lg font-semibold">
                  ✗ {wrongAnswers}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ✅ MOBILE FIX: Main Content - Scrollable with PROPER MOBILE SPACING */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="min-h-full flex items-center justify-center p-3 sm:p-4 py-4 sm:py-8">
            <div className="w-full max-w-3xl mx-auto">
              {/* Hint - MOBILE OPTIMIZED */}
              {showHint && (
                <div className="mb-4 sm:mb-6 bg-gradient-to-r from-emerald-100 to-teal-100 border-2 border-emerald-300 rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-lg">
                  <div className="flex items-start gap-2 sm:gap-3">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <i className="ri-lightbulb-fill text-lg sm:text-xl text-white"></i>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base sm:text-lg font-bold text-emerald-800 mb-1 sm:mb-2">💡 Hint</h3>
                      {tournament?.game_type === 'word_puzzle' && currentQuestion?.correct_answer ? (
                        <p className="text-sm sm:text-base text-emerald-700 leading-relaxed break-words">
                          The word starts with: <span className="text-2xl font-bold">{currentQuestion.correct_answer.charAt(0).toUpperCase()}</span>
                        </p>
                      ) : (
                        <p className="text-sm sm:text-base text-emerald-700 leading-relaxed break-words">{currentQuestion?.hint}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Question Card - MOBILE OPTIMIZED */}
              <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border-2 border-emerald-200 overflow-hidden">
                {/* Question Header - MOBILE OPTIMIZED */}
                <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-4 sm:px-6 py-4 sm:py-6 text-center">
                  <h2 className="text-base sm:text-xl md:text-2xl font-bold text-white break-words leading-snug">
                    {tournament?.game_type === 'word_puzzle' ? 'Unscramble these letters:' : currentQuestion?.question}
                  </h2>
                </div>

                {/* Answer Section - MOBILE OPTIMIZED */}
                <div className="p-4 sm:p-6 md:p-8">
                  {/* ✅ LIFELINES - ALWAYS VISIBLE, NO MODALS */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 md:gap-3 mb-4 sm:mb-6 pb-4 sm:pb-6 border-b-2 border-gray-100">
                    {tournament?.game_type === 'trivia' && (
                      <button
                        onClick={useFiftyFifty}
                        disabled={tournamentLifelineUsage.fiftyFifty || lifelines.fiftyFifty.remaining <= 0}
                        className={`relative flex flex-col items-center gap-0.5 sm:gap-1 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap text-xs sm:text-sm ${
                          !tournamentLifelineUsage.fiftyFifty && lifelines.fiftyFifty.remaining > 0
                            ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:shadow-lg hover:scale-105'
                            : 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                        }`}
                      >
                        <div className="flex items-center gap-1 sm:gap-2">
                          <i className="ri-contrast-2-line text-sm sm:text-lg md:text-xl"></i>
                          <span className="text-xs sm:text-sm">50:50</span>
                        </div>
                        <span className="text-[10px] sm:text-xs opacity-90">
                          {lifelines.fiftyFifty.remaining <= 0 ? 'None' : tournamentLifelineUsage.fiftyFifty ? 'Used' : `x${lifelines.fiftyFifty.remaining}`}
                        </span>
                        {tournamentLifelineUsage.fiftyFifty && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg sm:rounded-xl">
                            <i className="ri-lock-fill text-base sm:text-xl md:text-2xl text-white"></i>
                          </div>
                        )}
                      </button>
                    )}
                    <button
                      onClick={useExtraTime}
                      disabled={tournamentLifelineUsage.extraTime || lifelines.extraTime.remaining <= 0}
                      className={`relative flex flex-col items-center gap-0.5 sm:gap-1 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap text-xs sm:text-sm ${
                        !tournamentLifelineUsage.extraTime && lifelines.extraTime.remaining > 0
                          ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:shadow-lg hover:scale-105'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      }`}
                    >
                      <div className="flex items-center gap-1 sm:gap-2">
                        <i className="ri-time-line text-sm sm:text-lg md:text-xl"></i>
                        <span className="text-xs sm:text-sm">+{extraTimeBonus}s</span>
                      </div>
                      <span className="text-[10px] sm:text-xs opacity-90">
                        {lifelines.extraTime.remaining <= 0 ? 'None' : tournamentLifelineUsage.extraTime ? 'Used' : `x${lifelines.extraTime.remaining}`}
                      </span>
                      {tournamentLifelineUsage.extraTime && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg sm:rounded-xl">
                          <i className="ri-lock-fill text-base sm:text-xl md:text-2xl text-white"></i>
                        </div>
                      )}
                    </button>
                    <button
                      onClick={useSkip}
                      disabled={tournamentLifelineUsage.skip || lifelines.skip.remaining <= 0}
                      className={`relative flex flex-col items-center gap-0.5 sm:gap-1 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap text-xs sm:text-sm ${
                        !tournamentLifelineUsage.skip && lifelines.skip.remaining > 0
                          ? 'bg-gradient-to-r from-purple-500 to-purple-600 text-white hover:shadow-lg hover:scale-105'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-50'
                      }`}
                    >
                      <div className="flex items-center gap-1 sm:gap-2">
                        <i className="ri-skip-forward-line text-sm sm:text-lg md:text-xl"></i>
                        <span className="text-xs sm:text-sm">Skip</span>
                      </div>
                      <span className="text-[10px] sm:text-xs opacity-90">
                        {lifelines.skip.remaining <= 0 ? 'None' : tournamentLifelineUsage.skip ? 'Used' : `x${lifelines.skip.remaining}`}
                      </span>
                      {tournamentLifelineUsage.skip && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg sm:rounded-xl">
                          <i className="ri-lock-fill text-base sm:text-xl md:text-2xl text-white"></i>
                        </div>
                      )}
                    </button>
                    {/* ✅ HINT BUTTON - ALWAYS SHOW, NO MODAL */}
                    <button
                      onClick={useHint}
                      className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 md:px-4 py-1.5 sm:py-2 md:py-2.5 rounded-lg sm:rounded-xl font-bold bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:shadow-lg hover:scale-105 cursor-pointer whitespace-nowrap transition-all text-xs sm:text-sm"
                    >
                      <i className="ri-lightbulb-line text-sm sm:text-lg md:text-xl"></i>
                      <span className="text-xs sm:text-sm">Hint</span>
                    </button>
                  </div>

                  {/* Trivia Options - MOBILE OPTIMIZED */}
                  {tournament?.game_type === 'trivia' && (
                    <div className="space-y-2 sm:space-y-3">
                      {(() => {
                        // ✅ CRITICAL FIX: Add comprehensive safety checks
                        if (!currentQuestion) {
                          console.error('❌ currentQuestion is undefined');
                          return (
                            <div className="text-center text-red-600 p-4">
                              <p>Error: Question data is missing</p>
                            </div>
                          );
                        }

                        // Parse options with multiple fallbacks
                        let options: string[] = [];
                        
                        try {
                          if (typeof currentQuestion.options === 'string') {
                            // Try to parse JSON string
                            options = JSON.parse(currentQuestion.options);
                          } else if (Array.isArray(currentQuestion.options)) {
                            // Already an array
                            options = currentQuestion.options;
                          } else if (currentQuestion.options && typeof currentQuestion.options === 'object') {
                            // Convert object to array
                            options = Object.values(currentQuestion.options);
                          }
                        } catch (error) {
                          console.error('❌ Error parsing options:', error);
                          console.error('currentQuestion.options:', currentQuestion.options);
                        }

                        // Final safety check
                        if (!Array.isArray(options) || options.length === 0) {
                          console.error('❌ Options is not a valid array:', options);
                          console.error('currentQuestion:', currentQuestion);
                          return (
                            <div className="text-center text-red-600 p-4">
                              <p>Error: Question options are missing or invalid</p>
                              <button
                                onClick={() => window.location.reload()}
                                className="mt-4 px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 cursor-pointer"
                              >
                                Reload Game
                              </button>
                            </div>
                          );
                        }
                        
                        return options.map((option: string, index: number) => {
                          const isSelected = selectedAnswer === index;
                          const isEliminated = eliminatedOptions.includes(index);
                          const correctIndex = currentQuestion.correct_answer.charCodeAt(0) - 65;
                          const isCorrect = index === correctIndex;
                          const showResult = isAnswered;

                          return (
                            <button
                              key={index}
                              onClick={() => handleAnswerSelect(index)}
                              disabled={isEliminated || isAnswered}
                              className={`w-full p-3 sm:p-4 rounded-xl text-left font-semibold transition-all cursor-pointer text-sm sm:text-base ${
                                isEliminated
                                  ? 'bg-gray-100 text-gray-400 opacity-40'
                                  : showResult && isCorrect
                                  ? 'bg-emerald-500 text-white'
                                  : showResult && isSelected && !isCorrect
                                  ? 'bg-red-500 text-white'
                                  : isSelected
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-gray-50 text-gray-900 hover:bg-emerald-50 border-2 border-emerald-200'
                              }`}
                            >
                              <div className="flex items-center gap-2 sm:gap-3">
                                <div
                                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center font-bold flex-shrink-0 text-sm sm:text-base ${
                                    isSelected || (showResult && isCorrect)
                                      ? 'bg-white/20 text-white'
                                      : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {String.fromCharCode(65 + index)}
                                </div>
                                <span className="flex-1 break-words leading-snug">{option}</span>
                                {showResult && isCorrect && (
                                  <i className="ri-check-line text-xl sm:text-2xl flex-shrink-0"></i>
                                )}
                                {showResult && isSelected && !isCorrect && (
                                  <i className="ri-close-line text-xl sm:text-2xl flex-shrink-0"></i>
                                )}
                              </div>
                            </button>
                          );
                        });
                      })()}
                    </div>
                  )}

                  {/* Word Puzzle - MOBILE OPTIMIZED */}
                  {tournament?.game_type === 'word_puzzle' && (
                    <div className="space-y-4 sm:space-y-6">
                      {/* ✅ FIXED: Scrambled Letters - NO GAPS, WRAPPING LAYOUT */}
                      <div className="w-full px-2">
                        <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2 bg-gradient-to-r from-emerald-50 to-teal-50 px-3 sm:px-4 py-3 sm:py-4 rounded-xl sm:rounded-2xl border-2 border-emerald-200 max-w-full">
                          {scrambledLetters.map((letter: string, index: number) => (
                            <div
                              key={index}
                              className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 bg-white border-2 border-emerald-300 rounded-lg sm:rounded-xl flex items-center justify-center shadow-md flex-shrink-0"
                            >
                              <span className="text-xl sm:text-2xl md:text-3xl font-bold text-emerald-700">{letter}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Input - MOBILE OPTIMIZED */}
                      <div className="w-full max-w-md mx-auto px-2 sm:px-0">
                        <label className="block text-center text-gray-700 font-semibold mb-2 sm:mb-3 text-sm sm:text-base md:text-lg">
                          Type your guess:
                        </label>
                        <input
                          ref={inputRef}
                          type="text"
                          value={wordPuzzleAnswer}
                          onChange={(e) => setWordPuzzleAnswer(e.target.value)}
                          onKeyPress={handleWordPuzzleKeyPress}
                          disabled={isAnswered}
                          placeholder="Type answer..."
                          style={{
                            animation: hasWrongAnswer ? 'shake 0.5s' : 'none'
                          }}
                          className={`w-full px-3 sm:px-4 md:px-6 py-2.5 sm:py-3 md:py-4 text-lg sm:text-xl md:text-2xl font-bold text-center rounded-xl sm:rounded-2xl focus:outline-none focus:ring-4 bg-white shadow-lg uppercase tracking-wider disabled:bg-gray-100 transition-all ${
                            hasWrongAnswer
                              ? 'border-4 border-red-500'
                              : 'border-2 border-emerald-300 focus:ring-emerald-200 focus:border-emerald-500'
                          }`}
                          maxLength={currentQuestion?.correct_answer?.length || 20}
                          autoFocus
                        />
                      </div>
                    </div>
                  )}

                  {/* Submit Button - MOBILE OPTIMIZED */}
                  {tournament?.game_type === 'word_puzzle' && (
                    <div className="mt-6 sm:mt-8 flex justify-center px-2 sm:px-0">
                      <button
                        onClick={handleSubmitAnswer}
                        disabled={!wordPuzzleAnswer.trim() || isAnswered}
                        className={`w-full sm:w-auto px-6 sm:px-8 md:px-12 py-3 sm:py-3 md:py-4 rounded-xl sm:rounded-2xl font-bold text-base sm:text-lg md:text-xl transition-all whitespace-nowrap shadow-lg ${
                          wordPuzzleAnswer.trim() && !isAnswered
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:shadow-2xl hover:scale-105 cursor-pointer'
                            : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        }`}
                      >
                        {isAnswered ? 'Loading Next...' : (
                          <>
                            <i className="ri-check-line mr-2"></i>
                            Submit Answer
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* ✅ ADD: Global animation styles */}
                  <style>{`
                    @keyframes shake {
                      0%, 100% { transform: translateX(0); }
                      10%, 30%, 50%, 70%, 90% { transform: translateX(-10px); }
                      20%, 40%, 60%, 80% { transform: translateX(10px); }
                    }
                    .animate-shake {
                      animation: shake 0.5s;
                    }
                  `}</style>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}