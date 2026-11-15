import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';

import { AppLayout } from '@/components/layout/app-layout';
import { ProtectedRoute } from '@/components/layout/protected-route';
import { FaqPage } from '@/pages/faq-page';
import { ForgotPasswordPage } from '@/pages/forgot-password-page';
import { HomePage } from '@/pages/home-page';
import { LoginPage } from '@/pages/login-page';
import { PrivacyPage } from '@/pages/privacy-page';
import { RegisterPage } from '@/pages/register-page';
import { SupportPage } from '@/pages/support-page';
import { TermsPage } from '@/pages/terms-page';

const TripsSearchPage = lazy(() => import('@/pages/trips-search-page').then((m) => ({ default: m.TripsSearchPage })));
const ConnectionsPage = lazy(() => import('@/pages/connections-page').then((m) => ({ default: m.ConnectionsPage })));
const ProfilePage = lazy(() => import('@/pages/profile-page').then((m) => ({ default: m.ProfilePage })));

function LazyFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <span className="size-5 animate-spin rounded-full border-2 border-transit border-t-transparent" />
    </div>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="support" element={<SupportPage />} />
        <Route path="faq" element={<FaqPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route
          path="trips/search"
          element={
            <ProtectedRoute>
              <Suspense fallback={<LazyFallback />}>
                <TripsSearchPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="connections"
          element={
            <ProtectedRoute>
              <Suspense fallback={<LazyFallback />}>
                <ConnectionsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="profile"
          element={
            <ProtectedRoute>
              <Suspense fallback={<LazyFallback />}>
                <ProfilePage />
              </Suspense>
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  );
}
