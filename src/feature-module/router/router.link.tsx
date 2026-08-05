import React from "react";
import { Navigate } from "react-router";
import { all_routes } from "./all_routes";

import SignUp from "../authentication/signup";
import Login from "../authentication/login";
import ForgotPassword from "../authentication/forgotpassword";
import ResetPassword from "../authentication/resetpassword";
import ListingGrid from "../listings/listing-grid";
import ActivityGrid from "../activities/ActivityGrid";
import ActivityDetails from "../activities/ActivityDetails";
import ActivityBookingCheckout from "../activities/ActivityBookingCheckout";
import ActivityBookingSuccess from "../activities/ActivityBookingSuccess";
import Faq from "../pages/faq/faq";
import Gallerys from "../pages/gallery";
import BlogList from "../blog/bloglist";
import BlogGrid from "../blog/bloggrid";
import BlogDetails from "../blog/blogdetails";
import BookingCheckout from "../booking/booking-checkout";
import Booking from "../booking/booking";
import ListingDetailsRouter from "../listings/ListingDetailsRouter";
import Testimonials from "../pages/testimonial/testimonials";
import TermsCondition from "../pages/termscondition/termscondition";
import Maintenance from "../pages/maintenance/maintenance";
import Error404 from "../pages/errorpages/error404";
import Error500 from "../pages/errorpages/error500";
import Contact from "../contact/contact";
import UserSettings from "../user/settings/usersettings";
import UserDashboard from "../user/userdashboard";
import UserIntegration from "../user/userintegration";
import UserSecurity from "../user/settings/usersecurity";
import UserPreferences from "../user/settings/userpreferences";
import UserNotification from "../user/settings/usernotification";
import UserWishList from "../user/wishlist/userwishlist";
import UserBookingCancelled from "../user/userbookingcancelled";
import UserBookings from "../user/userbookings";
import UserBookingUpcoming from "../user/user-booking-upcoming";
import UserBookingComplete from "../user/user-booking-complete";
import { UserBookingInprogress } from "../user/user-booking-inprogress";
import UserPayment from "../user/userpayment";
import BookingAddon from "../booking/booking-addon";
import BookingDetail from "../booking/booking-detail";
import PaymentTest from "../booking/payment-test";
import BookingSuccess from "../booking/booking-success";
import HomeOne from "../home/home-one/home-one";
import HomeTwo from "../home/home-two/home-two";
import HomeThree from "../home/home-three/home-three";
import OurTeam from "../pages/ourteam/ourTeam";
import ComingSoon from "../pages/comingsoon/comingsoon";
import UserWallet from "../user/wallet/userwallet";
import AboutUs from "../pages/aboutus";
import BecamePartner from "../pages/bacamepartner";
import InvoiceDetails from "../booking/invoice";
import BookingCalendar from "../user/bookings-calendar";
import BookingCompleteCalendar from "../user/booking-complete-calendar";
import BookingCancelledCalendar from "../user/booking.cancelled-calendar";
import BookingInprogressCalendar from "../user/booking-inprogress-calendar";
import BookingUpcomingCalendar from "../user/booking-upcoming-calendar";
import ListingMap from "../listings/listing-map";
import Agency from "../agency/agency";
import UserProfile from "../user/user-profile/profile";
import ReservationsHistory from "../user/reservationsHistory";
// import BookingCalendar from "../user/bookings-calendar";

const routes = all_routes;

export const publicRoutes = [
  {
    path: routes.homeOne,
    element: <HomeOne />,
  },
  {
    path: routes.homeTwo,
    element: <HomeTwo />,
  },
  {
    path: routes.homeThree,
    element: <HomeThree />,
  },

  {
    path: "/",
    element: <Navigate to="/" />,
  },
  {
    path: "*",
    element: <Navigate to="/" />,
  },

  {
    path: routes.contactUs,
    element: <Contact />,
  },
  {
    path: routes.becamePartner,
    element: <BecamePartner />,
  },
    {
    path: "/user/user-profile/profile",
    element: <UserProfile />,
  },

      {
    path: routes.userreservations,
    element: <ReservationsHistory />,
  },
  
];


export const listingroutes = [
  // {
  //   path: routes.listingGrid,
  //   element: <ListingGrid />,
  // },
  {
    path: `${routes.listingGrid}/:categorySlug?`, // Accept categorySlug as an optional parameter
    element: <ListingGrid />,
  },
  {
    path: `${all_routes.listingDetails}/:id`,
    element: <ListingDetailsRouter />,
  },
  {
    path: routes.listingMap,
    element: <ListingMap />,
  },
];

// Activities vertical — grid uses main header (with search)
export const activityroutes = [
  {
    path: `${all_routes.activities}/:categorySlug?`,
    element: <ActivityGrid />,
  },
];

// Detail, checkout, and success all use Header2 (no search bar)
export const activityDetailRoute = {
  path: `${all_routes.activitiesDetails}/:id`,
  element: <ActivityDetails />,
};

// Descriptive canonical route. The legacy ID route above remains mounted for
// existing links and performs a client-side canonical replacement after lookup.
export const activityPublicDetailRoute = {
  path: `${all_routes.activities}/:citySlug/:activitySlug/:publicId`,
  element: <ActivityDetails />,
};

export const activityCheckoutRoutes = [
  {
    path: `${all_routes.activitiesCheckout}/:id`,
    element: <ActivityBookingCheckout />,
  },
  {
    path: `${all_routes.activitiesBookingSuccess}/:id?`,
    element: <ActivityBookingSuccess />,
  },
];

