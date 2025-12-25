import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { audioManager } from '../../utils/audioManager';
import { supabase } from '../../lib/supabase';

// Sample demo questions
const DEMO_QUESTIONS = [
  {
    id: 1,
    question: "What is the capital of France?",
    options: ["London", "Berlin", "Paris", "Madrid"],
    correct_answer: "C",
    hint: "Known as the City of Light"
  },
  {
    id: 2,
    question: "Which planet is known as the Red Planet?",
    options: ["Venus", "Mars", "Jupiter", "Saturn"],
    correct_answer: "B",
    hint: "Named after the Roman god of war"
  },
  {
    id: 3,
    question: "What is 15 + 27?",
    options: ["40", "42", "44", "46"],
    correct_answer: "B",
    hint: "The answer is between 40 and 45"
  },
  {
    id: 4,
    question: "Who painted the Mona Lisa?",
    options: ["Michelangelo", "Leonardo da Vinci", "Raphael", "Donatello"],
    correct_answer: "B",
    hint: "He was also an inventor and scientist"
  },
  {
    id: 5,
    question: "What is the largest ocean on Earth?",
    options: ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Pacific Ocean"],
    correct_answer: "D",
    hint: "It covers more than 30% of Earth's surface"
  }
];

export default function DemoTriviaPage() {
  const navigate = useNavigate();
  
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [wrongAnswers, setWrongAnswers] = useState(0);
  const [timeLeft, setTimeLeft] = useState(5);
  const [showResults, setShowResults] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  
  // Lifeline states - one use per demo game
  const [lifelineUsed, setLifelineUsed] = useState({
    fiftyFifty: false,
    skipQuestion: false,
    extraTime: false,
    hint: false
  });
  const [removedOptions, setRemovedOptions] = useState<number[]>([]);

  const currentQuestion = DEMO_QUESTIONS[currentQuestionIndex];

  // Check if user is logged in
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
    };
    checkAuth();
  }, []);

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

  const handleAnswerSelect = (index: number) => {
    if (isAnswered || removedOptions.includes(index)) return;
    
    setSelectedAnswer(index);
    setIsAnswered(true);
    
    const correctIndex = currentQuestion.correct_answer.charCodeAt(0) - 65;
    const isCorrect = index === correctIndex;
    
    if (isCorrect) {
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
      
      audioManager.play('correct');
      setAnswerFeedback('correct');
      setTimeout(() => setAnswerFeedback(null), 500);
      
    } else {
      setWrongAnswers(prevWrong => {
        const newWrong = prevWrong + 1;
        setTimeout(() => {
          handleNextQuestion(correctAnswers, newWrong, score);
        }, 800);
        return newWrong;
      });
      
      audioManager.play('wrong');
      setAnswerFeedback('wrong');
      setTimeout(() => setAnswerFeedback(null), 500);
    }
  };

  const handleNextQuestion = (finalCorrect?: number, finalWrong?: number, finalScore?: number) => {
    const correctToUse = finalCorrect !== undefined ? finalCorrect : correctAnswers;
    const wrongToUse = finalWrong !== undefined ? finalWrong : wrongAnswers;
    const scoreToUse = finalScore !== undefined ? finalScore : score;
    
    if (currentQuestionIndex >= DEMO_QUESTIONS.length - 1) {
      finishDemo(correctToUse, wrongToUse, scoreToUse);
      return;
    }

    setCurrentQuestionIndex((prev) => prev + 1);
    setSelectedAnswer(null);
    setIsAnswered(false);
    setShowHint(false);
    setRemovedOptions([]);
    setTimeLeft(5);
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

  // Lifeline: 50/50 - Remove 2 wrong answers
  const useFiftyFifty = () => {
    if (lifelineUsed.fiftyFifty || isAnswered) return;
    
    const correctIndex = currentQuestion.correct_answer.charCodeAt(0) - 65;
    const wrongIndices = [0, 1, 2, 3].filter(i => i !== correctIndex);
    
    // Randomly select 2 wrong answers to remove
    const toRemove = wrongIndices.sort(() => Math.random() - 0.5).slice(0, 2);
    setRemovedOptions(toRemove);
    setLifelineUsed(prev => ({ ...prev, fiftyFifty: true }));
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

  // Lifeline: Hint
  const useHint = () => {
    if (lifelineUsed.hint) return;
    
    setShowHint(true);
    setLifelineUsed(prev => ({ ...prev, hint: true }));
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
                  Demo Trivia Tournament
                </h1>
                <p className="text-[10px] sm:text-xs text-gray-500">
                  Q {currentQuestionIndex + 1}/{DEMO_QUESTIONS.length}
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
                style={{ width: `${((currentQuestionIndex + 1) / DEMO_QUESTIONS.length) * 100}%` }}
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
                      <p className="text-xs sm:text-sm text-emerald-700 leading-snug break-words">{currentQuestion.hint}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Question Card */}
              <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl border-2 border-emerald-200 overflow-hidden">
                {/* Question Header */}
                <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-3 sm:px-4 py-2 sm:py-3 text-center">
                  <h2 className="text-sm sm:text-base md:text-lg font-bold text-white break-words leading-snug">
                    {currentQuestion.question}
                  </h2>
                </div>

                {/* Answer Section */}
                <div className="p-3 sm:p-4">
                  {/* Lifelines Section */}
                  <div className="mb-3 sm:mb-4 pb-2 sm:pb-3 border-b border-gray-100">
                    <div className="flex justify-center items-center gap-1.5 sm:gap-2 flex-wrap">
                      {/* 50/50 Lifeline */}
                      <button
                        onClick={useFiftyFifty}
                        disabled={lifelineUsed.fiftyFifty || isAnswered}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg font-bold transition-all text-[10px] sm:text-xs whitespace-nowrap ${
                          lifelineUsed.fiftyFifty
                            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                            : 'bg-gradient-to-r from-purple-500 to-purple-600 text-white hover:shadow-lg hover:scale-105 cursor-pointer'
                        }`}
                      >
                        <i className="ri-divide-line text-xs sm:text-sm"></i>
                        <span>50/50</span>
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
                    </div>
                  </div>

                  {/* Options */}
                  <div className="space-y-1.5 sm:space-y-2">
                    {currentQuestion.options.map((option: string, index: number) => {
                      const isSelected = selectedAnswer === index;
                      const correctIndex = currentQuestion.correct_answer.charCodeAt(0) - 65;
                      const isCorrect = index === correctIndex;
                      const showResult = isAnswered;
                      const isRemoved = removedOptions.includes(index);

                      if (isRemoved) {
                        return (
                          <div
                            key={index}
                            className="w-full p-2 sm:p-2.5 rounded-lg text-left font-semibold bg-gray-100 text-gray-300 opacity-50 text-xs sm:text-sm"
                          >
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center font-bold flex-shrink-0 text-xs sm:text-sm bg-gray-200 text-gray-400">
                                {String.fromCharCode(65 + index)}
                              </div>
                              <span className="flex-1 break-words leading-snug line-through">{option}</span>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <button
                          key={index}
                          onClick={() => handleAnswerSelect(index)}
                          disabled={isAnswered}
                          className={`w-full p-2 sm:p-2.5 rounded-lg text-left font-semibold transition-all cursor-pointer text-xs sm:text-sm ${
                            showResult && isCorrect
                              ? 'bg-emerald-500 text-white'
                              : showResult && isSelected && !isCorrect
                              ? 'bg-red-500 text-white'
                              : isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-gray-50 text-gray-900 hover:bg-emerald-50 border-2 border-emerald-200'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center font-bold flex-shrink-0 text-xs sm:text-sm ${
                                isSelected || (showResult && isCorrect)
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-100 text-emerald-700'
                              }`}
                            >
                              {String.fromCharCode(65 + index)}
                            </div>
                            <span className="flex-1 break-words leading-snug">{option}</span>
                            {showResult && isCorrect && (
                              <i className="ri-check-line text-base sm:text-lg flex-shrink-0"></i>
                            )}
                            {showResult && isSelected && !isCorrect && (
                              <i className="ri-close-line text-base sm:text-lg flex-shrink-0"></i>
                            )}
                          </div>
                        </button>
                      );
                    })}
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