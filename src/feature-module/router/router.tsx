import React from "react";
import {
  authenticationRoute,
  blogroutes,
  listingroutes,
  activityroutes,
  activityDetailRoute,
  activityPublicDetailRoute,
  activityCheckoutRoutes,
  pageroutes,
  publicRoutes,
  usermodule,
} from "./router.link";
import UserWishList from "../user/wishlist/userwishlist";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import Header from "../common/header";
import Footer from "../common/footer";
import Progress from "../common/progressbar";
import Header2 from "../common/header2";
import HeaderActivities from "../common/HeaderActivities";
import BookingDetail from "../booking/booking-detail";
import BookingSuccess from "../booking/booking-success";
import ChatBubble from "../user/ChatBubble";
import UserMessages from "../user/usermessages";
import UserReview from "../user/userreview";
import { ChatInboxProvider } from "../user/contexts/ChatInboxContext";
import TermsCondition from "../pages/termscondition/termscondition";
import PrivacyPolicy from "../pages/privacypolicy/privacypolicy";
import ActivityMiniFooter from "../activities/ActivityMiniFooter";
import { ACTIVITIES_ENABLED } from "../../core/featureFlags";
import { all_routes } from "./all_routes";
// import { agencyroutes } from "./agencyroutes";  
const AllRoutes = () => {
  // const routes =all_routes
  const HeaderLayout = () => (
    <>
      <Outlet />
      <Progress />
    </>
  );

  const PageLayout = () => (
    <>
      <Header />
      <Outlet />
      <Progress />
      <Footer />
    </>
  );
  const UserLayout = () => (
    <>
      <Header />
      <Outlet />
      <Progress />
      <Footer />
    </>
  );
 const BookingDetailLayout = () => (
   <>
     <Header2 />
     <Outlet />
     <Progress />
     <Footer />
  </>
 );
  const Header2PageLayout = () => (
    <>
      <Header2 />
      <Outlet />
      <Progress />
      <Footer />
    </>
  );
  const ActivityDetailLayout = () => (
    <>
      <Header2 />
      <Outlet />
      <Progress />
      <ActivityMiniFooter />
    </>
  );
  const ActivityLayout = () => (
    <>
      <HeaderActivities />
      <Outlet />
      <Progress />
      <Footer />
    </>
  );
  return (
    // The inbox provider wraps the router, not just the bubble: the messages page,
    // the reservation cards and the booking-success CTA all read the same thread
    // list and the same unread counters, and they must share one socket.
    <ChatInboxProvider>
      <ChatBubble />
      <Routes>
        <Route path="/" element={<HeaderLayout />}>
        {publicRoutes.map((route, idx) => (
          <Route path={route.path} element={route.element} key={idx} />
        ))}
      </Route>
          <Route element={<BookingDetailLayout />}>
      <Route path="/pages/booking-detail/:carId" element={<BookingDetail />} />
      <Route path="/pages/booking-success"       element={<BookingSuccess />} />
    </Route>
        <Route element={<Header2PageLayout />}>
          <Route path="/pages/terms-condition" element={<TermsCondition />} />
          {/* Privacy policy shares the terms page's design (hero + sticky TOC),
              so it shares its chrome: Header2 has no search nav. It is
              registered here ONLY — see the note left in router.link.tsx. */}
          <Route path={all_routes.privacyPolicy} element={<PrivacyPolicy />} />
          <Route path="/user/user-wishlist" element={<UserWishList />} />
          {/* Messages and Avis sit here rather than in `usermodule` on purpose: both
              designs are Header2 (no search nav) + the page + Footer, with no
              breadcrumb and no dashboard menu, which `UserLayout` would both add.
              Each must stay registered in exactly one route table — see the note
              left in their place in router.link.tsx. */}
          <Route path={all_routes.userMessages} element={<UserMessages />} />
          <Route path={all_routes.userReviews} element={<UserReview />} />
        </Route>
        {/* Activities vertical — registered only when the flag is ON.
            When OFF, the catch-all below sends every /activities/* URL home. */}
        {ACTIVITIES_ENABLED && (
          <Route element={<ActivityDetailLayout />}>
            <Route path={activityPublicDetailRoute.path} element={activityPublicDetailRoute.element} />
            <Route path={activityDetailRoute.path} element={activityDetailRoute.element} />
            {activityCheckoutRoutes.map((route, idx) => (
              <Route path={route.path} element={route.element} key={idx} />
            ))}
          </Route>
        )}
        <Route path={"/pages"} element={<PageLayout />}>
          {pageroutes.map((route, idx) => (
            <Route path={route.path} element={route.element} key={idx} />
          ))}
        </Route>
        <Route path={"/blog"} element={<PageLayout />}>
          {blogroutes.map((route, idx) => (
            <Route path={route.path} element={route.element} key={idx} />
          ))}
        </Route>
        <Route path={"/listings"} element={<PageLayout />}>
          {listingroutes.map((route, idx) => (
            <Route path={route.path} element={route.element} key={idx} />
          ))}
        </Route>
        {ACTIVITIES_ENABLED ? (
          <Route path={"/activities"} element={<ActivityLayout />}>
            {activityroutes.map((route, idx) => (
              <Route path={route.path} element={route.element} key={idx} />
            ))}
          </Route>
        ) : (
          <Route path="/activities/*" element={<Navigate to="/" replace />} />
        )}
        <Route path={"/user"} element={<UserLayout />}>
          {usermodule.map((route, idx) => (
            <Route path={route.path} element={route.element} key={idx} />
          ))}
        </Route>
        <Route path={"/"}>
          {authenticationRoute.map((route, idx) => (
            <Route path={route.path} element={route.element} key={idx} />
          ))}
        </Route>
        <Route path="/sitemap.xml" element={<Navigate to="/sitemap.xml" replace />} />
        <Route path="/robots.txt" element={<Navigate to="/robots.txt" replace />} />
          
      </Routes>
    </ChatInboxProvider>
  );
};
export default AllRoutes;
