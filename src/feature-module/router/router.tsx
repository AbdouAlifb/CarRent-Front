import React from "react";
import {
  authenticationRoute,
  blogroutes,
  listingroutes,
  pageroutes,
  publicRoutes,
  usermodule,
} from "./router.link";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import Header from "../common/header";
import Footer from "../common/footer";
import Progress from "../common/progressbar";
import Header2 from "../common/header2";
import BookingDetail from "../booking/booking-detail";
import BookingSuccess from "../booking/booking-success";
import ChatBubble from "../user/ChatBubble";
import TermsCondition from "../pages/termscondition/termscondition";
// import { all_routes } from "./all_routes";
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
  return (
    <>
   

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
        </Route>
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


    </>
  );
};
export default AllRoutes;
