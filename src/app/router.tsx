import { createBrowserRouter, type RouteObject } from 'react-router';
import { ActivitiesGuard } from './ActivitiesGuard';
import { RouteError } from './RouteError';
import { RootLayout } from './RootLayout';
import { paths } from './paths';
import type { ShellHandle } from './shell/shellConfig';

const shell = (s: ShellHandle) => ({ shell: s });

/** Lazy page: each page is its own chunk. */
const page = (load: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await load()).default,
});

const VEH = 'veh' as const;
const EXP = 'exp' as const;

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      /* ── Vehicles ── */
      {
        path: paths.home,
        lazy: page(() => import('@/features/vehicles/pages/HomePage')),
        handle: shell({
          universe: VEH,
          hero: true,
          center: 'switch-until-deep',
          top: { kind: 'root', switch: true },
          tab: 'explore',
        }),
      },
      {
        path: `${paths.results}/:categorySlug?`,
        lazy: page(() => import('@/features/vehicles/pages/ResultsPage')),
        handle: shell({
          universe: VEH,
          center: 'pill',
          top: { kind: 'inner', pill: true },
          tab: 'explore',
          parent: paths.home,
        }),
      },
      {
        path: '/listings/listing-details/:id',
        lazy: page(() => import('@/features/vehicles/pages/VehiclePage')),
        handle: shell({
          universe: VEH,
          center: 'pill',
          top: { kind: 'inner' },
          bottomNav: false,
          parent: paths.results,
        }),
      },

      /* ── Booking ── */
      {
        path: '/pages/booking-detail/:carId',
        lazy: page(() => import('@/features/booking/pages/CheckoutPage')),
        handle: shell({
          universe: VEH,
          center: 'secure',
          top: { kind: 'inner', title: 'Paiement sécurisé' },
          bottomNav: false,
          footer: false,
        }),
      },
      {
        path: '/pages/booking-success',
        lazy: page(() => import('@/features/booking/pages/ConfirmationPage')),
        handle: shell({
          universe: VEH,
          center: 'secure',
          top: { kind: 'inner', title: 'Demande envoyée' },
          parent: paths.home,
        }),
      },

      /* ── Account ── */
      {
        path: paths.trips,
        lazy: page(() => import('@/features/account/pages/TripsPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'root', title: 'Mes voyages' }, tab: 'trips' }),
      },
      {
        path: paths.favourites,
        lazy: page(() => import('@/features/account/pages/FavouritesPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'root', title: 'Favoris' }, tab: 'favourites' }),
      },
      {
        path: paths.profile,
        lazy: page(() => import('@/features/account/pages/ProfilePage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'root', title: 'Profil' }, tab: 'profile' }),
      },
      {
        path: paths.messages,
        lazy: page(() => import('@/features/account/pages/MessagesPage')),
        handle: shell({
          universe: VEH,
          center: 'pill',
          top: { kind: 'inner', title: 'Messages' },
          tab: 'profile',
          footer: false,
          parent: paths.profile,
        }),
      },
      {
        path: paths.reviews,
        lazy: page(() => import('@/features/account/pages/ReviewsPage')),
        handle: shell({
          universe: VEH,
          center: 'pill',
          top: { kind: 'inner', title: 'Mes avis' },
          tab: 'profile',
          parent: paths.profile,
        }),
      },

      /* ── Auth ── */
      {
        path: paths.login,
        lazy: page(() => import('@/features/auth/pages/LoginPage')),
        handle: shell({
          universe: VEH,
          center: 'none',
          top: { kind: 'inner', title: 'Connexion' },
          bottomNav: false,
          footer: false,
        }),
      },
      {
        path: paths.register,
        lazy: page(() => import('@/features/auth/pages/RegisterPage')),
        handle: shell({
          universe: VEH,
          center: 'none',
          top: { kind: 'inner', title: 'Inscription' },
          bottomNav: false,
          footer: false,
        }),
      },
      {
        path: paths.forgotPassword,
        lazy: page(() => import('@/features/auth/pages/ForgotPasswordPage')),
        handle: shell({
          universe: VEH,
          center: 'none',
          top: { kind: 'inner', title: 'Mot de passe' },
          bottomNav: false,
          footer: false,
          parent: paths.login,
        }),
      },
      {
        path: paths.resetPassword,
        lazy: page(() => import('@/features/auth/pages/ResetPasswordPage')),
        handle: shell({
          universe: VEH,
          center: 'none',
          top: { kind: 'inner', title: 'Mot de passe' },
          bottomNav: false,
          footer: false,
          parent: paths.login,
        }),
      },

      /* ── Partner ── */
      {
        path: paths.partner,
        lazy: page(() => import('@/features/partner/pages/PartnerPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Devenir partenaire' } }),
      },

      /* ── Experiences (behind the platform kill switch) ── */
      {
        element: <ActivitiesGuard />,
        children: [
          {
            path: paths.experiences,
            lazy: page(() => import('@/features/experiences/pages/ExperiencesPage')),
            handle: shell({
              universe: EXP,
              hero: true,
              center: 'switch',
              top: { kind: 'root', switch: true },
              tab: 'explore',
            }),
          },
          {
            path: '/activities/details/:id',
            lazy: page(() => import('@/features/experiences/pages/ExperienceDetailPage')),
            handle: shell({
              universe: EXP,
              center: 'switch',
              top: { kind: 'inner' },
              bottomNav: false,
              parent: paths.experiences,
            }),
          },
          {
            path: '/activities/:citySlug/:activitySlug/:id',
            lazy: page(() => import('@/features/experiences/pages/ExperienceDetailPage')),
            handle: shell({
              universe: EXP,
              center: 'switch',
              top: { kind: 'inner' },
              bottomNav: false,
              parent: paths.experiences,
            }),
          },
          {
            path: '/activities/checkout/:id',
            lazy: page(() => import('@/features/experiences/pages/ExperienceCheckoutPage')),
            handle: shell({
              universe: EXP,
              center: 'secure',
              top: { kind: 'inner', title: 'Paiement sécurisé' },
              bottomNav: false,
              footer: false,
            }),
          },
          {
            path: '/activities/booking-success/:id?',
            lazy: page(() => import('@/features/experiences/pages/ExperienceBookedPage')),
            handle: shell({
              universe: EXP,
              center: 'secure',
              top: { kind: 'inner', title: 'Expérience réservée' },
              parent: paths.experiences,
            }),
          },
          {
            path: '/activities/:categorySlug',
            lazy: page(() => import('@/features/experiences/pages/ExperiencesPage')),
            handle: shell({
              universe: EXP,
              hero: true,
              center: 'switch',
              top: { kind: 'root', switch: true },
              tab: 'explore',
            }),
          },
        ],
      },

      /* ── Content ── */
      {
        path: paths.about,
        lazy: page(() => import('@/features/content/pages/AboutPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'À propos' } }),
      },
      {
        path: paths.faq,
        lazy: page(() => import('@/features/content/pages/FaqPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Questions fréquentes' } }),
      },
      {
        path: paths.terms,
        lazy: page(() => import('@/features/content/pages/TermsPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Conditions générales' } }),
      },
      {
        path: paths.privacy,
        lazy: page(() => import('@/features/content/pages/PrivacyPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Confidentialité' } }),
      },
      {
        path: paths.contact,
        lazy: page(() => import('@/features/content/pages/ContactPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Assistance' } }),
      },
      {
        path: paths.blog,
        lazy: page(() => import('@/features/content/pages/BlogPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Journal' } }),
      },
      {
        path: '/blog/blog-details/:blogId',
        lazy: page(() => import('@/features/content/pages/BlogPostPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Article' }, parent: paths.blog }),
      },
      {
        path: '/pages/agency/:agencyName',
        lazy: page(() => import('@/features/agency/pages/AgencyPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Agence' } }),
      },
      {
        path: '*',
        lazy: page(() => import('@/features/content/pages/NotFoundPage')),
        handle: shell({ universe: VEH, center: 'pill', top: { kind: 'inner', title: 'Page introuvable' } }),
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
