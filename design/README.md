# Design reference (validated mockup)

- `DESIGN-SPEC.md`: tokens, shell, primitives, pages, motion, and what not to copy from the mockup.
- `mockup/index.html`: the clickable mockup. CSS is the `<style>` block (lines 9–968); markup is the
  `<template id="dc-tpl">`; demo data and display logic are the `dc-logic` script (reference only, never ported).
- `mockup-template.compact.html`: the same template with every inline SVG replaced by `[i:<icon> <size>/<stroke>]`,
  where `<icon>` is the name in `src/design-system/components/Icon/icons.tsx`. Much easier to read.
- `screens/desktop/*.jpg` (1440 px, full page) and `screens/mobile/*.jpg` (390 × 844, plus `--full`).

## Reaching a state in the mockup

Serve it (`npx http-server design/mockup -p 8765`, or let `scripts/visual-compare.mjs` do it), open the
console and run `c = window.__dc` then:

| Screen | Command |
|---|---|
| 01 home | (default) |
| 02 vehicle search | `c.setState({open:'search'})` |
| 03 results | `c.go('results',{cat:'Toutes'})` |
| 04 results filters (mobile) | `c.go('results',{cat:'Toutes'}); c.setState({open:'filters'})` |
| 05 vehicle | `c.openV('clio')` |
| 06 checkout signed in | `c.openV('clio'); c.go('checkout')` |
| 07 checkout guest | `c.setState({authed:false}); c.openV('clio'); c.go('checkout')` |
| 08 confirmation pending | `c.openV('clio'); c.go('checkout'); c.doPay()` |
| 09 confirmation confirmed | `…; c.doPay(); c.setState({confirmed:true})` |
| 10 trips | `c.root('trips')` |
| 11 favourites | `c.root('favs')` |
| 12 profile | `c.root('profile')` |
| 13 messages thread | `c.go('messages',{thread:'support', read:['support']})` |
| 14 experiences | `c.root('exp')` |
| 15 experience search | `c.root('exp'); c.setState({open:'expSearch'})` |
| 16 experience detail | `c.root('exp'); c.openExp('agafay')` |
| 17 experience booked | `c.root('exp'); c.openExp('agafay'); c.renderVals().bookExp()` |
| 18 sign-in options | `c.setState({authed:false}); c.openAuth('login')` |
| 19 sign-in e-mail | `c.setState({authed:false}); c.openAuth('login','email')` |
| 20 sign-up e-mail | `c.setState({authed:false}); c.openAuth('register','email')` |
| 21 forgot password | `c.setState({authed:false}); c.openAuth('login'); c.setState({authMode:'forgot'})` |
| 22 partner | `c.go('partner')` |
| 23 trips guest | `c.setState({authed:false}); c.root('trips')` |
| 24 account menu | `c.setState({open:'acc'})` |

The mockup's clock is 23 Oct 2026; run the app with `VITE_FIXED_TODAY=2026-10-23` to get the same dates.
