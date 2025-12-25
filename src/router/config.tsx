import { lazy } from 'react';
import type { RouteObject } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';

const HomePage = lazy(() => import('../pages/home/page'));
const LoginPage = lazy(() => import('../pages/login/page'));
const SignupPage = lazy(() => import('../pages/signup/page'));
const ResetPasswordPage = lazy(() => import('../pages/reset-password/page'));
const DashboardPage = lazy(() => import('../pages/dashboard/page'));
const QuizPage = lazy(() => import('../pages/quiz/page'));
const WordPuzzlePage = lazy(() => import('../pages/word-puzzle/page'));
const LeaderboardPage = lazy(() => import('../pages/leaderboard/page'));
const WalletPage = lazy(() => import('../pages/wallet/page'));
const ProfilePage = lazy(() => import('../pages/profile/page'));
const NotificationsPage = lazy(() => import('../pages/notifications/page'));
const LifelinesPage = lazy(() => import('../pages/lifelines/page'));
const AdminPage = lazy(() => import('../pages/admin/page'));
const OnboardingPage = lazy(() => import('../pages/onboarding/page'));
const EmailVerifiedPage = lazy(() => import('../pages/email-verified/page'));
const AboutPage = lazy(() => import('../pages/about/page'));
const HowItWorksPage = lazy(() => import('../pages/how-it-works/page'));
const FAQPage = lazy(() => import('../pages/faq/page'));
const ContactPage = lazy(() => import('../pages/contact/page'));
const CategoriesPage = lazy(() => import('../pages/categories/page'));
const InstallGuidePage = lazy(() => import('../pages/install-guide/page'));
const TermsPage = lazy(() => import('../pages/terms/page'));
const PrivacyPage = lazy(() => import('../pages/privacy/page'));
const NumberDashPage = lazy(() => import('../pages/pattern-master/page'));
const KycPage = lazy(() => import('../pages/kyc/page'));
const TournamentWaitingPage = lazy(() => import('../pages/tournament-waiting/page'));
const TournamentGamePage = lazy(() => import('../pages/tournament-game/page'));
const TournamentResultsPage = lazy(() => import('../pages/tournament-results/page'));
const SMTPTestPage = lazy(() => import('../pages/smtp-test/page'));
const DemoTriviaPage = lazy(() => import('../pages/demo-trivia/page'));
const DemoWordPuzzlePage = lazy(() => import('../pages/demo-word-puzzle/page'));
const NotFoundPage = lazy(() => import('../pages/NotFound'));

const routes: RouteObject[] = [
  {
    path: '/',
    element: <HomePage />
  },
  {
    path: '/login',
    element: <LoginPage />
  },
  {
    path: '/signup',
    element: <SignupPage />
  },
  {
    path: '/reset-password',
    element: <ResetPasswordPage />
  },
  {
    path: '/dashboard',
    element: <ProtectedRoute><DashboardPage /></ProtectedRoute>
  },
  {
    path: '/quiz',
    element: <QuizPage />
  },
  {
    path: '/word-puzzle',
    element: <WordPuzzlePage />
  },
  {
    path: '/pattern-master',
    element: <NumberDashPage />
  },
  {
    path: '/leaderboard',
    element: <LeaderboardPage />
  },
  {
    path: '/wallet',
    element: <ProtectedRoute><WalletPage /></ProtectedRoute>
  },
  {
    path: '/profile',
    element: <ProtectedRoute><ProfilePage /></ProtectedRoute>
  },
  {
    path: '/kyc',
    element: <ProtectedRoute><KycPage /></ProtectedRoute>
  },
  {
    path: '/notifications',
    element: <ProtectedRoute><NotificationsPage /></ProtectedRoute>
  },
  {
    path: '/lifelines',
    element: <ProtectedRoute><LifelinesPage /></ProtectedRoute>
  },
  {
    path: '/admin',
    element: <ProtectedRoute><AdminPage /></ProtectedRoute>
  },
  {
    path: '/onboarding',
    element: <ProtectedRoute><OnboardingPage /></ProtectedRoute>
  },
  {
    path: '/email-verified',
    element: <EmailVerifiedPage />
  },
  {
    path: '/about',
    element: <AboutPage />
  },
  {
    path: '/how-it-works',
    element: <HowItWorksPage />
  },
  {
    path: '/faq',
    element: <FAQPage />
  },
  {
    path: '/contact',
    element: <ContactPage />
  },
  {
    path: '/categories',
    element: <ProtectedRoute><CategoriesPage /></ProtectedRoute>
  },
  {
    path: '/install-guide',
    element: <InstallGuidePage />
  },
  {
    path: '/terms',
    element: <TermsPage />
  },
  {
    path: '/privacy',
    element: <PrivacyPage />
  },
  {
    path: '/tournament-waiting',
    element: <TournamentWaitingPage />
  },
  {
    path: '/tournament-game',
    element: <ProtectedRoute><TournamentGamePage /></ProtectedRoute>
  },
  {
    path: '/tournament-results',
    element: <ProtectedRoute><TournamentResultsPage /></ProtectedRoute>
  },
  {
    path: '/smtp-test',
    element: <SMTPTestPage />,
  },
  {
    path: '/demo-trivia',
    element: <DemoTriviaPage />
  },
  {
    path: '/demo-word-puzzle',
    element: <DemoWordPuzzlePage />
  },
  {
    path: '*',
    element: <NotFoundPage />
  }
];

export default routes;
