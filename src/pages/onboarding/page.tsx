import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authHelpers } from '../../lib/supabase';

export default function OnboardingPage() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [userName, setUserName] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      const user = await authHelpers.getCurrentUser();
      if (!user) {
        navigate('/login');
        return;
      }

      // ✅ FIX: Check if user has already seen onboarding FIRST
      const hasSeenOnboarding = localStorage.getItem(`onboarding_completed_${user.id}`);
      if (hasSeenOnboarding) {
        console.log('✅ User has already completed onboarding, redirecting to home...');
        navigate('/');
        return;
      }

      // ✅ FIX: Check if user account is older than 1 hour (not a new user)
      const profile = await authHelpers.getProfile(user.id);
      if (profile?.created_at) {
        const accountAge = Date.now() - new Date(profile.created_at).getTime();
        const oneHour = 60 * 60 * 1000; // 1 hour in milliseconds

        // If account is older than 1 hour, mark onboarding as completed and skip
        if (accountAge > oneHour) {
          console.log('✅ Existing user detected (account older than 1 hour), skipping onboarding...');
          localStorage.setItem(`onboarding_completed_${user.id}`, 'true');
          navigate('/');
          return;
        }
      }

      // ✅ New user - show onboarding
      setUserName(profile?.full_name?.split(' ')[0] || 'Player');
      setIsLoading(false);
    };
    loadUser();
  }, [navigate]);

  // ✅ Show loading while checking onboarding status
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="text-center">
          <i className="ri-loader-4-line text-5xl text-blue-600 animate-spin mb-4"></i>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  const steps = [
    {
      icon: 'ri-trophy-line',
      title: 'Welcome to WinWize!',
      description: `Hi ${userName}! Ready to win real cash by playing trivia games? Let's show you how it works.`,
      color: 'from-blue-600 to-blue-700'
    },
    {
      icon: 'ri-shield-check-line',
      title: 'Complete KYC Verification',
      description: 'First step: Complete KYC verification to unlock tournaments and instant withdrawals. It only takes 2 minutes! Go to Profile → KYC Verification.',
      color: 'from-yellow-600 to-yellow-700'
    },
    {
      icon: 'ri-wallet-line',
      title: 'Add Funds to Your Wallet',
      description: 'Deposit money via Paystack to pay tournament entry fees. Your winnings are added to your wallet automatically! Minimum deposit: ₦100.',
      color: 'from-green-600 to-green-700'
    },
    {
      icon: 'ri-calendar-check-line',
      title: 'Join Tournaments',
      description: 'Browse active tournaments on the homepage. Pay the entry fee to join and compete with other players for cash prizes! Winners are top 3 players.',
      color: 'from-purple-600 to-purple-700'
    },
    {
      icon: 'ri-gamepad-line',
      title: 'Choose Your Game',
      description: 'Play Trivia Challenge (10 questions), Word Puzzle (find hidden words), or Pattern Master (number sequences). Each game tests different skills!',
      color: 'from-teal-600 to-teal-700'
    },
    {
      icon: 'ri-time-line',
      title: 'Play Within Time Window',
      description: 'Once a tournament starts, you have a limited time to play (usually 30-60 minutes). Play anytime within that window! Late entries not allowed.',
      color: 'from-orange-600 to-orange-700'
    },
    {
      icon: 'ri-heart-line',
      title: 'Use Lifelines Wisely',
      description: 'Stuck on a question? Use lifelines: 50:50 (remove 2 wrong answers), Extra Time (+30 seconds), or Skip Question. Buy them in the Store!',
      color: 'from-pink-600 to-pink-700'
    },
    {
      icon: 'ri-money-dollar-circle-line',
      title: 'Win & Withdraw Instantly',
      description: 'Top 3 players win cash prizes! 1st place gets 50%, 2nd gets 30%, 3rd gets 20%. Winners receive instant payment to their bank account!',
      color: 'from-green-600 to-green-700'
    },
    {
      icon: 'ri-notification-line',
      title: 'Enable Notifications',
      description: 'Get alerts when new tournaments start, when you need to play, and when you win! Never miss a tournament or prize announcement.',
      color: 'from-red-600 to-red-700'
    },
    {
      icon: 'ri-rocket-line',
      title: 'Ready to Play?',
      description: 'You\'re all set! Start by completing KYC, adding funds, then join your first tournament. Good luck and have fun winning!',
      color: 'from-blue-600 to-blue-700'
    }
  ];

  const handleNext = async () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      // Mark onboarding as complete for this user
      const user = await authHelpers.getCurrentUser();
      if (user) {
        localStorage.setItem(`onboarding_completed_${user.id}`, 'true');
      }
      navigate('/');
    }
  };

  const handleSkip = async () => {
    const user = await authHelpers.getCurrentUser();
    if (user) {
      localStorage.setItem(`onboarding_completed_${user.id}`, 'true');
    }
    navigate('/');
  };

  const step = steps[currentStep];

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: '#FBFDFF' }}>
      <div className="max-w-2xl w-full">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Step {currentStep + 1} of {steps.length}</span>
            <button
              onClick={handleSkip}
              className="text-sm text-gray-600 hover:text-blue-600 cursor-pointer"
            >
              Skip Tutorial
            </button>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-gradient-to-r from-blue-600 to-blue-700 h-2 rounded-full transition-all duration-300"
              style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Content Card */}
        <div className="bg-white rounded-3xl shadow-2xl p-8 md:p-12 text-center">
          {/* Icon */}
          <div className={`w-24 h-24 bg-gradient-to-br ${step.color} rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce`}>
            <i className={`${step.icon} text-5xl text-white`}></i>
          </div>

          {/* Title */}
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
            {step.title}
          </h2>

          {/* Description */}
          <p className="text-lg text-gray-600 mb-8 leading-relaxed">
            {step.description}
          </p>

          {/* Navigation Dots */}
          <div className="flex items-center justify-center gap-2 mb-8">
            {steps.map((_, index) => (
              <div
                key={index}
                className={`h-2 rounded-full transition-all ${
                  index === currentStep
                    ? 'w-8 bg-blue-600'
                    : 'w-2 bg-gray-300'
                }`}
              ></div>
            ))}
          </div>

          {/* Buttons */}
          <div className="flex gap-4">
            {currentStep > 0 && (
              <button
                onClick={() => setCurrentStep(currentStep - 1)}
                className="flex-1 bg-gray-200 text-gray-900 px-8 py-4 rounded-xl font-bold hover:bg-gray-300 transition-all cursor-pointer whitespace-nowrap"
              >
                Back
              </button>
            )}
            <button
              onClick={handleNext}
              className={`${currentStep === 0 ? 'w-full' : 'flex-1'} bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-4 rounded-xl font-bold hover:shadow-xl transition-all cursor-pointer whitespace-nowrap`}
            >
              {currentStep === steps.length - 1 ? 'Start Playing!' : 'Next'}
            </button>
          </div>
        </div>

        {/* Additional Info */}
        {currentStep === steps.length - 1 && (
          <div className="mt-6 text-center">
            <p className="text-gray-600 text-sm">
              Need help? Visit our <a href="/faq" className="text-blue-600 hover:underline">FAQ page</a> or <a href="/contact" className="text-blue-600 hover:underline">contact support</a>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
