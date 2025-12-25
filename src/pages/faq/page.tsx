import { Link } from 'react-router-dom';
import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useEffect } from 'react';
import SEOHead from '../../components/SEOHead';

export default function FAQPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://braincash.ng';

  const faqCategories = [
    {
      category: 'Getting Started',
      icon: 'ri-rocket-line',
      questions: [
        {
          question: 'How do I start earning money on WinWize?',
          answer: 'Simply sign up for free, complete KYC verification, and start joining tournaments. Compete against other players in trivia or word puzzle games to win cash prizes. Winners are determined by correct answers and speed.'
        },
        {
          question: 'What games are available on WinWize?',
          answer: 'We offer tournament-based competitions featuring Trivia Quiz and Word Puzzle games. Entry fees range from ₦100 to ₦1,000, with prize pools from ₦500 to ₦50,000. All tournaments are scheduled by admins and announced in advance.'
        },
        {
          question: 'How do tournaments work?',
          answer: 'Tournaments are scheduled competitive events where multiple players compete simultaneously. Pay the entry fee, optionally purchase lifelines, wait for other players to join, then compete when the countdown reaches zero. All players start at the exact same time and answer the same questions.'
        },
        {
          question: 'Do I need to verify my account?',
          answer: 'Yes, KYC (Know Your Customer) verification is required to participate in tournaments and withdraw winnings. Upload a valid government-issued ID and provide your BVN. Verification typically takes 24-48 hours and ensures platform security and compliance.'
        }
      ]
    },
    {
      category: 'Playing Games',
      icon: 'ri-gamepad-line',
      questions: [
        {
          question: 'How do Trivia Quiz tournaments work?',
          answer: 'Trivia tournaments feature 10 multiple-choice questions from various categories. You have limited time per question. Winners are determined first by most correct answers, then by fastest completion time as a tiebreaker. Score high and be fast to win!'
        },
        {
          question: 'What are Word Puzzle tournaments?',
          answer: 'Word Puzzle tournaments challenge you to solve 10 word-based puzzles including anagrams and vocabulary challenges. Like trivia, winners are ranked by correct answers first, then completion speed. The faster you solve correctly, the better your chances!'
        },
        {
          question: 'What are lifelines and how do I use them?',
          answer: 'Lifelines help you during tournaments: 50:50 (₦50) removes two wrong answers in trivia, Extra Time (₦50) adds 20 seconds to your timer, Hint (₦50) reveals the first letter in word puzzles, and Skip (₦50) loads a new question in trivia. Purchase before the tournament starts and use strategically - each can only be used once per tournament.'
        },
        {
          question: 'How does the winner determination work?',
          answer: 'Winners are ranked by two criteria: PRIMARY - Most correct answers (highest wins), TIEBREAKER - Fastest completion time (lowest wins). For example, if Player A scores 8 correct in 2:30 and Player B scores 8 correct in 3:15, Player A wins. The number of winners is set by the admin for each tournament.'
        },
        {
          question: 'Do all players start at the same time?',
          answer: 'Yes! Our system uses server time synchronization to ensure all players start simultaneously when the countdown reaches zero. This guarantees fair competition - everyone gets the same questions at the same time, and completion times are accurately tracked for tiebreaker purposes.'
        },
        {
          question: 'What happens if time runs out on a question?',
          answer: 'If the timer expires before you answer, the question is automatically marked as wrong, you hear a wrong answer sound, and the game advances to the next question after 1.5 seconds. Time management is crucial for winning!'
        },
        {
          question: 'Can I use lifelines multiple times?',
          answer: 'No, each lifeline can only be used once per tournament. Use them strategically on difficult questions. You can purchase multiple lifelines before a tournament starts, but once used during gameplay, they cannot be used again in that same tournament.'
        },
        {
          question: 'What happens if I lose internet connection during a tournament?',
          answer: 'If you disconnect during a tournament, your progress is saved. However, the timer continues running, which affects your completion time and ranking. Ensure you have a stable internet connection before joining tournaments to avoid disadvantages.'
        }
      ]
    },
    {
      category: 'Payments & Withdrawals',
      icon: 'ri-money-dollar-circle-line',
      questions: [
        {
          question: 'How quickly can I withdraw my winnings?',
          answer: 'Withdrawals are processed by our admin team. Once approved, funds are sent to your bank account or mobile wallet (OPay, PalmPay, Kuda, Moniepoint) within minutes. Most withdrawals are completed within 24 hours of approval.'
        },
        {
          question: 'What is the minimum withdrawal amount?',
          answer: 'The minimum withdrawal amount is ₦2,000. This ensures efficient processing and reduces transaction fees. You can withdraw as many times as you want once you meet this threshold.'
        },
        {
          question: 'Are there any withdrawal fees?',
          answer: 'We charge a small processing fee of ₦50 per withdrawal to cover transaction costs. This fee is clearly displayed before you confirm your withdrawal. There are no hidden charges.'
        },
        {
          question: 'Which payment methods are supported?',
          answer: 'We support all major Nigerian banks, mobile wallets (OPay, PalmPay, Kuda, Moniepoint), and digital payment platforms. You can add multiple payment methods to your account for convenience.'
        },
        {
          question: 'How do I pay tournament entry fees?',
          answer: 'Tournament entry fees are paid using Paystack, Nigeria\'s most trusted payment gateway. You can pay with your debit card, bank transfer, or mobile wallet. Payment is secure and processed instantly, allowing you to join tournaments immediately.'
        }
      ]
    },
    {
      category: 'Account & Security',
      icon: 'ri-shield-check-line',
      questions: [
        {
          question: 'How do I verify my account with KYC?',
          answer: 'Go to your profile and click on the KYC verification section. Upload a valid government-issued ID (National ID, Driver\'s License, or International Passport), provide your BVN, and submit for verification. Admin reviews typically take 24-48 hours. KYC is required to participate in tournaments and withdraw winnings.'
        },
        {
          question: 'Why is KYC verification required?',
          answer: 'KYC (Know Your Customer) verification ensures platform security, prevents fraud, complies with Nigerian financial regulations, and protects all players. It\'s mandatory for tournament participation and withdrawals to maintain a safe and fair gaming environment.'
        },
        {
          question: 'Is my personal information safe?',
          answer: 'Absolutely! We use bank-level encryption to protect your data. Your payment information is securely stored and never shared with third parties. We comply with all Nigerian data protection regulations and take security very seriously.'
        },
        {
          question: 'Can I have multiple accounts?',
          answer: 'No, each person is allowed only one account. Multiple accounts will be detected and may result in permanent suspension and forfeiture of all winnings. This policy ensures fair play for all users.'
        },
        {
          question: 'How do I reset my password?',
          answer: 'Click "Forgot Password" on the login page, enter your registered email, and you will receive a password reset link. Follow the instructions in the email to create a new password. The link expires after 24 hours for security.'
        }
      ]
    },
    {
      category: 'Rules & Fair Play',
      icon: 'ri-file-list-line',
      questions: [
        {
          question: 'What are the rules for fair play?',
          answer: 'All players must answer questions honestly without using external help, automated tools, or collaboration with others. Cheating, collusion, or using multiple accounts is strictly prohibited and will result in immediate account suspension and forfeiture of all winnings.'
        },
        {
          question: 'How do you prevent cheating?',
          answer: 'We use advanced monitoring systems to detect suspicious patterns including abnormal answer speeds, identical answer patterns between accounts, and unusual behavior. Our system flags suspicious activity for manual review by admins. Fair players have nothing to worry about.'
        },
        {
          question: 'How do you ensure questions are not repeated?',
          answer: 'For tournaments, admins can set specific questions to ensure variety. Our system uses intelligent question rotation and tracks which questions you\'ve answered to minimize repetition. Each tournament can have unique questions set by admins.'
        },
        {
          question: 'What happens if I am accused of cheating?',
          answer: 'If suspicious activity is detected, your account will be temporarily suspended while we investigate. You will be notified via email and given a chance to explain. If cleared, your account will be restored with all winnings intact. If cheating is confirmed, your account will be permanently banned.'
        },
        {
          question: 'Can I get a refund if I lose a tournament?',
          answer: 'No, tournament entry fees are non-refundable once you join. This is a competitive game where winners are determined by skill and speed. Make sure you\'re ready to compete before paying the entry fee.'
        }
      ]
    },
    {
      category: 'Tournaments & Competitions',
      icon: 'ri-trophy-line',
      questions: [
        {
          question: 'How are tournaments scheduled?',
          answer: 'Tournaments are scheduled by admins and announced through in-app notifications and your dashboard. Check your dashboard regularly to see upcoming tournaments. Entry fees range from ₦100 to ₦1,000, with prize pools from ₦500 to ₦50,000.'
        },
        {
          question: 'How many players can join a tournament?',
          answer: 'The minimum and maximum number of players is set by the admin for each tournament. Once the minimum is reached, the tournament countdown begins. If maximum capacity is reached, the tournament closes to new entries.'
        },
        {
          question: 'What happens if minimum players don\'t join?',
          answer: 'If the minimum number of players is not reached within a certain timeframe, the tournament may be cancelled and entry fees will be refunded to all participants. You\'ll be notified if this happens.'
        },
        {
          question: 'How are prizes distributed?',
          answer: 'Prize distribution is set by the admin for each tournament. For example, a tournament might have 1 winner taking the full prize, or multiple winners splitting the prize pool. The number of winners and prize amounts are clearly displayed before you join.'
        },
        {
          question: 'Can I see tournament results after it ends?',
          answer: 'Yes! After completing a tournament, you\'ll see your final score, correct answers, time taken, and ranking. You can also view the leaderboard to see how other players performed. Winners are automatically credited with their prizes.'
        },
        {
          question: 'What types of tournaments are available?',
          answer: 'Tournaments can feature either Trivia Quiz or Word Puzzle games. Each tournament type tests different skills - trivia tests your knowledge across various categories, while word puzzles test your vocabulary and problem-solving abilities. Check the tournament details before joining.'
        }
      ]
    },
    {
      category: 'Technical Support',
      icon: 'ri-customer-service-line',
      questions: [
        {
          question: 'How do I contact customer support?',
          answer: 'You can reach our support team through the contact form on our website, email at support@winwize.ng, or through in-app notifications. We typically respond within 24 hours during business hours.'
        },
        {
          question: 'What should I do if I encounter a technical issue?',
          answer: 'First, try refreshing the app or clearing your browser cache. If the problem persists, contact support with details about the issue, including screenshots if possible. Our technical team will assist you promptly.'
        },
        {
          question: 'Is there a mobile app available?',
          answer: 'Yes! WinWize is available as a progressive web app (PWA) that works on both Android and iOS. You can install it directly from your browser for a native app-like experience with optimized performance and offline capabilities.'
        },
        {
          question: 'How do I check my tournament history?',
          answer: 'Go to your dashboard to see all your past tournaments, scores, rankings, and earnings. You can view detailed statistics including your win rate, average score, total winnings, and performance trends over time.'
        },
        {
          question: 'Can I practice before joining a tournament?',
          answer: 'Currently, all games are tournament-based with entry fees. We recommend starting with lower entry fee tournaments (₦100) to get familiar with the game format before joining higher stakes tournaments.'
        }
      ]
    }
  ];

  const filteredFaqs = faqCategories.map(category => ({
    ...category,
    questions: category.questions.filter(
      q => q.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
           q.answer.toLowerCase().includes(searchQuery.toLowerCase())
    )
  })).filter(category => category.questions.length > 0);

  // Generate FAQ Schema
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqCategories.flatMap(category => 
      category.questions.map(faq => ({
        "@type": "Question",
        "name": faq.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": faq.answer
        }
      }))
    )
  };

  useEffect(() => {
    // Check if user is logged in
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
    };
    
    checkAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(!!session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      <SEOHead
        title="FAQ - Frequently Asked Questions | WinWize Nigeria"
        description="Everything you need to know about WinWize. Find answers to common questions about playing games, winning prizes, withdrawals, and more."
        keywords="WinWize FAQ, trivia questions Nigeria, how to win cash, quiz help"
        canonical={`${siteUrl}/faq`}
        schema={faqSchema}
      />

      {/* Navigation */}
      <nav className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">WinWize</span>
            </Link>
            <div className="flex items-center gap-3 sm:gap-4">
              <Link to="/" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap text-sm sm:text-base">Home</Link>
              {isLoggedIn ? (
                <button 
                  onClick={handleSignOut}
                  className="bg-blue-600 text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-full font-semibold hover:bg-blue-700 transition-all whitespace-nowrap text-sm sm:text-base"
                >
                  Sign Out
                </button>
              ) : (
                <Link to="/login" className="bg-blue-600 text-white px-4 sm:px-6 py-2 sm:py-2.5 rounded-full font-semibold hover:bg-blue-700 transition-all whitespace-nowrap text-sm sm:text-base">Sign In</Link>
              )}
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-4xl mx-auto text-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 sm:mb-6">
            <i className="ri-question-answer-fill text-3xl sm:text-4xl text-white"></i>
          </div>
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-4 sm:mb-6">Frequently Asked Questions</h1>
          <p className="text-base sm:text-xl text-gray-600 mb-8 sm:mb-10">Everything you need to know about WinWize</p>
          
          {/* Search Bar */}
          <div className="max-w-2xl mx-auto">
            <div className="relative">
              <div className="absolute left-4 sm:left-5 top-1/2 -translate-y-1/2 text-gray-400">
                <i className="ri-search-line text-xl sm:text-2xl"></i>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 sm:pl-16 pr-4 sm:pr-6 py-4 sm:py-5 border-2 border-gray-200 rounded-2xl focus:border-blue-500 focus:outline-none transition-colors text-gray-900 text-base sm:text-lg"
                placeholder="Search for answers..."
              />
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Categories */}
      <section className="py-12 sm:py-20 px-4 sm:px-6" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-5xl mx-auto">
          {filteredFaqs.length === 0 ? (
            <div className="text-center py-12">
              <i className="ri-search-line text-5xl sm:text-6xl text-gray-300 mb-4"></i>
              <p className="text-lg sm:text-xl text-gray-500">No results found. Try a different search term.</p>
            </div>
          ) : (
            <div className="space-y-8 sm:space-y-12">
              {filteredFaqs.map((category, categoryIndex) => (
                <div key={categoryIndex}>
                  <div className="flex items-center gap-2 sm:gap-3 mb-4 sm:mb-6">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                      <i className={`${category.icon} text-xl sm:text-2xl text-blue-600`}></i>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-900">{category.category}</h2>
                  </div>
                  <div className="space-y-3 sm:space-y-4">
                    {category.questions.map((faq, index) => {
                      const globalIndex = categoryIndex * 100 + index;
                      return (
                        <div key={index} className="border border-gray-200 rounded-xl sm:rounded-2xl overflow-hidden hover:border-blue-500 transition-colors bg-white shadow-sm">
                          <button
                            onClick={() => setOpenFaq(openFaq === globalIndex ? null : globalIndex)}
                            className="w-full px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between hover:bg-gray-50 transition-colors cursor-pointer"
                          >
                            <span className="font-semibold text-gray-900 text-left pr-3 sm:pr-4 text-sm sm:text-lg">{faq.question}</span>
                            <i className={`ri-arrow-${openFaq === globalIndex ? 'up' : 'down'}-s-line text-xl sm:text-2xl text-blue-600 flex-shrink-0`}></i>
                          </button>
                          {openFaq === globalIndex && (
                            <div className="px-4 sm:px-6 py-4 sm:py-5 bg-gray-50 border-t border-gray-200">
                              <p className="text-gray-600 leading-relaxed text-sm sm:text-base">{faq.answer}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Still Have Questions CTA */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white mb-4 sm:mb-6">Still Have Questions?</h2>
          <p className="text-base sm:text-xl text-white/90 mb-6 sm:mb-8">Our support team is here to help you 24/7</p>
          <Link to="/contact" className="inline-block bg-white text-blue-600 px-8 sm:px-10 py-3 sm:py-4 rounded-full font-bold text-base sm:text-lg hover:bg-gray-100 transition-all shadow-xl whitespace-nowrap">
            Contact Support
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-6 sm:mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                  <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
                </div>
                <span className="text-lg sm:text-xl font-bold">WinWize</span>
              </div>
              <p className="text-gray-400 text-xs sm:text-sm">Nigeria's most trusted trivia platform</p>
            </div>
            <div>
              <h4 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Quick Links</h4>
              <ul className="space-y-1.5 sm:space-y-2">
                <li><Link to="/" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm">Home</Link></li>
                <li><Link to="/faq" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm">FAQ</Link></li>
                <li><Link to="/contact" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm">Contact</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-3 sm:mb-4 text-sm sm:text-base">Legal</h4>
              <ul className="space-y-1.5 sm:space-y-2">
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Privacy Policy</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Terms of Service</a></li>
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
