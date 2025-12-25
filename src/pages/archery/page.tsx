import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, authHelpers } from '../../lib/supabase';

export default function ArcheryPage() {
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [gameState, setGameState] = useState<'idle' | 'playing' | 'complete'>('idle');
  const [score, setScore] = useState(0);
  const [arrows, setArrows] = useState(10);
  const [timeLeft, setTimeLeft] = useState(60);
  const [targetPosition, setTargetPosition] = useState({ x: 50, y: 50 });
  const [shots, setShots] = useState<Array<{ x: number; y: number; points: number }>>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [entryFee] = useState(100);
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    const initGame = async () => {
      const demoMode = sessionStorage.getItem('demoMode') === 'true';
      setIsDemoMode(demoMode);
      
      if (demoMode) {
        sessionStorage.removeItem('demoMode');
        return;
      }

      const user = await authHelpers.getCurrentUser();
      if (user) {
        setUserId(user.id);
        const profile = await authHelpers.getProfile(user.id);
        setUserProfile(profile);
      }
    };

    initGame();
  }, []);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          endGame();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'playing') return;

    const moveTarget = setInterval(() => {
      setTargetPosition({
        x: Math.random() * 80 + 10,
        y: Math.random() * 80 + 10
      });
    }, 2000);

    return () => clearInterval(moveTarget);
  }, [gameState]);

  const calculatePoints = (x: number, y: number) => {
    const distance = Math.sqrt(
      Math.pow(x - targetPosition.x, 2) + Math.pow(y - targetPosition.y, 2)
    );
    
    if (distance < 5) return 100;
    if (distance < 10) return 50;
    if (distance < 15) return 25;
    if (distance < 20) return 10;
    return 0;
  };

  const handleShoot = (e: React.MouseEvent<HTMLDivElement>) => {
    if (arrows <= 0 || gameState !== 'playing') return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    
    const points = calculatePoints(x, y);
    setScore(score + points);
    setArrows(arrows - 1);
    setShots([...shots, { x, y, points }]);

    if (arrows <= 1) {
      setTimeout(() => endGame(), 500);
    }
  };

  const startGame = async () => {
    if (!isDemoMode && entryFee > 0 && userId) {
      const availableBalance = userProfile?.total_winnings || 0;
      
      if (availableBalance < entryFee) {
        setShowInsufficientFunds(true);
        return;
      }

      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('total_winnings')
          .eq('id', userId)
          .single();

        const currentWinnings = profile?.total_winnings || 0;
        
        await supabase
          .from('profiles')
          .update({ total_winnings: currentWinnings - entryFee })
          .eq('id', userId);

        await supabase.from('transactions').insert({
          user_id: userId,
          type: 'game_entry',
          amount: -entryFee,
          status: 'completed',
          description: 'Entry fee for Archery Challenge'
        });

        const updatedProfile = await authHelpers.getProfile(userId);
        setUserProfile(updatedProfile);
      } catch (error) {
        console.error('Error deducting entry fee:', error);
      }
    }

    setGameState('playing');
    setScore(0);
    setArrows(10);
    setTimeLeft(60);
    setShots([]);
  };

  const endGame = async () => {
    setGameState('complete');

    if (isDemoMode) return;

    if (userId) {
      const prizeAmount = Math.floor(score * 10);
      
      await supabase.from('quiz_results').insert({
        user_id: userId,
        game_type: 'archery',
        score: score,
        category: 'Archery Challenge',
        questions_answered: 10,
        correct_answers: Math.floor(score / 100),
        total_questions: 10,
        completed: true,
        prize_won: prizeAmount
      });

      if (prizeAmount > 0) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('total_winnings, games_played, games_won')
          .eq('id', userId)
          .single();

        const currentWinnings = profile?.total_winnings || 0;
        const gamesPlayed = (profile?.games_played || 0) + 1;
        const gamesWon = (profile?.games_won || 0) + 1;
        
        await supabase
          .from('profiles')
          .update({ 
            total_winnings: currentWinnings + prizeAmount,
            total_points: currentWinnings + prizeAmount,
            games_played: gamesPlayed,
            games_won: gamesWon
          })
          .eq('id', userId);

        await supabase.from('transactions').insert({
          user_id: userId,
          type: 'game_win',
          amount: prizeAmount,
          status: 'completed',
          description: `Prize from Archery Challenge - Score: ${score}`
        });

        const updatedProfile = await authHelpers.getProfile(userId);
        setUserProfile(updatedProfile);
      }
    }
  };

  const handlePlayNow = () => {
    if (!isDemoMode && !userProfile) {
      navigate('/login');
      return;
    }
    startGame();
  };

  const handleDemoMode = () => {
    setIsDemoMode(true);
    startGame();
  };

  if (gameState === 'idle') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-orange-50 to-yellow-50">
        <section className="py-20 px-4 sm:px-6">
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-3xl border-2 border-red-200 shadow-2xl p-8 sm:p-12 text-center">
              <div className="w-24 h-24 bg-gradient-to-br from-red-600 to-orange-600 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce shadow-lg">
                <i className="ri-focus-3-line text-5xl text-white"></i>
              </div>
              
              <h1 className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-red-600 via-orange-600 to-yellow-600 bg-clip-text text-transparent mb-4">
                Archery Challenge
              </h1>
              <p className="text-lg sm:text-xl text-gray-600 mb-8 leading-relaxed px-4">
                Test your precision! Hit the moving target to score points. The closer to the center, the more points you earn!
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 mb-8">
                <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-2xl p-6 border-2 border-red-200">
                  <div className="text-3xl sm:text-4xl font-bold text-red-600 mb-2">10</div>
                  <div className="text-sm text-gray-600 font-semibold">Arrows</div>
                </div>
                <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-2xl p-6 border-2 border-green-200">
                  <div className="text-3xl sm:text-4xl font-bold text-green-600 mb-2">₦{entryFee}</div>
                  <div className="text-sm text-gray-600 font-semibold">Entry Fee</div>
                </div>
                <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-2xl p-6 border-2 border-orange-200">
                  <div className="text-3xl sm:text-4xl font-bold text-orange-600 mb-2">60s</div>
                  <div className="text-sm text-gray-600 font-semibold">Time Limit</div>
                </div>
              </div>

              {userProfile && !isDemoMode && (
                <div className="bg-gradient-to-r from-yellow-100 to-orange-100 border-2 border-yellow-300 rounded-2xl p-4 mb-6">
                  <div className="text-sm text-gray-700 font-semibold mb-1">Your Balance</div>
                  <div className="text-2xl font-bold text-gray-900">₦{userProfile.total_winnings?.toLocaleString() || '0'}</div>
                </div>
              )}

              <div className="space-y-4">
                {userProfile ? (
                  <button
                    onClick={handlePlayNow}
                    className="w-full bg-gradient-to-r from-red-600 via-orange-600 to-yellow-600 text-white px-8 py-4 rounded-xl font-bold text-xl hover:shadow-2xl hover:scale-105 transition-all duration-300 cursor-pointer whitespace-nowrap"
                  >
                    🎯 Play Now
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => navigate('/login')}
                      className="w-full bg-gradient-to-r from-red-600 via-orange-600 to-yellow-600 text-white px-8 py-4 rounded-xl font-bold text-xl hover:shadow-2xl hover:scale-105 transition-all duration-300 cursor-pointer whitespace-nowrap"
                    >
                      🔐 Login to Play
                    </button>
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t-2 border-gray-300"></div>
                      </div>
                      <div className="relative flex justify-center text-sm">
                        <span className="px-4 bg-white text-gray-500 font-semibold">or</span>
                      </div>
                    </div>
                    <button
                      onClick={handleDemoMode}
                      className="w-full bg-gradient-to-r from-purple-600 via-pink-600 to-red-600 text-white px-8 py-4 rounded-xl font-bold text-xl hover:shadow-2xl hover:scale-105 transition-all duration-300 cursor-pointer whitespace-nowrap"
                    >
                      🎯 Try Demo (No Login Required)
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {showInsufficientFunds && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-8 max-w-md w-full">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="ri-wallet-line text-3xl text-red-600"></i>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 mb-2">Insufficient Balance</h3>
                <p className="text-gray-600">You don't have enough balance to play this game.</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowInsufficientFunds(false)}
                  className="flex-1 bg-gray-200 text-gray-900 px-6 py-3 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  onClick={() => navigate('/wallet')}
                  className="flex-1 bg-red-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Add Funds
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (gameState === 'complete') {
    const prize = isDemoMode ? 0 : Math.floor(score * 10);
    
    return (
      <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="min-h-screen bg-gradient-to-b from-red-50/30 to-white flex items-center justify-center p-4">
          <div className="w-full max-w-2xl">
            <div className="bg-white rounded-3xl shadow-xl p-8 md:p-12 border border-gray-100 text-center">
              <div className="w-24 h-24 mx-auto mb-6 rounded-full flex items-center justify-center bg-red-100">
                <i className="ri-trophy-line text-5xl text-red-600"></i>
              </div>

              <h1 className="text-4xl font-bold text-gray-900 mb-2">Game Complete!</h1>
              <p className="text-gray-600 mb-8">Your final score</p>

              {isDemoMode && (
                <div className="bg-purple-50 border-2 border-purple-200 rounded-2xl p-6 mb-8">
                  <div className="text-purple-700 font-semibold mb-2">
                    <i className="ri-information-line text-xl mr-2"></i>
                    Demo Mode
                  </div>
                  <p className="text-gray-600 text-sm mb-4">
                    This was a demo game. Login to play for real prizes!
                  </p>
                  <button
                    onClick={() => navigate('/login')}
                    className="bg-gradient-to-r from-red-600 to-red-700 text-white px-6 py-3 rounded-lg font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap"
                  >
                    Login to Play for Real
                  </button>
                </div>
              )}

              <div className="mb-8">
                <div className="w-48 h-48 mx-auto rounded-full border-8 border-red-600 flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-6xl font-bold text-gray-900">{score}</div>
                    <div className="text-gray-600 font-medium">Points</div>
                  </div>
                </div>
              </div>

              {!isDemoMode && prize > 0 && (
                <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-2xl p-6 mb-8">
                  <div className="text-white text-lg font-semibold mb-2">You Won!</div>
                  <div className="text-white text-5xl font-bold">₦{prize.toLocaleString()}</div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-4">
                {isDemoMode ? (
                  <>
                    <button
                      onClick={() => navigate('/')}
                      className="flex-1 bg-gray-200 text-gray-900 px-6 py-4 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Go to Home
                    </button>
                    <button
                      onClick={() => navigate('/signup')}
                      className="flex-1 bg-gradient-to-r from-red-500 to-red-600 text-white px-6 py-4 rounded-xl font-bold hover:from-red-600 hover:to-red-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Sign Up to Play
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => navigate('/dashboard')}
                      className="flex-1 bg-gray-200 text-gray-900 px-6 py-4 rounded-xl font-bold hover:bg-gray-300 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Back to Dashboard
                    </button>
                    <button 
                      onClick={() => window.location.reload()}
                      className="flex-1 bg-gradient-to-r from-red-500 to-red-600 text-white px-6 py-4 rounded-xl font-bold hover:from-red-600 hover:to-red-700 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Play Again
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-gradient-to-br from-red-50 to-orange-50">
      <div className="h-full flex flex-col">
        {/* Compact Header */}
        <div className="bg-white border-b border-gray-200 px-3 py-2 flex-shrink-0">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => navigate('/dashboard')} 
              className="text-gray-600 hover:text-red-600 transition-colors cursor-pointer p-1"
            >
              <i className="ri-arrow-left-line text-xl"></i>
            </button>
            
            <div className="flex items-center gap-3">
              <div className="px-3 py-1 bg-red-100 rounded-lg">
                <span className="text-sm font-bold text-red-600">{arrows} 🏹</span>
              </div>
              <div className="px-3 py-1 bg-blue-100 rounded-lg">
                <span className="text-sm font-bold text-blue-600">{timeLeft}s</span>
              </div>
              <div className="px-3 py-1 bg-green-100 rounded-lg">
                <span className="text-sm font-bold text-green-600">{score}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Game Area */}
        <div className="flex-1 p-4 flex items-center justify-center">
          <div className="w-full max-w-2xl">
            <div
              onClick={handleShoot}
              className="relative w-full aspect-square bg-gradient-to-br from-red-100 to-orange-100 rounded-2xl border-4 border-red-300 cursor-crosshair overflow-hidden shadow-2xl"
            >
              {/* Target */}
              <div
                className="absolute w-16 h-16 transition-all duration-500"
                style={{
                  left: `${targetPosition.x}%`,
                  top: `${targetPosition.y}%`,
                  transform: 'translate(-50%, -50%)'
                }}
              >
                <div className="w-full h-full rounded-full bg-red-600 flex items-center justify-center animate-pulse">
                  <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                    <div className="w-4 h-4 rounded-full bg-red-600"></div>
                  </div>
                </div>
              </div>

              {/* Shots */}
              {shots.map((shot, index) => (
                <div
                  key={index}
                  className="absolute w-3 h-3 bg-yellow-500 rounded-full border-2 border-yellow-700 animate-ping"
                  style={{
                    left: `${shot.x}%`,
                    top: `${shot.y}%`,
                    transform: 'translate(-50%, -50%)'
                  }}
                >
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black/80 text-white px-2 py-1 rounded text-xs font-bold whitespace-nowrap">
                    +{shot.points}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 text-center">
              <p className="text-gray-600 text-sm">Click on the target to shoot!</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
