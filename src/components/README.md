# Shared composites

Cross-feature components built from the design system and the domain types:

- `cards/VehicleCard` (`.vc`) and `cards/ExperienceCard` (`.ec`)
- `favourites/FavouriteButton` (+ `useFavouriteToggle`): heart toggle; guests go to sign-in
- `payment/PaymentSheet` (+ `usePaymentFlow`): the Stripe card step of a reservation (vehicle checkout, cart
  resume, experiences): state machine, PaymentElement sheet, finalize, Purchase pixel, leave guard

- `showcase/HeroShowcase`: the rotating hero card of the vehicles and experiences heroes (Decision 106)

Feature-specific components stay in their feature folder.
