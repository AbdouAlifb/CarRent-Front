import React from "react";
import ReactDOM from "react-dom/client";
import '../node_modules/bootstrap/dist/css/bootstrap.min.css';
import '../node_modules/bootstrap/dist/js/bootstrap.bundle.js';
import { BrowserRouter } from 'react-router-dom';
import Feature from './feature-module/feature';
import 'aos/dist/aos.css';
// all.min.css already contains every class in fontawesome.min.css (2518 vs 2000,
// none unique to the latter) plus the 10 @font-face declarations it lacks, so
// importing both shipped ~78 KB of duplicate CSS.
import '../src/style/icons/fontawesome/css/all.min.css';
import { Provider } from 'react-redux';
import store from './core/data/redux/store';
import '../src/style/icons/feather/css/iconfont.css'
import '../src/style/scss/main.scss'
import './../src/index.css'
import '../src/style/icons/boxicons/css/boxicons.min.css'
import { base_path } from "./environment";
import { AuthProvider } from './core/context/AuthContext';
import ScrollToTop from './ScrollToTop';
import { ReservationProvider } from './feature-module/booking/ReservationContext';
import { LanguageProvider } from "./core/context/LanguageContext";
import { CurrencyProvider } from './core/context/CurrencyContext';
import {GoogleOAuthProvider} from '@react-oauth/google';
import MetaPixelBoot from './MetaPixelBoot';
const rootElement = document.getElementById('root');

if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <Provider store={store} >
       <GoogleOAuthProvider
  clientId={
    process.env.REACT_APP_GOOGLE_CLIENT_ID ||
    '1087814308609-gub58uu6ejlvots8qi4kig9067ja09nf.apps.googleusercontent.com'
    
  }
>

      <AuthProvider>
      <LanguageProvider>
      <CurrencyProvider>
          <ReservationProvider>
            <BrowserRouter basename={base_path}>
              <MetaPixelBoot />
            <ScrollToTop>
                <Feature />
              </ScrollToTop>
            </BrowserRouter>
          </ReservationProvider>
      </CurrencyProvider>
          </LanguageProvider>
        </AuthProvider>
        </GoogleOAuthProvider>
      </Provider>
    </React.StrictMode>
  );
} else {
  console.error("Element with id 'root' not found.");
}
