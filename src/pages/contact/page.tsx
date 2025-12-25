import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import SEOHead from '../../components/SEOHead';

export default function ContactPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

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
    "@type": "ContactPage",
    "name": "Contact WinWize",
    "description": "Get in touch with WinWize support team. We're here to help 24/7.",
    "url": `${siteUrl}/contact`,
    "mainEntity": {
      "@type": "Organization",
      "name": "WinWize",
      "url": siteUrl,
      "contactPoint": {
        "@type": "ContactPoint",
        "telephone": "+234-800-000-0000",
        "contactType": "Customer Support",
        "email": "support@winwize.ng",
        "availableLanguage": ["English"],
        "areaServed": "NG"
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      setErrorMessage('Please fill in all fields');
      setSubmitStatus('error');
      return;
    }

    if (formData.message.length > 500) {
      setErrorMessage('Message must be 500 characters or less');
      setSubmitStatus('error');
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus('idle');
    setErrorMessage('');

    try {
      // ✅ Save to Supabase database
      const { error } = await supabase
        .from('contact_submissions')
        .insert({
          name: formData.name,
          email: formData.email,
          subject: formData.subject,
          message: formData.message,
          created_at: new Date().toISOString()
        });

      if (error) throw error;

      setSubmitStatus('success');
      setFormData({ name: '', email: '', subject: '', message: '' });
      
      // Auto-hide success message after 5 seconds
      setTimeout(() => {
        setSubmitStatus('idle');
      }, 5000);
    } catch (error) {
      console.error('Contact form error:', error);
      setErrorMessage('Failed to send message. Please try again.');
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const contactMethods = [
    {
      icon: 'ri-mail-line',
      title: 'Email Us',
      value: 'support@winwise.ng',
      link: 'mailto:support@winwise.ng',
      color: 'from-blue-500 to-blue-600'
    },
    {
      icon: 'ri-whatsapp-line',
      title: 'WhatsApp',
      value: '+234 800 000 0000',
      link: 'https://wa.me/2348000000000',
      color: 'from-green-500 to-green-600'
    },
    {
      icon: 'ri-phone-line',
      title: 'Call Us',
      value: '+234 800 000 0000',
      link: 'tel:+2348000000000',
      color: 'from-purple-500 to-purple-600'
    },
    {
      icon: 'ri-map-pin-line',
      title: 'Visit Us',
      value: 'Lagos, Nigeria',
      link: '#',
      color: 'from-orange-500 to-orange-600'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      <SEOHead
        title="Contact Us - WinWize Support | Get Help 24/7"
        description="Have questions? We're here to help! Reach out to WinWize support team through email, WhatsApp, or phone. Get 24/7 assistance with your trivia gaming needs."
        keywords="contact WinWize, customer support Nigeria, trivia help, quiz support"
        canonical={`${siteUrl}/contact`}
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
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-4 sm:mb-6">Get in Touch</h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
            Have questions? We're here to help! Reach out to us through any of the channels below.
          </p>
        </div>
      </section>

      {/* Contact Methods */}
      <section className="py-12 sm:py-16 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {contactMethods.map((method, index) => (
              <a
                key={index}
                href={method.link}
                className="bg-white border-2 border-gray-200 rounded-2xl p-4 sm:p-6 hover:border-blue-500 hover:shadow-lg transition-all cursor-pointer group"
              >
                <div className={`w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br ${method.color} rounded-xl flex items-center justify-center mb-3 sm:mb-4 group-hover:scale-110 transition-transform`}>
                  <i className={`${method.icon} text-xl sm:text-2xl text-white`}></i>
                </div>
                <h3 className="font-bold text-gray-900 mb-2 text-sm sm:text-base">{method.title}</h3>
                <p className="text-gray-600 text-xs sm:text-sm">{method.value}</p>
              </a>
            ))}
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Contact Form */}
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Send us a Message</h2>
          
          {/* Success Message */}
          {submitStatus === 'success' && (
            <div className="mb-6 bg-green-50 border-2 border-green-500 rounded-xl p-4">
              <div className="flex items-center gap-2 text-green-700 font-semibold">
                <i className="ri-checkbox-circle-line text-2xl"></i>
                <span>Message sent successfully! We'll get back to you soon.</span>
              </div>
            </div>
          )}

          {/* Error Message */}
          {submitStatus === 'error' && (
            <div className="mb-6 bg-red-50 border-2 border-red-500 rounded-xl p-4">
              <div className="flex items-center gap-2 text-red-700 font-semibold">
                <i className="ri-error-warning-line text-2xl"></i>
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="name" className="block text-sm font-semibold text-gray-700 mb-2">
                Full Name *
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="John Doe"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
                Email Address *
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="john@example.com"
              />
            </div>

            <div>
              <label htmlFor="subject" className="block text-sm font-semibold text-gray-700 mb-2">
                Subject *
              </label>
              <input
                type="text"
                id="subject"
                name="subject"
                value={formData.subject}
                onChange={handleChange}
                required
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="How can we help?"
              />
            </div>

            <div>
              <label htmlFor="message" className="block text-sm font-semibold text-gray-700 mb-2">
                Message * ({formData.message.length}/500)
              </label>
              <textarea
                id="message"
                name="message"
                value={formData.message}
                onChange={handleChange}
                required
                maxLength={500}
                rows={6}
                className="w-full px-4 py-3 border-2 border-gray-300 rounded-xl focus:outline-none focus:border-blue-500 transition-colors resize-none"
                placeholder="Tell us more about your inquiry..."
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              {isSubmitting ? (
                <span className="flex items-center justify-center gap-2">
                  <i className="ri-loader-4-line animate-spin"></i>
                  Sending...
                </span>
              ) : (
                <span className="flex items-center justify-center gap-2">
                  <i className="ri-send-plane-fill"></i>
                  Send Message
                </span>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* FAQ Quick Links */}
      <section className="py-12 sm:py-20 px-4 sm:px-6 bg-white">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3 sm:mb-4">Looking for Quick Answers?</h2>
          <p className="text-gray-600 mb-6 sm:mb-8 text-sm sm:text-base">Check out our FAQ page for instant answers to common questions</p>
          <Link to="/faq" className="inline-block bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 sm:px-8 py-2.5 sm:py-3 rounded-full font-semibold hover:from-blue-600 hover:to-blue-700 transition-all whitespace-nowrap text-sm sm:text-base">
            Visit FAQ Page
          </Link>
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
                <li><Link to="/faq" className="text-gray-400 hover:text-white transition-colors text-xs sm:text-sm cursor-pointer">FAQ</Link></li>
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