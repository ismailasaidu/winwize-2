import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { audioManager } from '../../utils/audioManager';
import { supabase } from '../../lib/supabase';

// Sample demo word puzzles
const DEMO_PUZZLES = [
  {
    id: 1,
    word_to_solve: "ELEPHANT",
    hint: "A large mammal with a trunk",
    correct_answer: "ELEPHANT"
  },
  {
    id: 2,
    word_to_solve: "COMPUTER",
    hint: "An electronic device for processing data",
    correct_answer: "COMPUTER"
  },
  {
    id: 3,
    word_to_solve: "RAINBOW",
    hint: "Colorful arc in the sky after rain",
    correct_answer: "RAINBOW"
  }
];

export default function DemoWordPuzzlePage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [wordPuzzleAnswer, setWordPuzzleAnswer] = useState('');
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [wrongAnswers, setWrongAnswers] = useState(0);
  const [timeLeft, setTimeLeft] = useState(5);
  const [showResults, setShowResults] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [scrambledLetters, setScrambledLetters] = useState<string[]>([]);
  const [answerFeedback, setAnswerFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [hasWrongAnswer, setHasWrongAnswer] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  
  // Lifeline states - one use per demo game
  const [lifelineUsed, setLifelineUsed] = useState({
    hint: false,
    skipQuestion: false,
    extraTime: false
  });

  const currentQuestion = DEMO_PUZZLES[currentQuestionIndex];

  // Check if user is logged in
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
    };
    checkAuth();
  }, []);

  // Initialize scrambled letters
  useEffect(() => {
    if (currentQuestion?.word_to_solve) {
      const letters = currentQuestion.word_to_solve.split('');
      setScrambledLetters([...letters].sort(() => Math.random() - 0.5));
    }
  }, [currentQuestionIndex]);

  // Start background music
  useEffect(() => {
    if (!showResults) {
      audioManager.playBackgroundMusic().catch(() => {
        console.log('⚠️ Autoplay blocked');
      });

      return () => {
        audioManager.stopBackgroundMusic();
      };
    }
  }, [showResults]);

  // Timer effect
  useEffect(() => {
    if (showResults) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Time's up - mark as wrong and move to next
          setWrongAnswers(prevWrong => {
            const newWrongCount = prevWrong + 1;
            setTimeout(() => {
              handleNextQuestion(correctAnswers, newWrongCount, score);
            }, 100);
            return newWrongCount;
          });
          audioManager.play('wrong');
          return 5;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [currentQuestionIndex, showResults, correctAnswers, score]);

  // Auto-submit when correct answer is typed
  useEffect(() => {
    if (wordPuzzleAnswer.trim() && !isAnswered) {
      const normalizedGuess = wordPuzzleAnswer.trim().toUpperCase();
      const normalizedAnswer = currentQuestion.correct_answer.trim().toUpperCase();
      
      if (normalizedGuess === normalizedAnswer) {
        handleSubmitAnswer();
      }
    }
  }, [wordPuzzleAnswer]);

  const handleSubmitAnswer = () => {
    if (!wordPuzzleAnswer.trim() || isAnswered) return;
    
    const normalizedGuess = wordPuzzleAnswer.trim().toUpperCase();
    const normalizedAnswer = currentQuestion.correct_answer.trim().toUpperCase();
    const isCorrect = normalizedGuess === normalizedAnswer;
    
    if (isCorrect) {
      setIsAnswered(true);
      
      setCorrectAnswers(prevCorrect => {
        const newCorrect = prevCorrect + 1;
        setScore(prevScore => {
          const newScore = prevScore + 1;
          setTimeout(() => {
            handleNextQuestion(newCorrect, wrongAnswers, newScore);
          }, 800);
          return newScore;
        });
        return newCorrect;
      });
      
      setFeedback('✅ Correct! Great job!');
      setShowFeedback(true);
      audioManager.play('correct');
      setAnswerFeedback('correct');
      setTimeout(() => setAnswerFeedback(null), 500);
      
    } else {
      setFeedback(`❌ Wrong! Try again - you have ${timeLeft} seconds left.`);
      setShowFeedback(true);
      setHasWrongAnswer(true);
      audioManager.play('wrong');
      setAnswerFeedback('wrong');
      
      setTimeout(() => {
        setWordPuzzleAnswer('');
        setShowFeedback(false);
        setAnswerFeedback(null);
        setHasWrongAnswer(false);
      }, 1500);
    }
  };

  const handleWordPuzzleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSubmitAnswer();
    }
  };

  const handleNextQuestion = (finalCorrect?: number, finalWrong?: number, finalScore?: number) => {
    const correctToUse = finalCorrect !== undefined ? finalCorrect : correctAnswers;
    const wrongToUse = finalWrong !== undefined ? finalWrong : wrongAnswers;
    const scoreToUse = finalScore !== undefined ? finalScore : score;
    
    if (currentQuestionIndex >= DEMO_PUZZLES.length - 1) {
      finishDemo(correctToUse, wrongToUse, scoreToUse);
      return;
    }

    setCurrentQuestionIndex((prev) => prev + 1);
    setWordPuzzleAnswer('');
    setIsAnswered(false);
    setShowHint(false);
    setTimeLeft(5);
    setShowFeedback(false);
  };

  const finishDemo = (finalCorrect?: number, finalWrong?: number, finalScore?: number) => {
    audioManager.stopBackgroundMusic();
    
    const correctToUse = finalCorrect !== undefined ? finalCorrect : correctAnswers;
    const wrongToUse = finalWrong !== undefined ? finalWrong : wrongAnswers;
    const scoreToUse = finalScore !== undefined ? finalScore : score;
    
    setCorrectAnswers(correctToUse);
    setWrongAnswers(wrongToUse);
    setScore(scoreToUse);
    setShowResults(true);
  };

  // Lifeline: Hint - Show word description (NOT reveal letter)
  const useHint = () => {
    if (lifelineUsed.hint) return;
    
    setShowHint(true);
    setLifelineUsed(prev => ({ ...prev, hint: true }));
  };

  // Lifeline: Skip Question
  const useSkipQuestion = () => {
    if (lifelineUsed.skipQuestion || isAnswered) return;
    
    setLifelineUsed(prev => ({ ...prev, skipQuestion: true }));
    handleNextQuestion();
  };

  // Lifeline: Extra Time (+15 seconds)
  const useExtraTime = () => {
    if (lifelineUsed.extraTime || isAnswered) return;
    
    setTimeLeft(prev => prev + 15);
    setLifelineUsed(prev => ({ ...prev, extraTime: true }));
  };

  if (showResults) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-2xl w-full text-center">
          <div className="w-20 h-20 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full flex items-center justify-center mx-auto mb-6">
            <i className="ri-trophy-line text-4xl text-white"></i>
          </div>
          
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Demo Complete!</h1>
          <p className="text-xl text-gray-600 mb-8">Here's how you did:</p>
          
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-emerald-100 rounded-2xl p-6">
              <div className="text-4xl font-bold text-emerald-600 mb-2">{score}</div>
              <div className="text-sm text-gray-600">Score</div>
            </div>
            <div className="bg-green-100 rounded-2xl p-6">
              <div className="text-4xl font-bold text-green-600 mb-2">{correctAnswers}</div>
              <div className="text-sm text-gray-600">Correct</div>
            </div>
            <div className="bg-red-100 rounded-2xl p-6">
              <div className="text-4xl font-bold text-red-600 mb-2">{wrongAnswers}</div>
              <div className="text-sm text-gray-600">Wrong</div>
            </div>
          </div>

          {!isLoggedIn && (
            <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 rounded-2xl p-6 mb-6">
              <h3 className="text-xl font-bold text-gray-900 mb-2">🎮 Ready for Real Tournaments?</h3>
              <p className="text-gray-600 mb-4">
                Sign up now to compete for real prizes, climb the leaderboard, and win cash rewards!
              </p>
            </div>
          )}

          <div className="flex gap-3">
            {!isLoggedIn ? (
              <>
                <button
                  onClick={() => navigate('/signup')}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-8 py-4 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-user-add-line mr-2"></i>
                  Sign Up Now
                </button>
                <button
                  onClick={() => navigate('/')}
                  className="flex-1 bg-gray-200 text-gray-700 px-8 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all cursor-pointer whitespace-nowrap"
                >
                  Back to Home
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => navigate('/')}
                  className="flex-1 bg-gray-200 text-gray-700 px-8 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all cursor-pointer whitespace-nowrap"
                >
                  Back to Home
                </button>
                <button
                  onClick={() => navigate('/dashboard')}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-500 text-white px-8 py-4 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  Back to Dashboard
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Full Screen Feedback Overlay */}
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

      <div className="fixed inset-0 bg-gradient-to-br from-emerald-50 via-teal-50 to-green-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white/80 backdrop-blur-sm border-b border-emerald-200 flex-shrink-0 shadow-sm">
          <div className="px-3 sm:px-4 py-1.5 sm:py-2">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center gap-1 sm:gap-2 text-gray-600 hover:text-emerald-600 transition-colors cursor-pointer flex-shrink-0"
              >
                <i className="ri-arrow-left-line text-base sm:text-lg"></i>
                <span className="hidden sm:inline font-semibold text-xs sm:text-sm">Exit</span>
              </button>

              <div className="text-center flex-1 mx-2 min-w-0">
                <h1 className="text-xs sm:text-base font-bold text-gray-900 truncate">
                  Demo Word Puzzle
                </h1>
                <p className="text-[10px] sm:text-xs text-gray-500">
                  Q {currentQuestionIndex + 1}/{DEMO_PUZZLES.length}
                </p>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
                <div className="bg-emerald-100 text-emerald-700 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg font-bold text-xs whitespace-nowrap">
                  {score}
                </div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-1.5 sm:mt-2 bg-gray-200 rounded-full h-1 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                style={{ width: `${((currentQuestionIndex + 1) / DEMO_PUZZLES.length) * 100}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Stats Bar */}
        <div className="bg-white/60 backdrop-blur-sm border-b border-emerald-100 flex-shrink-0">
          <div className="px-3 sm:px-4 py-1 sm:py-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              {/* Timer */}
              <div className={`flex items-center gap-1 px-2 sm:px-3 py-1 rounded-lg font-bold ${
                timeLeft <= 5 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'
              }`}>
                <i className="ri-timer-line text-xs sm:text-sm"></i>
                <span>{timeLeft}s</span>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-1.5">
                <div className="bg-emerald-100 text-emerald-700 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg font-semibold">
                  ✓ {correctAnswers}
                </div>
                <div className="bg-red-100 text-red-700 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg font-semibold">
                  ✗ {wrongAnswers}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content - Fixed height with internal scroll */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="h-full flex items-center justify-center p-2 sm:p-3">
            <div className="w-full max-w-3xl mx-auto">
              {/* Hint */}
              {showHint && (
                <div className="mb-2 sm:mb-3 bg-gradient-to-r from-emerald-100 to-teal-100 border-2 border-emerald-300 rounded-lg sm:rounded-xl p-2 sm:p-3 shadow-lg">
                  <div className="flex items-start gap-2">
                    <div className="w-6 h-6 sm:w-8 sm:h-8 bg-emerald-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <i className="ri-lightbulb-fill text-sm sm:text-base text-white"></i>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-emerald-800 mb-1">💡 Hint</h3>
                      <p className="text-xs sm:text-sm text-emerald-700 leading-snug break-words">
                        {currentQuestion.hint}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Question Card */}
              <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl border-2 border-emerald-200 overflow-hidden">
                {/* Question Header */}
                <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-3 sm:px-4 py-2 sm:py-3 text-center">
                  <h2 className="text-sm sm:text-base md:text-lg font-bold text-white break-words leading-snug">
                    Unscramble these letters:
                  </h2>
                </div>

                {/* Answer Section */}
                <div className="p-3 sm:p-4">
                  {/* Lifelines Section */}
                  <div className="mb-3 sm:mb-4 pb-2 sm:pb-3 border-b border-gray-100">
                    <div className="flex justify-center items-center gap-1.5 sm:gap-2 flex-wrap">
                      {/* Hint Lifeline */}
                      <button
                        onClick={useHint}
                        disabled={lifelineUsed.hint}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition-all text-[10px] sm:text-xs whitespace-nowrap ${
                          lifelineUsed.hint
                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:shadow-lg hover:scale-105 cursor-pointer'
                        }`}
                      >
                        <i className="ri-lightbulb-line text-xs sm:text-sm"></i>
                        <span>Hint</span>
                      </button>

                      {/* Skip Question Lifeline */}
                      <button
                        onClick={useSkipQuestion}
                        disabled={lifelineUsed.skipQuestion || isAnswered}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition-all text-[10px] sm:text-xs whitespace-nowrap ${
                          lifelineUsed.skipQuestion
                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:shadow-lg hover:scale-105 cursor-pointer'
                        }`}
                      >
                        <i className="ri-skip-forward-line text-xs sm:text-sm"></i>
                        <span>Skip</span>
                      </button>

                      {/* Extra Time Lifeline */}
                      <button
                        onClick={useExtraTime}
                        disabled={lifelineUsed.extraTime || isAnswered}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition-all text-[10px] sm:text-xs whitespace-nowrap ${
                          lifelineUsed.extraTime
                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:shadow-lg hover:scale-105 cursor-pointer'
                        }`}
                      >
                        <i className="ri-time-line text-xs sm:text-sm"></i>
                        <span>+15s</span>
                      </button>
                    </div>
                  </div>

                  {/* Scrambled Letters */}
                  <div className="w-full mb-3 sm:mb-4">
                    <div className="flex flex-wrap justify-center gap-1 sm:gap-1.5 bg-gradient-to-r from-emerald-50 to-teal-50 px-2 sm:px-3 py-2 sm:py-3 rounded-lg sm:rounded-xl border-2 border-emerald-200 max-w-full">
                      {scrambledLetters.map((letter: string, index: number) => (
                        <div
                          key={index}
                          className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 bg-white border-2 border-emerald-300 rounded-lg flex items-center justify-center shadow-md flex-shrink-0"
                        >
                          <span className="text-base sm:text-xl md:text-2xl font-bold text-emerald-700">{letter}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Feedback Message */}
                  {showFeedback && (
                    <div className={`mb-2 sm:mb-3 p-2 rounded-lg text-center font-semibold text-xs sm:text-sm ${
                      feedback.includes('✅') ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {feedback}
                    </div>
                  )}

                  {/* Input */}
                  <div className="w-full max-w-md mx-auto mb-3 sm:mb-4">
                    <label className="block text-center text-gray-700 font-semibold mb-1.5 sm:mb-2 text-xs sm:text-sm">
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
                      className={`w-full px-3 sm:px-4 py-2 sm:py-2.5 text-base sm:text-lg font-bold text-center rounded-lg sm:rounded-xl focus:outline-none focus:ring-4 bg-white shadow-lg uppercase tracking-wider disabled:bg-gray-100 transition-all ${
                        hasWrongAnswer
                          ? 'border-4 border-red-500'
                          : 'border-2 border-emerald-300 focus:ring-emerald-200 focus:border-emerald-500'
                      }`}
                      maxLength={currentQuestion?.correct_answer?.length || 20}
                      autoFocus
                    />
                  </div>

                  {/* Submit Button - Hidden but kept for manual submission if needed */}
                  <div className="flex justify-center">
                    <button
                      onClick={handleSubmitAnswer}
                      disabled={!wordPuzzleAnswer.trim() || isAnswered}
                      className={`w-full sm:w-auto px-4 sm:px-6 py-2 sm:py-2.5 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all whitespace-nowrap shadow-lg ${
                        wordPuzzleAnswer.trim() && !isAnswered
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:shadow-2xl hover:scale-105 cursor-pointer'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      {isAnswered ? 'Loading Next...' : (
                        <>
                          <i className="ri-check-line mr-1 sm:mr-2"></i>
                          Submit Answer
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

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
    </>
  );
}