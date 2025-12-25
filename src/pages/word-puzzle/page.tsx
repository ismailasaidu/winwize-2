import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { supabase, authHelpers } from '../../lib/supabase';
import { audioManager } from '../../utils/audioManager';

interface WordPuzzleQuestion {
  id: string;
  scrambledWord: string;
  correctAnswer: string;
  category: string;
  difficulty: string;
}

export default function WordPuzzleGame() {
  const [user, setUser] = useState<any>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  
  // ✅ Check if this is tournament mode
  const isTournamentMode = searchParams.get('tournament') === 'true';
  const tournamentId = searchParams.get('tournamentId');
  
  // Game state
  const [questions, setQuestions] = useState<WordPuzzleQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentWord, setCurrentWord] = useState('');
  const [score, setScore] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [wrongAnswers, setWrongAnswers] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [timePerQuestion, setTimePerQuestion] = useState(30);
  const [gameOver, setGameOver] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [showFeedback, setShowFeedback] = useState(false);
  const [lifelines, setLifelines] = useState({
    hint: { used: false, available: false, remaining: 0 },
    extra_time: { used: false, available: false, remaining: 0 },
    skip: { used: false, available: false, remaining: 0 }
  });
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [firstLetter, setFirstLetter] = useState('');
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [wrongAttempts, setWrongAttempts] = useState<string[]>([]); // Track wrong attempts
  const [answerLocked, setAnswerLocked] = useState(false); // Lock when correct answer found
  
  // ✅ NEW: Store extra time bonus from admin settings
  const [extraTimeBonus, setExtraTimeBonus] = useState(10); // Default 10 seconds
  
  const timerRef = useRef<NodeJS.Timeout>();
  const currentQuestion = questions[currentQuestionIndex];

  // ✅ Get current user
  useEffect(() => {
    const getCurrentUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    getCurrentUser();
  }, []);

  // ✅ Start background music automatically (NO MODAL)
  useEffect(() => {
    audioManager.playBackgroundMusic();
    
    return () => {
      audioManager.stopBackgroundMusic();
    };
  }, []);

  // ✅ LOAD USER LIFELINES FROM DATABASE
  const loadUserLifelines = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_lifelines')
        .select('*')
        .eq('user_id', userId);

      if (error) {
        console.error('Error loading lifelines:', error);
        return;
      }

      const lifelineMap: Record<string, number> = {};
      if (data) {
        data.forEach(item => {
          lifelineMap[item.lifeline_type] = item.quantity || 0;
        });
      }

      setLifelines({
        hint: { 
          used: false, 
          available: (lifelineMap['hint'] || 0) > 0, 
          remaining: lifelineMap['hint'] || 0 
        },
        extra_time: { 
          used: false, 
          available: (lifelineMap['extra_time'] || 0) > 0, 
          remaining: lifelineMap['extra_time'] || 0 
        },
        skip: { 
          used: false, 
          available: (lifelineMap['skip'] || 0) > 0, 
          remaining: lifelineMap['skip'] || 0 
        }
      });
    } catch (error) {
      console.error('Error loading user lifelines:', error);
    }
  };

  // ✅ NEW: Load extra time bonus from admin settings
  useEffect(() => {
    const loadExtraTimeBonus = async () => {
      try {
        console.log('🔄 Loading extra time bonus from admin settings...');
        
        const { data, error } = await supabase
          .from('admin_settings')
          .select('setting_value')
          .eq('setting_key', 'lifeline_extra_time_time_bonus')
          .single();

        if (error) {
          console.error('❌ Error loading extra time bonus:', error);
          console.log('⚠️ Using default 10 seconds');
          return;
        }

        if (data && data.setting_value) {
          const bonus = parseInt(data.setting_value);
          console.log(`✅ Extra time bonus loaded from database: ${bonus} seconds`);
          setExtraTimeBonus(bonus);
        } else {
          console.log('⚠️ No extra time bonus found in database, using default 10 seconds');
        }
      } catch (error) {
        console.error('❌ Error loading extra time bonus:', error);
        console.log('⚠️ Using default 10 seconds');
      }
    };

    loadExtraTimeBonus();
  }, []);

  // ✅ Load tournament questions
  useEffect(() => {
    if (user && isTournamentMode && tournamentId) {
      loadTournamentQuestions();
      loadUserLifelines(user.id);
    }
  }, [user, isTournamentMode, tournamentId]);

  const loadTournamentQuestions = async () => {
    try {
      const { data: tournament, error: tournamentError } = await supabase
        .from('tournaments')
        .select('*')
        .eq('id', tournamentId)
        .single();

      if (tournamentError || !tournament) {
        console.error('Tournament not found');
        navigate('/dashboard');
        return;
      }

      // Get tournament questions
      const { data: tournamentQuestions, error: questionsError } = await supabase
        .from('tournament_questions')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('question_order', { ascending: true });

      if (questionsError || !tournamentQuestions || tournamentQuestions.length === 0) {
        console.error('No questions found');
        navigate('/dashboard');
        return;
      }

      // Format questions for Word Puzzle
      const formattedQuestions: WordPuzzleQuestion[] = tournamentQuestions.map(q => ({
        id: q.id,
        scrambledWord: q.question_text,
        correctAnswer: q.correct_answer,
        category: q.category || 'General',
        difficulty: q.difficulty || 'medium'
      }));

      setQuestions(formattedQuestions);
      setTimePerQuestion(tournament.time_per_question || 30);
      setTimeLeft(tournament.time_per_question || 30);
      setStartTime(Date.now());

      // Register participant
      await supabase
        .from('tournament_participants')
        .upsert({
          tournament_id: tournamentId,
          user_id: user.id,
          status: 'in_progress',
          correct_answers: 0,
          wrong_answers: 0,
          score: 0
        }, {
          onConflict: 'tournament_id,user_id'
        });

    } catch (error) {
      console.error('Error loading tournament:', error);
      navigate('/dashboard');
    }
  };

  // ✅ Timer effect with AUTO-ADVANCE when time runs out
  useEffect(() => {
    if (timeLeft > 0 && !gameOver && questions.length > 0) {
      timerRef.current = setTimeout(() => {
        setTimeLeft(timeLeft - 1);
      }, 1000);
    } else if (timeLeft === 0 && !gameOver && questions.length > 0) {
      // ✅ AUTO-ADVANCE: Mark as wrong and move to next question
      handleTimeUp();
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [timeLeft, gameOver, questions]);

  // ✅ FIXED: Handle submit word - allow multiple attempts
  const handleSubmitWord = () => {
    if (!currentWord.trim() || gameOver || !currentQuestion || answerLocked) return;

    const userAnswer = currentWord.trim().toUpperCase();
    const correctAnswer = currentQuestion.correctAnswer.toUpperCase();
    
    if (userAnswer === correctAnswer) {
      // ✅ Correct answer - lock and advance
      setAnswerLocked(true);
      setCorrectAnswers(prev => prev + 1);
      setScore(prev => prev + 100);
      setFeedback('✅ Correct! Great job!');
      setShowFeedback(true);
      audioManager.playSound('correct');

      // Move to next question after showing feedback
      setTimeout(() => {
        setShowFeedback(false);
        moveToNextQuestion();
      }, 2000);
    } else {
      // ✅ Wrong answer - track attempt but allow retry
      setWrongAttempts(prev => [...prev, userAnswer]);
      setFeedback(`❌ Wrong! Try again - you have ${timeLeft} seconds left.`);
      setShowFeedback(true);
      audioManager.playSound('wrong');
      
      // Clear input and feedback after brief moment
      setTimeout(() => {
        setCurrentWord('');
        setShowFeedback(false);
      }, 1500);
    }
  };

  // ✅ Move to next question and reset state
  const moveToNextQuestion = () => {
    setCurrentWord('');
    setHintRevealed(false);
    setFirstLetter('');
    setWrongAttempts([]);
    setAnswerLocked(false);
    
    // Reset lifeline usage for new question
    setLifelines(prev => ({
      hint: { ...prev.hint, used: false },
      extra_time: { ...prev.extra_time, used: false },
      skip: { ...prev.skip, used: false }
    }));

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setTimeLeft(timePerQuestion);
    } else {
      endGame();
    }
  };

  // ✅ Handle time up - mark as wrong and move to next
  const handleTimeUp = () => {
    if (!answerLocked) {
      setWrongAnswers(prev => prev + 1);
      setFeedback(`⏰ Time's up! The correct answer was: ${currentQuestion.correctAnswer}`);
      setShowFeedback(true);
      audioManager.playSound('wrong');

      setTimeout(() => {
        setShowFeedback(false);
        moveToNextQuestion();
      }, 2000);
    }
  };

  // Block navigation during tournament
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

    window.history.pushState(null, '', window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isTournamentMode]);

  const handleUseLifeline = async (type: string) => {
    if (!user || gameOver) return;

    try {
      // Check if lifeline is available
      if (lifelines[type as keyof typeof lifelines].used || !lifelines[type as keyof typeof lifelines].available) {
        setShowPurchaseModal(true);
        return;
      }

      // Deduct lifeline from database
      const { error } = await supabase
        .from('user_lifelines')
        .update({ quantity: lifelines[type as keyof typeof lifelines].remaining - 1 })
        .eq('user_id', user.id)
        .eq('lifeline_type', type);

      if (error) {
        console.error('Error using lifeline:', error);
        return;
      }

      // Update local state
      setLifelines(prev => ({
        ...prev,
        [type]: {
          ...prev[type as keyof typeof lifelines],
          used: true,
          remaining: prev[type as keyof typeof lifelines].remaining - 1,
          available: prev[type as keyof typeof lifelines].remaining - 1 > 0
        }
      }));

      // Apply lifeline effect
      switch(type) {
        case 'hint':
          // ✅ Show first letter of the answer
          if (currentQuestion) {
            const firstChar = currentQuestion.correctAnswer.charAt(0).toUpperCase();
            setFirstLetter(firstChar);
            setHintRevealed(true);
            setFeedback(`💡 Hint: The word starts with "${firstChar}"`);
            setShowFeedback(true);
            setTimeout(() => setShowFeedback(false), 3000);
          }
          break;
        case 'extra_time':
          // ✅ CRITICAL FIX: Use admin-configured time bonus instead of hardcoded 10
          console.log(`⏰ Adding ${extraTimeBonus} seconds to timer (from admin settings)`);
          setTimeLeft(prev => prev + extraTimeBonus);
          setFeedback(`⏰ +${extraTimeBonus} seconds added!`);
          setShowFeedback(true);
          setTimeout(() => setShowFeedback(false), 2000);
          break;
        case 'skip':
          setFeedback('⏭️ Question skipped!');
          setShowFeedback(true);
          setTimeout(() => {
            setShowFeedback(false);
            moveToNextQuestion();
          }, 1500);
          break;
      }
    } catch (error) {
      console.error('Error using lifeline:', error);
    }
  };

  const endGame = async () => {
    setGameOver(true);
    
    const totalTime = Math.floor((Date.now() - startTime) / 1000);

    // Save results to database
    if (isTournamentMode && tournamentId && user) {
      try {
        await supabase
          .from('tournament_participants')
          .update({
            status: 'completed',
            correct_answers: correctAnswers,
            wrong_answers: wrongAnswers,
            score: score,
            completion_time: totalTime
          })
          .eq('tournament_id', tournamentId)
          .eq('user_id', user.id);

        // Navigate to results page
        setTimeout(() => {
          navigate(`/tournament-results?tournamentId=${tournamentId}`);
        }, 2000);
      } catch (error) {
        console.error('Error saving results:', error);
      }
    }
  };

  const handleBackClick = () => {
    if (isTournamentMode) {
      return; // Block navigation during tournament
    }
    navigate('/dashboard');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!currentQuestion) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading tournament...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-blue-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={handleBackClick}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <i className="ri-arrow-left-line text-xl text-gray-700"></i>
              </button>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Word Puzzle Tournament</h1>
                <p className="text-sm text-gray-600">Unscramble the letters</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-blue-50 px-3 py-2 rounded-lg">
                <i className="ri-time-line text-blue-600"></i>
                <span className="font-semibold text-blue-600">{formatTime(timeLeft)}</span>
              </div>
              <div className="flex items-center gap-2 bg-purple-50 px-3 py-2 rounded-lg">
                <i className="ri-trophy-line text-purple-600"></i>
                <span className="font-semibold text-purple-600">{score}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Question Progress */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">
              Question {currentQuestionIndex + 1} of {questions.length}
            </span>
            <span className="text-sm font-medium text-purple-600">
              {Math.round(((currentQuestionIndex + 1) / questions.length) * 100)}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Category */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <div className="flex items-center gap-2">
            <i className="ri-bookmark-line text-purple-600"></i>
            <span className="text-sm font-medium text-gray-600">Category:</span>
            <span className="text-sm font-semibold text-gray-900">{currentQuestion.category}</span>
          </div>
        </div>

        {/* Scrambled Letters Grid */}
        <div className="bg-white rounded-xl shadow-lg p-4 sm:p-6 mb-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 text-center break-words">
            Unscramble these letters:
          </h2>
          
          <div className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-4 max-w-full">
            {currentQuestion.scrambledWord.split('').map((letter, index) => (
              <div
                key={index}
                className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 flex items-center justify-center bg-gradient-to-br from-purple-500 to-pink-500 text-white text-xl sm:text-2xl font-bold rounded-lg shadow-md"
              >
                {letter.toUpperCase()}
              </div>
            ))}
          </div>

          {/* Hint Display */}
          {hintRevealed && firstLetter && (
            <div className="mt-4 p-3 bg-yellow-50 border-2 border-yellow-400 rounded-lg text-center">
              <p className="text-sm font-medium text-yellow-800">
                💡 First Letter: <span className="text-2xl font-bold">{firstLetter}</span>
              </p>
            </div>
          )}
        </div>

        {/* Word Input */}
        <div className="bg-white rounded-xl shadow-lg p-3 sm:p-6 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
            <input
              type="text"
              value={currentWord}
              onChange={(e) => setCurrentWord(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && handleSubmitWord()}
              placeholder="Type your answer..."
              className="flex-1 px-3 sm:px-4 py-2 sm:py-3 text-sm sm:text-base border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 transition-colors"
              disabled={gameOver || answerLocked}
            />
            <button
              onClick={handleSubmitWord}
              disabled={!currentWord.trim() || gameOver || answerLocked}
              className="px-4 sm:px-6 py-2 sm:py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white text-sm sm:text-base font-semibold rounded-lg hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all whitespace-nowrap cursor-pointer"
            >
              Submit Answer
            </button>
          </div>
          
          {/* ✅ Show feedback with retry hint */}
          {showFeedback && feedback && (
            <div className={`mt-3 sm:mt-4 p-2 sm:p-3 rounded-lg text-xs sm:text-sm font-medium ${
              feedback.includes('Correct') || feedback.includes('Great')
                ? 'bg-green-100 text-green-800'
                : feedback.includes('Wrong') && !feedback.includes('Time')
                ? 'bg-orange-100 text-orange-800'
                : 'bg-red-100 text-red-800'
            }`}>
              {feedback}
            </div>
          )}

          {/* ✅ Show wrong attempts count */}
          {wrongAttempts.length > 0 && !answerLocked && (
            <div className="mt-3 p-2 bg-blue-50 border-l-4 border-blue-400 rounded">
              <p className="text-xs sm:text-sm text-blue-800">
                <i className="ri-information-line mr-1"></i>
                Attempts: {wrongAttempts.length} | Keep trying! {timeLeft}s remaining
              </p>
            </div>
          )}
        </div>

        {/* Lifelines */}
        <div className="bg-white rounded-xl shadow-lg p-3 sm:p-6">
          <h3 className="text-base sm:text-lg font-bold text-gray-900 mb-3 sm:mb-4">Lifelines:</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {/* Hint Lifeline */}
            <button
              onClick={() => handleUseLifeline('hint')}
              disabled={lifelines.hint.used || !lifelines.hint.available || gameOver}
              className={`p-3 sm:p-4 rounded-xl border-2 transition-all ${
                lifelines.hint.used || !lifelines.hint.available
                  ? 'border-gray-300 bg-gray-100 opacity-50 cursor-not-allowed'
                  : 'border-yellow-400 bg-yellow-50 hover:bg-yellow-100 hover:shadow-lg cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-2 sm:gap-3 mb-2">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-yellow-400 rounded-full flex items-center justify-center">
                  <i className="ri-lightbulb-line text-base sm:text-lg text-white"></i>
                </div>
                <div className="text-left flex-1">
                  <p className="text-xs sm:text-sm font-bold text-gray-900">Hint</p>
                  <p className="text-xs text-gray-600">Remaining: {lifelines.hint.remaining}</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 text-left">Show first letter</p>
            </button>

            {/* Extra Time Lifeline */}
            <button
              onClick={() => handleUseLifeline('extra_time')}
              disabled={lifelines.extra_time.used || !lifelines.extra_time.available || gameOver}
              className={`p-3 sm:p-4 rounded-xl border-2 transition-all ${
                lifelines.extra_time.used || !lifelines.extra_time.available
                  ? 'border-gray-300 bg-gray-100 opacity-50 cursor-not-allowed'
                  : 'border-blue-400 bg-blue-50 hover:bg-blue-100 hover:shadow-lg cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-2 sm:gap-3 mb-2">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-400 rounded-full flex items-center justify-center">
                  <i className="ri-time-line text-base sm:text-lg text-white"></i>
                </div>
                <div className="text-left flex-1">
                  <p className="text-xs sm:text-sm font-bold text-gray-900">Extra Time</p>
                  <p className="text-xs text-gray-600">Remaining: {lifelines.extra_time.remaining}</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 text-left">Add {extraTimeBonus} seconds</p>
            </button>

            {/* Skip Lifeline */}
            <button
              onClick={() => handleUseLifeline('skip')}
              disabled={lifelines.skip.used || !lifelines.skip.available || gameOver}
              className={`p-3 sm:p-4 rounded-xl border-2 transition-all ${
                lifelines.skip.used || !lifelines.skip.available
                  ? 'border-gray-300 bg-gray-100 opacity-50 cursor-not-allowed'
                  : 'border-green-400 bg-green-50 hover:bg-green-100 hover:shadow-lg cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-2 sm:gap-3 mb-2">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-green-400 rounded-full flex items-center justify-center">
                  <i className="ri-skip-forward-line text-base sm:text-lg text-white"></i>
                </div>
                <div className="text-left flex-1">
                  <p className="text-xs sm:text-sm font-bold text-gray-900">Skip</p>
                  <p className="text-xs text-gray-600">Remaining: {lifelines.skip.remaining}</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 text-left">Skip this question</p>
            </button>
          </div>
        </div>

        {/* Game Over Section */}
        {gameOver && (
          <div className="bg-white rounded-xl shadow-lg p-3 sm:p-6 mt-4 sm:mt-6 text-center">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-3 sm:mb-4">
              🎉 Tournament Complete!
            </h2>
            <p className="text-gray-600 mb-2">Correct: {correctAnswers} | Wrong: {wrongAnswers}</p>
            <p className="text-gray-600 mb-4">Final Score: {score} points</p>
            <p className="text-sm text-gray-500">Redirecting to results...</p>
          </div>
        )}
      </div>
    </div>
  );
}
