import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import SEOHead from '../../components/SEOHead';

export default function AboutPage() {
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
    "@type": "AboutPage",
    "name": "About WinWize",
    "description": "Nigeria's most trusted trivia platform where knowledge meets rewards. Learn about our mission to make learning fun and profitable.",
    "url": `${siteUrl}/about`,
    "mainEntity": {
      "@type": "Organization",
      "name": "WinWize",
      "url": siteUrl,
      "logo": `${siteUrl}/logo.png`,
      "description": "Nigeria's most trusted trivia platform where knowledge meets rewards",
      "foundingDate": "2023",
      "founders": [
        {
          "@type": "Person",
          "name": "Adebayo Johnson",
          "jobTitle": "CEO & Founder"
        }
      ],
      "numberOfEmployees": {
        "@type": "QuantitativeValue",
        "value": "50+"
      },
      "areaServed": {
        "@type": "Country",
        "name": "Nigeria"
      }
    }
  };

  const values = [
    {
      icon: 'ri-shield-check-line',
      title: 'Trust & Security',
      description: 'Your data and winnings are protected with bank-level security'
    },
    {
      icon: 'ri-team-line',
      title: 'Fair Play',
      description: 'Equal opportunities for all players with transparent rules'
    },
    {
      icon: 'ri-customer-service-2-line',
      title: '24/7 Support',
      description: 'Our team is always ready to help you succeed'
    },
    {
      icon: 'ri-rocket-line',
      title: 'Innovation',
      description: 'Constantly improving with new features and categories'
    }
  ];

  const team = [
    {
      name: 'Adebayo Johnson',
      role: 'CEO & Founder',
      image: 'https://readdy.ai/api/search-image?query=Professional%20Nigerian%20business%20executive%20man%20in%20modern%20office%20wearing%20suit%20confident%20smile%20corporate%20headshot%20portrait%20with%20clean%20background&width=400&height=400&seq=about-ceo-1&orientation=squarish'
    },
    {
      name: 'Chioma Okafor',
      role: 'Head of Product',
      image: 'https://readdy.ai/api/search-image?query=Professional%20Nigerian%20business%20woman%20executive%20in%20modern%20office%20wearing%20professional%20attire%20confident%20smile%20corporate%20headshot%20portrait%20with%20clean%20background&width=400&height=400&seq=about-product-2&orientation=squarish'
    },
    {
      name: 'Emeka Nwosu',
      role: 'Lead Developer',
      image: 'https://readdy.ai/api/search-image?query=Professional%20Nigerian%20tech%20developer%20man%20in%20modern%20office%20casual%20professional%20attire%20confident%20smile%20corporate%20headshot%20portrait%20with%20clean%20background&width=400&height=400&seq=about-dev-3&orientation=squarish'
    }
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      <SEOHead
        title="About WinWize - Nigeria's Most Trusted Trivia Platform"
        description="Nigeria's most trusted trivia platform where knowledge meets rewards. We're on a mission to make learning fun and profitable for everyone. Join 500,000+ active players."
        keywords="about WinWize, trivia platform Nigeria, online quiz Nigeria, earn money Nigeria"
        canonical={`${siteUrl}/about`}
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
      <section className="py-12 sm:py-20 px-4 sm:px-6" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-4 sm:mb-6">About WinWize</h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Nigeria's most trusted trivia platform where knowledge meets rewards. We're on a mission to make learning fun and profitable for everyone.
          </p>
        </div>
      </section>

      {/* Story Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-8 sm:gap-16 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4 sm:mb-6">Our Story</h2>
              <div className="space-y-3 sm:space-y-4 text-gray-600 text-base sm:text-lg leading-relaxed">
                <p>
                  WinWize was founded in 2023 with a simple vision: to create a platform where Nigerians can earn real money by showcasing their knowledge and skills.
                </p>
                <p>
                  We noticed that while trivia games were popular, most platforms didn't offer real monetary rewards. We changed that by building a secure, transparent, and rewarding ecosystem where every correct answer brings you closer to your financial goals.
                </p>
                <p>
                  Today, we're proud to have over 500,000 active players who have collectively won over ₦50 million in prizes. Our community continues to grow as more people discover the joy of earning while learning.
                </p>
              </div>
            </div>
            <div className="relative">
              <img 
                src="https://readdy.ai/api/search-image?query=Diverse%20group%20of%20happy%20Nigerian%20people%20using%20smartphones%20playing%20mobile%20trivia%20game%20together%20in%20modern%20bright%20office%20space%20celebrating%20winning%20with%20excitement%20and%20joy%20colorful%20vibrant%20atmosphere&width=800&height=600&seq=about-story-1&orientation=landscape"
                alt="WinWize Community"
                className="rounded-2xl sm:rounded-3xl shadow-2xl w-full h-auto object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Values Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6" style={{ backgroundColor: '#FBFDFF' }}>
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">Our Values</h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">The principles that guide everything we do</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-8">
            {values.map((value, index) => (
              <div key={index} className="bg-white rounded-2xl p-6 sm:p-8 border border-gray-200 hover:shadow-xl transition-shadow">
                <div className="w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center mb-4 sm:mb-6">
                  <i className={`${value.icon} text-2xl sm:text-3xl text-white`}></i>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-gray-900 mb-2 sm:mb-3">{value.title}</h3>
                <p className="text-gray-600 leading-relaxed text-sm sm:text-base">{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-16">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-3 sm:mb-4">Meet Our Team</h2>
            <p className="text-base sm:text-xl text-gray-600 max-w-2xl mx-auto">The passionate people behind Winwise</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-12">
            {team.map((member, index) => (
              <div key={index} className="text-center group">
                <div className="relative mb-4 sm:mb-6 overflow-hidden rounded-2xl sm:rounded-3xl">
                  <img 
                    src={member.image}
                    alt={member.name}
                    className="w-full h-64 sm:h-80 object-cover object-top group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">{member.name}</h3>
                <p className="text-blue-600 font-semibold text-sm sm:text-base">{member.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-gradient-to-r from-blue-600 to-blue-700">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 text-center text-white">
            <div>
              <div className="text-3xl sm:text-5xl font-bold mb-2">500K+</div>
              <div className="text-white/90 text-sm sm:text-base">Active Users</div>
            </div>
            <div>
              <div className="text-3xl sm:text-5xl font-bold mb-2">₦50M+</div>
              <div className="text-white/90 text-sm sm:text-base">Prizes Won</div>
            </div>
            <div>
              <div className="text-3xl sm:text-5xl font-bold mb-2">1M+</div>
              <div className="text-white/90 text-sm sm:text-base">Games Played</div>
            </div>
            <div>
              <div className="text-3xl sm:text-5xl font-bold mb-2">4.8★</div>
              <div className="text-white/90 text-sm sm:text-base">User Rating</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 mb-4 sm:mb-6">Ready to Start Your Journey?</h2>
          <p className="text-base sm:text-xl text-gray-600 mb-6 sm:mb-8 max-w-2xl mx-auto">Join WinWize today and turn your knowledge into cash</p>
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
                <li><Link to="/how-it-works" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">How It Works</Link></li>
                <li><Link to="/contact" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">Contact</Link></li>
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