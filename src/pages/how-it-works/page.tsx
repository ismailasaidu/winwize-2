import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import SEOHead from '../../components/SEOHead';

export default function HowItWorksPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
    });
  }, []);

  const handleGetStarted = () => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/signup');
    }
  };

  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://braincash.ng';

  const schema = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    "name": "How to Win Cash on WinWize",
    "description": "Learn how to join tournaments, compete with other players, and win real cash prizes on WinWize trivia platform",
    "image": `${siteUrl}/how-it-works.jpg`,
    "totalTime": "PT10M",
    "step": [
      {
        "@type": "HowToStep",
        "position": 1,
        "name": "Create Your Account",
        "text": "Sign up for free in less than 2 minutes. Get your ₦1,000 welcome bonus instantly upon registration.",
        "image": `${siteUrl}/step-1.jpg`
      },
      {
        "@type": "HowToStep",
        "position": 2,
        "name": "Join a Tournament",
        "text": "Browse available tournaments, pay the entry fee, and wait for other players to join.",
        "image": `${siteUrl}/step-2.jpg`
      },
      {
        "@type": "HowToStep",
        "position": 3,
        "name": "Compete & Answer",
        "text": "When the tournament starts, all players compete simultaneously. Answer questions quickly and accurately to score points.",
        "image": `${siteUrl}/step-3.jpg`
      },
      {
        "@type": "HowToStep",
        "position": 4,
        "name": "Win & Withdraw",
        "text": "Winners are determined by most correct answers and fastest completion time. Prize money is instantly credited to your wallet.",
        "image": `${siteUrl}/step-4.jpg`
      }
    ]
  };

  const steps = [
    {
      number: '01',
      icon: 'ri-user-add-line',
      title: 'Create Your Account',
      description: 'Sign up for free in less than 2 minutes. Get your ₦1,000 welcome bonus instantly upon registration.',
      details: [
        'Enter your basic information',
        'Verify your email address',
        'Complete KYC verification',
        'Claim your welcome bonus'
      ],
      image: 'https://readdy.ai/api/search-image?query=Happy%20Nigerian%20young%20person%20holding%20smartphone%20showing%20successful%20account%20registration%20on%20mobile%20trivia%20quiz%20app%20screen%20with%20welcome%20bonus%20notification%20bright%20modern%20clean%20white%20background%20celebration%20gesture%20smiling%20excited%20colorful%20interface&width=800&height=600&seq=how-step-1-v2&orientation=landscape'
    },
    {
      number: '02',
      icon: 'ri-trophy-line',
      title: 'Join a Tournament',
      description: 'Browse available tournaments with different entry fees and prize pools. Pay to join and wait in the lobby for other players.',
      details: [
        'Choose from various tournament types',
        'Pay entry fee from your wallet',
        'Purchase lifelines before tournament starts',
        'Wait for minimum players to join'
      ],
      image: 'https://readdy.ai/api/search-image?query=Nigerian%20person%20browsing%20tournament%20lobby%20on%20smartphone%20screen%20showing%20multiple%20tournament%20cards%20with%20entry%20fees%20prize%20pools%20player%20counts%20colorful%20modern%20mobile%20app%20interface%20clean%20white%20background%20focused%20selecting%20tournament%20to%20join&width=800&height=600&seq=how-step-2-v2&orientation=landscape'
    },
    {
      number: '03',
      icon: 'ri-timer-line',
      title: 'Compete & Answer',
      description: 'When the tournament starts, all players compete simultaneously. Answer questions quickly and accurately to score points.',
      details: [
        'All players start at the exact same time',
        '10 questions per tournament',
        '15 seconds per question',
        'Use lifelines strategically to gain advantage'
      ],
      image: 'https://readdy.ai/api/search-image?query=Nigerian%20person%20intensely%20focused%20on%20smartphone%20playing%20live%20tournament%20quiz%20game%20answering%20multiple%20choice%20questions%20with%20timer%20countdown%20visible%20lifeline%20buttons%20on%20screen%20competitive%20gaming%20atmosphere%20modern%20bright%20interface%20clean%20white%20background&width=800&height=600&seq=how-step-3-v2&orientation=landscape'
    },
    {
      number: '04',
      icon: 'ri-money-dollar-circle-line',
      title: 'Win & Withdraw',
      description: 'Winners are determined by most correct answers and fastest completion time. Prize money is instantly credited to your wallet.',
      details: [
        'Winners ranked by correct answers',
        'Speed used as tiebreaker',
        'Instant prize crediting to wallet',
        'Withdraw anytime to your bank account'
      ],
      image: 'https://readdy.ai/api/search-image?query=Excited%20happy%20Nigerian%20person%20celebrating%20winning%20tournament%20on%20smartphone%20showing%20winner%20announcement%20screen%20with%20cash%20prize%20amount%20confetti%20animation%20jumping%20joy%20victory%20gesture%20bright%20modern%20clean%20white%20background%20success%20celebration&width=800&height=600&seq=how-step-4-v2&orientation=landscape'
    }
  ];

  const tournamentTypes = [
    {
      icon: 'ri-flashlight-line',
      title: 'Trivia Tournament',
      description: 'Answer 10 multiple-choice questions. Most correct answers wins!',
      entryFee: '₦100 - ₦1,000',
      prizePool: '₦500 - ₦50,000',
      color: 'from-blue-500 to-blue-600'
    },
    {
      icon: 'ri-puzzle-line',
      title: 'Word Puzzle Tournament',
      description: 'Solve 10 word puzzles as fast as you can. Speed matters!',
      entryFee: '₦100 - ₦1,000',
      prizePool: '₦500 - ₦50,000',
      color: 'from-green-500 to-green-600'
    },
    {
      icon: 'ri-hashtag',
      title: 'Number Dash Tournament',
      description: 'Tap numbers in sequence across 10 rounds. Fastest wins!',
      entryFee: '₦100 - ₦1,000',
      prizePool: '₦500 - ₦50,000',
      color: 'from-orange-500 to-orange-600'
    }
  ];

  const lifelines = [
    {
      icon: 'ri-delete-bin-line',
      name: '50:50',
      description: 'Removes 2 incorrect answers, leaving only the correct answer and one wrong option',
      price: '₦50',
      games: ['Trivia Quiz']
    },
    {
      icon: 'ri-time-line',
      name: 'Extra Time',
      description: 'Adds 20 extra seconds to the timer for the current question',
      price: '₦50',
      games: ['All Games']
    },
    {
      icon: 'ri-lightbulb-line',
      name: 'Hint',
      description: 'Reveals the first letter of the answer for word puzzles',
      price: '₦50',
      games: ['Word Puzzle']
    },
    {
      icon: 'ri-skip-forward-line',
      name: 'Skip Question',
      description: 'Skip the current question and load a new random question from the pool',
      price: '₦50',
      games: ['Trivia Quiz']
    }
  ];

  const howToWin = [
    {
      icon: 'ri-checkbox-circle-line',
      title: 'Answer Correctly',
      description: 'The primary ranking factor is the number of correct answers. More correct = higher rank.',
      color: 'text-green-600'
    },
    {
      icon: 'ri-speed-line',
      title: 'Be Fast',
      description: 'If players have the same correct answers, the fastest completion time wins the tiebreaker.',
      color: 'text-blue-600'
    },
    {
      icon: 'ri-lightbulb-flash-line',
      title: 'Use Lifelines Wisely',
      description: 'Strategic use of lifelines can help you answer correctly and save time.',
      color: 'text-orange-600'
    }
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      <SEOHead
        title="How It Works - WinWize | Start Winning Cash in 4 Simple Steps"
        description="Start earning real cash in 4 simple steps. It's easy, fun, and rewarding! Learn how to play trivia games, win tournaments, and withdraw your earnings instantly."
        keywords="how WinWize works, play trivia Nigeria, win cash online, earn money quiz"
        canonical={`${siteUrl}/how-it-works`}
        schema={schema}
      />

      {/* Navigation */}
      <nav className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">WinWize</span>
            </Link>
            <div className="flex items-center gap-3 sm:gap-6">
              <Link to="/" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer text-sm sm:text-base">Home</Link>
              <button onClick={handleGetStarted} className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-full font-semibold hover:from-blue-600 hover:to-blue-700 transition-all whitespace-nowrap cursor-pointer text-sm sm:text-base">Get Started</button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-12 sm:py-20 px-4" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-4 sm:mb-6">How WinWize Works</h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Join tournaments, compete with other players in real-time, and win cash prizes! Here's how to get started.
          </p>
        </div>
      </section>

      {/* Steps Section */}
      <section className="py-12 sm:py-20 px-4" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto">
          <div className="space-y-16 sm:space-y-24">
            {steps.map((step, index) => (
              <div key={index} className={`grid lg:grid-cols-2 gap-8 sm:gap-16 items-center ${index % 2 === 1 ? 'lg:flex-row-reverse' : ''}`}>
                <div className={index % 2 === 1 ? 'lg:order-2' : ''}>
                  <div className="inline-block bg-gradient-to-r from-blue-500 to-blue-600 text-white text-xs sm:text-sm font-bold px-3 sm:px-4 py-1.5 sm:py-2 rounded-full mb-3 sm:mb-4">
                    STEP {step.number}
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-bold text-gray-900 mb-3 sm:mb-4 flex items-center gap-3 sm:gap-4">
                    <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center flex-shrink-0">
                      <i className={`${step.icon} text-2xl sm:text-3xl text-white`}></i>
                    </div>
                    {step.title}
                  </h2>
                  <p className="text-base sm:text-xl text-gray-600 mb-4 sm:mb-6 leading-relaxed">{step.description}</p>
                  <ul className="space-y-2 sm:space-y-3">
                    {step.details.map((detail, idx) => (
                      <li key={idx} className="flex items-center gap-2 sm:gap-3 text-gray-700">
                        <i className="ri-checkbox-circle-fill text-xl sm:text-2xl text-green-500"></i>
                        <span className="text-sm sm:text-lg">{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={index % 2 === 1 ? 'lg:order-1' : ''}>
                  <div className="relative">
                    <img 
                      src={step.image}
                      alt={step.title}
                      className="rounded-2xl sm:rounded-3xl shadow-2xl w-full h-auto object-cover object-top"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Game Types Section */}
      <section className="py-12 sm:py-20 px-4 bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-3 sm:mb-4">Tournament Types</h2>
            <p className="text-base sm:text-xl text-white/90 max-w-2xl mx-auto">Choose the tournament that matches your skills</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
            {tournamentTypes.map((tournament, index) => (
              <div key={index} className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border border-gray-200 hover:shadow-xl transition-all">
                <div className={`w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br ${tournament.color} rounded-2xl flex items-center justify-center mb-4 sm:mb-6`}>
                  <i className={`${tournament.icon} text-2xl sm:text-3xl text-white`}></i>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2 sm:mb-3">{tournament.title}</h3>
                <p className="text-gray-600 mb-4 sm:mb-6 leading-relaxed text-sm sm:text-base">{tournament.description}</p>
                <div className="space-y-3">
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
                    <div className="text-xs text-blue-700 font-semibold mb-1">Entry Fee</div>
                    <div className="text-lg sm:text-xl font-bold text-blue-600">{tournament.entryFee}</div>
                  </div>
                  <div className="bg-green-50 border-2 border-green-500 rounded-xl p-3 text-center">
                    <div className="text-xs text-green-700 font-semibold mb-1">Prize Pool</div>
                    <div className="text-lg sm:text-xl font-bold text-green-600">{tournament.prizePool}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How to Win Section */}
      <section className="py-12 sm:py-20 px-4" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">How Winners Are Determined</h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">Fair and transparent winner selection based on performance</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6 sm:gap-8 max-w-5xl mx-auto">
            {howToWin.map((item, index) => (
              <div key={index} className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 border-2 border-gray-200 hover:border-blue-500 transition-all text-center">
                <div className={`w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-full flex items-center justify-center mx-auto mb-4 sm:mb-6`}>
                  <i className={`${item.icon} text-3xl sm:text-4xl ${item.color}`}></i>
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2 sm:mb-3">{item.title}</h3>
                <p className="text-gray-600 text-sm sm:text-base leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>

          {/* Winner Example */}
          <div className="mt-12 bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-300 rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto">
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 text-center">Example: Winner Selection</h3>
            <div className="space-y-3">
              <div className="bg-white rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-yellow-500 rounded-full flex items-center justify-center">
                    <i className="ri-trophy-fill text-white text-xl"></i>
                  </div>
                  <div>
                    <div className="font-bold text-gray-900">Player A - Winner! 🏆</div>
                    <div className="text-sm text-gray-600">8 correct answers • 2:30 minutes</div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 flex items-center justify-between opacity-60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                    <span className="font-bold text-gray-600">2</span>
                  </div>
                  <div>
                    <div className="font-bold text-gray-900">Player B</div>
                    <div className="text-sm text-gray-600">8 correct answers • 3:15 minutes (slower)</div>
                  </div>
                </div>
              </div>
              <div className="bg-white rounded-xl p-4 flex items-center justify-between opacity-60">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center">
                    <span className="font-bold text-gray-600">3</span>
                  </div>
                  <div>
                    <div className="font-bold text-gray-900">Player C</div>
                    <div className="text-sm text-gray-600">7 correct answers • 2:00 minutes (fewer correct)</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4 bg-green-100 border border-green-300 rounded-xl p-4 text-center">
              <p className="text-sm text-green-800">
                <i className="ri-information-line mr-2"></i>
                <strong>Result:</strong> Player A wins because they have the most correct answers AND the fastest time among tied players!
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Lifelines Section */}
      <section className="py-12 sm:py-20 px-4 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">Power-Up Lifelines</h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">Purchase lifelines before tournaments start and use them strategically during gameplay</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {lifelines.map((lifeline, index) => (
              <div key={index} className="bg-gradient-to-br from-blue-50 to-white rounded-2xl sm:rounded-3xl p-6 border-2 border-blue-200 hover:border-blue-500 transition-all text-center">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className={`${lifeline.icon} text-3xl sm:text-4xl text-white`}></i>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2">{lifeline.name}</h3>
                <p className="text-gray-600 text-sm mb-3 leading-relaxed">{lifeline.description}</p>
                <div className="inline-block bg-green-100 text-green-700 px-3 py-1.5 rounded-full text-sm font-bold mb-2">
                  {lifeline.price}
                </div>
                <div className="text-xs text-blue-600 font-semibold">
                  {lifeline.games.join(', ')}
                </div>
              </div>
            ))}
          </div>

          {/* Lifeline Tips */}
          <div className="mt-12 bg-gradient-to-r from-orange-50 to-yellow-50 border-2 border-orange-300 rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-4xl mx-auto">
            <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2 justify-center">
              <i className="ri-lightbulb-flash-line text-orange-600"></i>
              Lifeline Strategy Tips
            </h3>
            <ul className="space-y-3">
              <li className="flex gap-3 items-start">
                <i className="ri-checkbox-circle-fill text-green-600 text-xl mt-0.5"></i>
                <span className="text-gray-700"><strong>Buy before tournament starts:</strong> You can only purchase lifelines in the waiting room, not during gameplay</span>
              </li>
              <li className="flex gap-3 items-start">
                <i className="ri-checkbox-circle-fill text-green-600 text-xl mt-0.5"></i>
                <span className="text-gray-700"><strong>One-time use:</strong> Each lifeline can only be used once per tournament</span>
              </li>
              <li className="flex gap-3 items-start">
                <i className="ri-checkbox-circle-fill text-green-600 text-xl mt-0.5"></i>
                <span className="text-gray-700"><strong>Save for tough questions:</strong> Don't waste lifelines on easy questions you already know</span>
              </li>
              <li className="flex gap-3 items-start">
                <i className="ri-checkbox-circle-fill text-green-600 text-xl mt-0.5"></i>
                <span className="text-gray-700"><strong>Extra Time is universal:</strong> Works on all game types when you need more thinking time</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Synchronized Gameplay Section */}
      <section className="py-12 sm:py-20 px-4 bg-gradient-to-r from-purple-600 to-blue-600">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center gap-2 bg-white/20 text-white px-4 py-2 rounded-full font-semibold text-sm mb-4">
              <i className="ri-time-line"></i>
              <span>Fair Competition</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-3 sm:mb-4">Synchronized Tournament Start</h2>
            <p className="text-base sm:text-xl text-white/90 max-w-2xl mx-auto">All players start at the exact same time for fair competition</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-white border border-white/20">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4">
                <i className="ri-timer-line text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold mb-2">Server Time Sync</h3>
              <p className="text-white/90 text-sm">All devices synchronize with server time to ensure everyone starts simultaneously</p>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-white border border-white/20">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4">
                <i className="ri-group-line text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold mb-2">Same Questions</h3>
              <p className="text-white/90 text-sm">All participants receive the same set of questions in the same order</p>
            </div>

            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-white border border-white/20">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-4">
                <i className="ri-speed-line text-2xl"></i>
              </div>
              <h3 className="text-xl font-bold mb-2">Accurate Timing</h3>
              <p className="text-white/90 text-sm">Completion time is tracked precisely from start to finish for fair tiebreakers</p>
            </div>
          </div>

          <div className="mt-8 bg-white/10 backdrop-blur-sm border border-white/20 rounded-2xl p-6 max-w-3xl mx-auto">
            <p className="text-white text-center">
              <i className="ri-shield-check-line text-2xl mr-2"></i>
              <strong>No Unfair Advantages:</strong> Device speed or internet connection doesn't affect when you start. Everyone competes on equal terms!
            </p>
          </div>
        </div>
      </section>

      {/* ✅ PWA Installation Instructions Section */}
      <section className="py-12 sm:py-20 px-4" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-16">
            <div className="inline-flex items-center gap-2 bg-blue-100 text-blue-700 px-4 py-2 rounded-full font-semibold text-sm mb-4">
              <i className="ri-smartphone-line"></i>
              <span>Install WinWize App</span>
            </div>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">Add to Home Screen</h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">Install WinWize on your device for quick access and a better experience</p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 max-w-5xl mx-auto">
            {/* Android/Chrome Instructions */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-xl border-2 border-green-200">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center">
                  <i className="ri-android-line text-2xl sm:text-3xl text-white"></i>
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-bold text-gray-900">Android / Chrome</h3>
                  <p className="text-sm text-gray-600">Google Chrome Browser</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-green-600 font-bold">1</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Open Menu</p>
                    <p className="text-sm text-gray-600">Tap the three dots (⋮) in the top-right corner</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-green-600 font-bold">2</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Add to Home Screen</p>
                    <p className="text-sm text-gray-600">Select "Add to Home screen" or "Install app"</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-green-600 font-bold">3</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Confirm Installation</p>
                    <p className="text-sm text-gray-600">Tap "Install" or "Add" to complete</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-green-600 font-bold">4</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Launch App</p>
                    <p className="text-sm text-gray-600">Find WinWize icon on your home screen</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 bg-green-50 border border-green-200 rounded-xl p-4">
                <p className="text-sm text-green-800">
                  <i className="ri-information-line mr-2"></i>
                  <strong>Tip:</strong> You can also look for the install banner at the bottom of the page
                </p>
              </div>
            </div>

            {/* iOS/Safari Instructions */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-xl border-2 border-blue-200">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center">
                  <i className="ri-apple-line text-2xl sm:text-3xl text-white"></i>
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-bold text-gray-900">iPhone / iPad</h3>
                  <p className="text-sm text-gray-600">Safari Browser</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-bold">1</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Open Share Menu</p>
                    <p className="text-sm text-gray-600">Tap the Share button (square with arrow) at the bottom</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-bold">2</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Scroll Down</p>
                    <p className="text-sm text-gray-600">Scroll down in the share menu options</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-bold">3</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Add to Home Screen</p>
                    <p className="text-sm text-gray-600">Tap "Add to Home Screen" option</p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 font-bold">4</span>
                  </div>
                  <div>
                    <p className="text-gray-700 font-semibold mb-1">Confirm & Add</p>
                    <p className="text-sm text-gray-600">Tap "Add" in the top-right corner</p>
                  </div>
                </div>
              </div>

              <div className="mt-6 bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-sm text-blue-800">
                  <i className="ri-information-line mr-2"></i>
                  <strong>Note:</strong> Must use Safari browser on iOS devices
                </p>
              </div>
            </div>
          </div>

          {/* Benefits Section */}
          <div className="mt-12 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-white">
            <h3 className="text-2xl sm:text-3xl font-bold mb-6 text-center">Why Install the App?</h3>
            <div className="grid sm:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <i className="ri-rocket-line text-2xl sm:text-3xl"></i>
                </div>
                <h4 className="font-bold mb-2 text-base sm:text-lg">Faster Access</h4>
                <p className="text-sm text-white/90">Launch instantly from your home screen</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <i className="ri-notification-line text-2xl sm:text-3xl"></i>
                </div>
                <h4 className="font-bold mb-2 text-base sm:text-lg">Push Notifications</h4>
                <p className="text-sm text-white/90">Get alerts for new tournaments</p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
                  <i className="ri-smartphone-line text-2xl sm:text-3xl"></i>
                </div>
                <h4 className="font-bold mb-2 text-base sm:text-lg">App-Like Experience</h4>
                <p className="text-sm text-white/90">Full-screen mode without browser bars</p>
              </div>
            </div>
          </div>

          {/* Troubleshooting */}
          <div className="mt-8 bg-yellow-50 border-2 border-yellow-200 rounded-2xl p-6 max-w-3xl mx-auto">
            <h4 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
              <i className="ri-error-warning-line text-yellow-600 text-xl"></i>
              Troubleshooting
            </h4>
            <ul className="space-y-2 text-sm text-gray-700">
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-line text-green-600 mt-0.5"></i>
                <span>Make sure you're using the correct browser (Chrome for Android, Safari for iOS)</span>
              </li>
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-line text-green-600 mt-0.5"></i>
                <span>If you don't see the option, try refreshing the page</span>
              </li>
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-line text-green-600 mt-0.5"></i>
                <span>Some browsers may not support PWA installation</span>
              </li>
              <li className="flex gap-2">
                <i className="ri-checkbox-circle-line text-green-600 mt-0.5"></i>
                <span>Contact support if you continue to experience issues</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-12 sm:py-20 px-4 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">Ready to Start Winning?</h2>
          <p className="text-base sm:text-xl text-gray-600 mb-6 sm:mb-8 max-w-2xl mx-auto">Join thousands of players earning real cash daily</p>
          <button onClick={handleGetStarted} className="inline-block bg-gradient-to-r from-blue-500 to-blue-600 text-white px-8 sm:px-10 py-3 sm:py-4 rounded-full font-bold text-base sm:text-lg hover:from-blue-600 hover:to-blue-700 transition-all shadow-xl whitespace-nowrap cursor-pointer">
            Get Started Free
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-6 sm:mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
                  <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
                </div>
                <span className="text-lg sm:text-xl font-bold">WinWize</span>
              </div>
              <p className="text-gray-400 text-xs sm:text-sm">Nigeria's most trusted trivia platform</p>
            </div>
            <div>
              <h4 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Quick Links</h4>
              <ul className="space-y-1.5 sm:space-y-2">
                <li><Link to="/" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Home</Link></li>
                <li><Link to="/about" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">About</Link></li>
                <li><Link to="/faq" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">FAQ</Link></li>
                <li><Link to="/contact" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Contact</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Legal</h4>
              <ul className="space-y-1.5 sm:space-y-2">
                <li><Link to="/privacy" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Privacy Policy</Link></li>
                <li><Link to="/terms" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Terms of Service</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Follow Us</h4>
              <div className="flex gap-2 sm:gap-3">
                <a href="#" className="w-8 h-8 sm:w-10 sm:h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors cursor-pointer">
                  <i className="ri-facebook-fill text-lg sm:text-xl"></i>
                </a>
                <a href="#" className="w-8 h-8 sm:w-10 sm:h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors cursor-pointer">
                  <i className="ri-twitter-x-fill text-lg sm:text-xl"></i>
                </a>
                <a href="#" className="w-8 h-8 sm:w-10 sm:h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors cursor-pointer">
                  <i className="ri-instagram-fill text-lg sm:text-xl"></i>
                </a>
              </div>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-6 sm:pt-8 flex flex-col md:flex-row justify-between items-center gap-3 sm:gap-4">
            <p className="text-gray-400 text-xs sm:text-sm">© 2024 WinWize. All rights reserved.</p>
            <a href="https://readdy.ai/?origin=logo" className="text-gray-400 hover:text-white text-xs sm:text-sm transition-colors">Powered by Readdy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