export const pageroutes = [
  {
    path: routes.aboutUs,
    element: <AboutUs />,
  },
 
  {
    path: 'agency/:agencyName',
    element: <Agency />,
  },
  {
    path: routes.faq,
    element: <Faq />,
  },
  
  {
    path: 'booking-checkout/:carId',
    element: <BookingCheckout />,
  },
  {
    path: 'booking-checkout/:carId',
    element: <Gallerys />,
  },
  {
    path: routes.booking,
    element: <Booking />,
  },
  {
    path: routes.invoiceDetails,
    element: <InvoiceDetails />,
  },
  {
    path: routes.ourTeam,
    element: <OurTeam />,
  },
  {
    path: routes.testimonial,
    element: <Testimonials />,
  },
  {
    path: routes.termsConditions,
    element: <TermsCondition />,
  },
  /* Privacy policy is NOT registered here on purpose: like terms-condition and
     the messages/avis pages, its design is Header2 (no search nav) + page +
     Footer, so it lives in the Header2PageLayout block in router.tsx. Leaving a
     duplicate entry here would make the layout depend on route-ranking order. */
  {
    path: routes.bookingAddon,
    element: <BookingAddon />,
  },
  {
    path: routes.bookingCheckout,
    element: <BookingCheckout />,
  },
  {
    path: 'booking-detail/:carId',
    element: <BookingDetail />,
  },
  {
    path: routes.paymentTest,
    element: <PaymentTest />,
  },
  {
    path: routes.bookingSuccess,
    element: <BookingSuccess />,
  },

];

export const blogroutes = [
  {
    path: routes.blogList,
    element: <BlogList />,
  },
  {
    path: routes.blogGrid,
    element: <BlogGrid />,
  },
  {
    path: `${all_routes.blogDetails}/:blogId`,  // Extending the base path with a parameter
    element: <BlogDetails />,
  },
 
];

// agency route 
export const agencyroutes = [
  {
    path: `${all_routes.agency}/:agencyName`,
    element: <Agency />,
  },
  // {
  //   path: `${all_routes.agency}`,
  //   element: <AgencyList />, // Or handle this in the Agency component
  // },
];

export const authenticationRoute = [
  {
    path: routes.register,
    element: <SignUp />,
  },
  {
    path: routes.login,
    element: <Login />,
  },
  {
    path: routes.forgotPassword,
    element: <ForgotPassword />,
  },
  {
    path: routes.resetPassword,
    element: <ResetPassword />,
  },
  {
    path: routes.error404,
    element: <Error404 />,
  },
  {
    path: routes.error500,
    element: <Error500 />,
  },
  {
    path: routes.maintenance,
    element: <Maintenance />,
  },
  {
    path: routes.comingSoon,
    element: <ComingSoon />,
  },
];

export const usermodule = [
  {
    path: routes.userDashboard,
    element: <UserDashboard />,
  },
  {
    path: routes.userSettings,
    element: <UserSettings />,
  },
  {
    path: routes.userIntegration,
    element: <UserIntegration />,
  },
  {
    path: routes.userSecurity,
    element: <UserSecurity />,
  },
  {
    path: routes.preference,
    element: <UserPreferences />,
  },
  {
    path: routes.notification,
    element: <UserNotification />,
  },
  {
    path: routes.userWallet,
    element: <UserWallet />,
  },
  {
    path: routes.userWishlist,
    element: <UserWishList />,
  },
  {
    path: routes.userPayment,
    element: <UserPayment />,
  },
  // NOTE: /user/user-messages and /user/user-reviews are deliberately NOT registered
  // here. Both render under Header2 (the header WITHOUT the search nav) + Footer,
  // with no breadcrumb and no dashboard menu, so neither can use `UserLayout` like
  // the rest of this table. Their <Route>s live in `router.tsx` — keep each
  // registered in exactly ONE of the two files: the messages page was unreachable
  // for weeks because it was in neither, and `publicRoutes`' `path: "*"` catch-all
  // turned that into a silent
  // redirect to the homepage rather than a 404. Guard:
  // `router/__tests__/userRoutes.test.tsx`.
  {
    path: routes.userBookingCancelled,
    element: <UserBookingCancelled />,
  },
  {
    path: routes.userBookingCancelled,
    element: <UserBookingCancelled />,
  },
  {
    path: routes.userBookings,
    element: <UserBookings />,
  },
  {
    path: routes.userBookingUpcoming,
    element: <UserBookingUpcoming />,
  },
  {
    path: routes.userBookingComplete,
    element: <UserBookingComplete />,
  },
  {
    path: routes.userBookingCancelled,
    element: <UserBookingCancelled />,
  },
  {
    path: routes.userBookingInprogress,
    element: <UserBookingInprogress />,
  },
  {
    path: routes.BookingCalendar,
    element: <BookingCalendar />,
  },
  {
    path: routes.BookingCompleteCalendar,
    element: <BookingCompleteCalendar />,
  },
  {
    path: routes.BookingCancelledCalendar,
    element: <BookingCancelledCalendar />,
  },
  {
    path: routes.BookingInprogressCalendar,
    element: <BookingInprogressCalendar />,
  },
  {
    path: routes.BookingUpcomingCalendar,
    element: <BookingUpcomingCalendar />,
  },
  // {
  //   path: routes.bookingCalendar,
  //   element: <BookingCalendar />,
  // },
];
