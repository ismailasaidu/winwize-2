import { Link } from 'react-router-dom';
import SEOHead from '../../components/SEOHead';

export default function TermsPage() {
  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://braincash.ng';

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#FBFDFF' }}>
      <SEOHead
        title="Terms of Service - WinWize Nigeria"
        description="Read WinWize Terms of Service. Learn about our rules, policies, and guidelines for using our trivia gaming platform."
        keywords="WinWize terms, terms of service, user agreement, gaming rules"
        canonical={`${siteUrl}/terms`}
      />

      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center">
                <i className="ri-money-dollar-circle-fill text-2xl text-white"></i>
              </div>
              <span className="text-2xl font-bold text-gray-900">WinWize</span>
            </Link>
            <Link to="/" className="text-gray-600 hover:text-blue-600 transition-colors font-medium whitespace-nowrap">
              <i className="ri-arrow-left-line mr-2"></i>
              Back to Home
            </Link>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-6 lg:px-8 py-12">
        <div className="bg-white rounded-3xl border border-gray-200 p-8 md:p-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Terms of Service</h1>
          <p className="text-gray-600 mb-8">Last updated: {new Date().toLocaleDateString()}</p>

          <div className="space-y-8">
            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">1. Acceptance of Terms</h2>
              <p className="text-gray-700 leading-relaxed">
                By accessing and using WinWize, you accept and agree to be bound by these Terms of Service. 
                If you do not agree to these terms, please do not use our platform.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">2. Eligibility</h2>
              <p className="text-gray-700 leading-relaxed mb-3">
                To use WinWize, you must:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                <li>Be at least 18 years old</li>
                <li>Have the legal capacity to enter into binding contracts</li>
                <li>Provide accurate and complete registration information</li>
                <li>Maintain the security of your account credentials</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">3. Account Responsibilities</h2>
              <p className="text-gray-700 leading-relaxed mb-3">
                You are responsible for:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                <li>Maintaining the confidentiality of your account</li>
                <li>All activities that occur under your account</li>
                <li>Notifying us immediately of any unauthorized use</li>
                <li>Ensuring your contact information is current</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">4. Game Rules and Fair Play</h2>
              <p className="text-gray-700 leading-relaxed mb-3">
                When participating in games and tournaments:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                <li>Play fairly and honestly without using cheats or exploits</li>
                <li>Do not create multiple accounts to gain unfair advantages</li>
                <li>Respect other players and maintain good sportsmanship</li>
                <li>Follow all game-specific rules and guidelines</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">5. Payments and Prizes</h2>
              <p className="text-gray-700 leading-relaxed mb-3">
                Regarding financial transactions:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                <li>All entry fees are non-refundable once a game starts</li>
                <li>Prize winnings are credited to your wallet balance</li>
                <li>Withdrawals are subject to verification and processing times</li>
                <li>Minimum withdrawal amounts and fees may apply</li>
                <li>We reserve the right to withhold prizes in cases of suspected fraud</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">6. Prohibited Activities</h2>
              <p className="text-gray-700 leading-relaxed mb-3">
                You may not:
              </p>
              <ul className="list-disc list-inside text-gray-700 space-y-2 ml-4">
                <li>Use bots, scripts, or automated tools</li>
                <li>Manipulate or exploit game mechanics</li>
                <li>Share or sell your account</li>
                <li>Engage in fraudulent activities</li>
                <li>Harass or abuse other users</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">7. Intellectual Property</h2>
              <p className="text-gray-700 leading-relaxed">
                All content, features, and functionality on WinWize are owned by us and protected by 
                copyright, trademark, and other intellectual property laws. You may not copy, modify, 
                distribute, or create derivative works without our express permission.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">8. Limitation of Liability</h2>
              <p className="text-gray-700 leading-relaxed">
                WinWize is provided "as is" without warranties of any kind. We are not liable for any 
                indirect, incidental, or consequential damages arising from your use of the platform. 
                Our total liability shall not exceed the amount you paid in entry fees in the past 30 days.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">9. Account Termination</h2>
              <p className="text-gray-700 leading-relaxed">
                We reserve the right to suspend or terminate your account at any time for violations of 
                these terms, suspicious activity, or any other reason we deem necessary. Upon termination, 
                you may withdraw any legitimate winnings in your account.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">10. Changes to Terms</h2>
              <p className="text-gray-700 leading-relaxed">
                We may update these Terms of Service from time to time. We will notify you of any material 
                changes by posting the new terms on this page. Your continued use of WinWize after changes 
                constitutes acceptance of the updated terms.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-gray-900 mb-4">11. Contact Us</h2>
              <p className="text-gray-700 leading-relaxed">
                If you have any questions about these Terms of Service, please contact us through our 
                support channels or visit our <Link to="/contact" className="text-blue-600 hover:underline">Contact Page</Link>.
              </p>
            </section>
          </div>

          <div className="mt-12 pt-8 border-t border-gray-200">
            <p className="text-gray-600 text-center">
              By using WinWize, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
