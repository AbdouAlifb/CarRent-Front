# CarRent-Front — Client Storefront

## Stack
React 18 + TypeScript, React Router v6, Redux Toolkit, SCSS + Bootstrap 5 (CSS utility classes only — no Bootstrap JS components), Ant Design + PrimeReact (existing components, keep), Socket.IO client (chat), Leaflet/react-leaflet (maps), FullCalendar (availability view)

## API & Auth
`src/core/services/axiosInstance.ts` — JWT from localStorage, 401 → `authService.logout()` + redirect to login.

## Booking Flow
Search (city + dates) → Listings → Car Detail → `booking.tsx` → `booking-addon.tsx` → `booking-payment.tsx` → `invoice.tsx`

State shared across booking steps via `ReservationContext.tsx`.

## Key Features
- **Chat bubble**: `ChatBubble.tsx` + `useClientChat.ts` — Socket.IO to CRM microservice; guided chatbot flow before agent handoff
- **Multi-language**: `fr` / `en` via `LanguageContext` — translation files in `src/translations/`
- **Meta Pixel analytics**: `MetaPixelBoot.tsx` initialized in root
- **Maps**: Leaflet for agency location picker

## Feature Modules (`src/feature-module/`)
`home/`, `listings/`, `booking/`, `user/`, `agency/`, `authentication/`, `blog/`, `contact/`, `pages/`

## Styling Rules
- SCSS files in `src/style/scss/`
- Bootstrap utility classes (`d-flex`, `mb-3`, etc.) are fine
- Component-scoped `.css` files for component-specific styles
- **NO inline style objects** — unlike the dashboard, this project uses CSS/SCSS
- **NO Tailwind**

## French First
- Default locale: `fr-MA`
- All new UI strings must have a `fr` key in `src/translations/fr.json`
- English (`en.json`) is secondary; always add both
