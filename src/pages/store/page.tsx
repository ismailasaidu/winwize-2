import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { authHelpers } from '../../lib/supabase';

export default function StorePage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const user = await authHelpers.getCurrentUser();
      setIsAuthenticated(!!user);
    };
    checkAuth();
  }, []);

  const lifelinePackages = [
    {
      id: 'starter',
      name: 'Starter Pack',
      price: 500,
      icon: 'ri-gift-line',
      color: 'from-green-500 to-green-600',
      items: [
        { name: '50:50', quantity: 3, icon: 'ri-delete-bin-line' },
        { name: 'Ask Audience', quantity: 2, icon: 'ri-group-line' },
        { name: 'Extra Time', quantity: 2, icon: 'ri-time-line' }
      ],
      popular: false
    },
    {
      id: 'pro',
      name: 'Pro Pack',
      price: 1000,
      icon: 'ri-vip-crown-line',
      color: 'from-blue-500 to-blue-600',
      items: [
        { name: '50:50', quantity: 7, icon: 'ri-delete-bin-line' },
        { name: 'Ask Audience', quantity: 5, icon: 'ri-group-line' },
        { name: 'Extra Time', quantity: 5, icon: 'ri-time-line' }
      ],
      popular: true,
      savings: '15%'
    },
    {
      id: 'ultimate',
      name: 'Ultimate Pack',
      price: 2000,
      icon: 'ri-trophy-line',
      color: 'from-purple-500 to-purple-600',
      items: [
        { name: '50:50', quantity: 15, icon: 'ri-delete-bin-line' },
        { name: 'Ask Audience', quantity: 12, icon: 'ri-group-line' },
        { name: 'Extra Time', quantity: 12, icon: 'ri-time-line' }
      ],
      popular: false,
      savings: '25%'
    }
  ];

  const individualLifelines = [
    {
      id: 'fifty-fifty',
      name: '50:50',
      description: 'Remove two incorrect answers',
      icon: 'ri-delete-bin-line',
      price: 100,
      color: 'from-purple-500 to-purple-600'
    },
    {
      id: 'ask-audience',
      name: 'Ask the Audience',
      description: 'See what other players chose',
      icon: 'ri-group-line',
      price: 100,
      color: 'from-green-500 to-green-600'
    },
    {
      id: 'extra-time',
      name: 'Extra Time',
      description: 'Get 10 additional seconds',
      icon: 'ri-time-line',
      price: 100,
      color: 'from-orange-500 to-orange-600'
    }
  ];

  const bonusOffers = [
    {
      id: 'double-coins',
      name: 'Double Coins',
      description: '2x coins for 24 hours',
      icon: 'ri-coin-line',
      price: 500,
      duration: '24 hours',
      color: 'from-yellow-500 to-yellow-600'
    },
    {
      id: 'second-chance',
      name: 'Second Chance',
      description: 'Continue after wrong answer',
      icon: 'ri-restart-line',
      price: 200,
      uses: '3 uses',
      color: 'from-red-500 to-red-600'
    },
    {
      id: 'skip-question',
      name: 'Skip Question',
      description: 'Skip difficult questions',
      icon: 'ri-skip-forward-line',
      price: 150,
      uses: '5 uses',
      color: 'from-indigo-500 to-indigo-600'
    }
  ];

  const handlePurchase = (packageId: string) => {
    if (!isAuthenticated) {
      window.location.href = '/login';
      return;
    }
    setSelectedPackage(packageId);
    // TODO: Implement payment integration
    alert('Payment integration coming soon! This will connect to your payment provider.');
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      {/* Navigation */}
      <nav className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-xl sm:text-2xl text-white"></i>
              </div>
              <span className="text-xl sm:text-2xl font-bold text-gray-900">Winwise</span>
            </Link>
            <div className="flex items-center gap-4 sm:gap-6">
              <Link to="/dashboard" className="text-gray-700 hover:text-blue-600 font-medium transition-colors whitespace-nowrap cursor-pointer">
                <i className="ri-arrow-left-line text-xl sm:text-2xl"></i>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-20" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-4 sm:mb-6">Power-Up Store</h1>
          <p className="text-lg sm:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Boost your winning chances with lifelines and special power-ups
          </p>
        </div>
      </section>

      {/* Lifeline Packages */}
      <section className="py-20" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4">Lifeline Packages</h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-2xl mx-auto">Save more with bundled packages</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
            {lifelinePackages.map((pkg) => (
              <div 
                key={pkg.id} 
                className={`relative bg-white rounded-3xl p-6 sm:p-8 border-2 transition-all hover:shadow-2xl ${
                  pkg.popular ? 'border-blue-500 shadow-xl scale-105' : 'border-gray-200'
                }`}
              >
                {pkg.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-2 rounded-full text-sm font-bold">
                      MOST POPULAR
                    </div>
                  </div>
                )}

                <div className={`w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br ${pkg.color} rounded-2xl flex items-center justify-center mx-auto mb-6`}>
                  <i className={`${pkg.icon} text-3xl sm:text-4xl text-white`}></i>
                </div>

                <h3 className="text-2xl sm:text-3xl font-bold text-gray-900 text-center mb-2">{pkg.name}</h3>
                
                <div className="text-center mb-6">
                  <div className="text-4xl sm:text-5xl font-bold text-gray-900">₦{pkg.price.toLocaleString()}</div>
                  {pkg.savings && (
                    <div className="text-green-600 font-semibold mt-2">Save {pkg.savings}</div>
                  )}
                </div>

                <div className="space-y-4 mb-8">
                  {pkg.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-gray-50 rounded-xl p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                          <i className={`${item.icon} text-xl text-gray-700`}></i>
                        </div>
                        <span className="font-semibold text-gray-900">{item.name}</span>
                      </div>
                      <div className="text-2xl font-bold text-blue-600">×{item.quantity}</div>
                    </div>
                  ))}
                </div>

                <button
                  onClick={() => handlePurchase(pkg.id)}
                  className={`w-full bg-gradient-to-r ${pkg.color} text-white px-6 py-4 rounded-xl font-bold text-lg hover:shadow-lg transition-all cursor-pointer whitespace-nowrap`}
                >
                  Purchase Now
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Individual Lifelines */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4">Individual Lifelines</h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-2xl mx-auto">Buy exactly what you need</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
            {individualLifelines.map((lifeline) => (
              <div key={lifeline.id} className="bg-white rounded-3xl p-6 sm:p-8 hover:shadow-2xl transition-all">
                <div className={`w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br ${lifeline.color} rounded-2xl flex items-center justify-center mx-auto mb-6`}>
                  <i className={`${lifeline.icon} text-3xl sm:text-4xl text-white`}></i>
                </div>

                <h3 className="text-2xl font-bold text-gray-900 text-center mb-3">{lifeline.name}</h3>
                <p className="text-gray-600 text-center mb-6">{lifeline.description}</p>

                <div className="text-center mb-6">
                  <div className="text-4xl font-bold text-gray-900">₦{lifeline.price}</div>
                  <div className="text-gray-600 text-sm mt-1">per use</div>
                </div>

                <button
                  onClick={() => handlePurchase(lifeline.id)}
                  className={`w-full bg-gradient-to-r ${lifeline.color} text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer whitespace-nowrap`}
                >
                  Buy Now
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bonus Offers */}
      <section className="py-20" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4">Special Power-Ups</h2>
            <p className="text-lg sm:text-xl text-gray-600 max-w-2xl mx-auto">Exclusive boosts to maximize your earnings</p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
            {bonusOffers.map((offer) => (
              <div key={offer.id} className="bg-gradient-to-br from-gray-50 to-white rounded-3xl p-6 sm:p-8 border-2 border-gray-200 hover:border-blue-500 hover:shadow-xl transition-all">
                <div className={`w-16 h-16 sm:w-20 sm:h-20 bg-gradient-to-br ${offer.color} rounded-2xl flex items-center justify-center mx-auto mb-6`}>
                  <i className={`${offer.icon} text-3xl sm:text-4xl text-white`}></i>
                </div>

                <h3 className="text-2xl font-bold text-gray-900 text-center mb-3">{offer.name}</h3>
                <p className="text-gray-600 text-center mb-4">{offer.description}</p>

                {offer.duration && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center mb-4">
                    <div className="text-blue-700 font-semibold text-sm">
                      <i className="ri-time-line mr-2"></i>
                      {offer.duration}
                    </div>
                  </div>
                )}

                {offer.uses && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-3 text-center mb-4">
                    <div className="text-green-700 font-semibold text-sm">
                      <i className="ri-checkbox-circle-line mr-2"></i>
                      {offer.uses}
                    </div>
                  </div>
                )}

                <div className="text-center mb-6">
                  <div className="text-4xl font-bold text-gray-900">₦{offer.price}</div>
                </div>

                <button
                  onClick={() => handlePurchase(offer.id)}
                  className={`w-full bg-gradient-to-r ${offer.color} text-white px-6 py-3 rounded-xl font-bold hover:shadow-lg transition-all cursor-pointer whitespace-nowrap`}
                >
                  Get Now
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 mb-6 sm:mb-8">
            <div className="col-span-2 md:col-span-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                  <i className="ri-money-dollar-circle-fill text-2xl text-white"></i>
                </div>
                <span className="text-xl font-bold">Winwise</span>
              </div>
              <p className="text-gray-400 text-sm">Nigeria's most trusted trivia platform</p>
            </div>
            <div>
              <h4 className="font-bold mb-4 text-sm sm:text-base">Quick Links</h4>
              <ul className="space-y-2">
                <li><Link to="/" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Home</Link></li>
                <li><Link to="/dashboard" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Dashboard</Link></li>
                <li><Link to="/leaderboard" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Leaderboard</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4 text-sm sm:text-base">Legal</h4>
              <ul className="space-y-2">
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Privacy Policy</a></li>
                <li><a href="#" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Terms of Service</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold mb-4 text-sm sm:text-base">Follow Us</h4>
              <div className="flex gap-3">
                <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors cursor-pointer">
                  <i className="ri-facebook-fill text-xl"></i>
                </a>
                <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors cursor-pointer">
                  <i className="ri-twitter-x-fill text-xl"></i>
                </a>
                <a href="#" className="w-10 h-10 bg-gray-800 hover:bg-blue-600 rounded-lg flex items-center justify-center transition-colors cursor-pointer">
                  <i className="ri-instagram-fill text-xl"></i>
                </a>
              </div>
            </div>
          </div>
          <div className="border-t border-gray-800 pt-6 sm:pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-gray-400 text-xs sm:text-sm text-center md:text-left">© 2024 Winwise. All rights reserved.</p>
            <a href="https://readdy.ai/?origin=logo" className="text-gray-400 hover:text-white text-xs sm:text-sm transition-colors">Powered by Readdy</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
