/*
 * dc-runtime.js — minimal standalone runtime for the Route Vive mockup.
 *
 * The mockup was authored as a "DC" artboard: an HTML template with {{holes}},
 * <sc-if value="{{x}}"> / <sc-for list="{{xs}}" as="it"> blocks and camelCase event
 * attributes, driven by a `class Component extends DCLogic { renderVals() {…} }`.
 * This file renders that format in a plain browser so the reference can be opened
 * locally and screenshotted. It is a REFERENCE tool only — never ship it.
 *
 * Rendering: renderVals() → a fresh DOM tree → morphed into the live DOM (so CSS
 * animations and focus survive a state change, like a real virtual DOM would).
 */
(function () {
  'use strict';

  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) {
      const p = typeof patch === 'function' ? patch(this.state) : patch;
      this.state = Object.assign({}, this.state, p);
      if (this.__schedule) this.__schedule();
    }
  }
  window.DCLogic = DCLogic;

  const HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  const lookup = (scope, path) => {
    if (path === 'true') return true;
    if (path === 'false') return false;
    return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
  };
  const toText = (v) => (v == null || v === false ? '' : v === true ? 'true' : String(v));
  const EVENT_ATTR = /^on([a-z]+)$/;
  const SKIP_ATTR = new Set(['hint-placeholder-val', 'hint-placeholder-count']);

  function build(tplNodes, scope, out) {
    for (const n of tplNodes) {
      if (n.nodeType === 3) {
        const t = n.nodeValue;
        out.push(document.createTextNode(t.indexOf('{{') < 0 ? t : t.replace(HOLE, (_, p) => toText(lookup(scope, p)))));
        continue;
      }
      if (n.nodeType !== 1) continue;
      const tag = n.localName;
      if (tag === 'sc-if') {
        const m = /\{\{\s*([^}]*?)\s*\}\}/.exec(n.getAttribute('value') || '');
        if (m && lookup(scope, m[1])) build(n.childNodes, scope, out);
        continue;
      }
      if (tag === 'sc-for') {
        const m = /\{\{\s*([^}]*?)\s*\}\}/.exec(n.getAttribute('list') || '');
        const list = m ? lookup(scope, m[1]) : null;
        const alias = n.getAttribute('as');
        if (Array.isArray(list)) {
          for (const item of list) {
            const s2 = Object.create(scope);
            s2[alias] = item;
            build(n.childNodes, s2, out);
          }
        }
        continue;
      }
      const el = document.createElementNS(n.namespaceURI, n.localName);
      el.__events = {};
      for (const a of Array.from(n.attributes)) {
        if (SKIP_ATTR.has(a.name)) continue;
        const ev = EVENT_ATTR.exec(a.name);
        if (ev) {
          const m = /^\{\{\s*([^}]*?)\s*\}\}$/.exec(a.value.trim());
          const fn = m ? lookup(scope, m[1]) : null;
          if (typeof fn === 'function') el.__events[ev[1]] = fn;
          continue;
        }
        const v = a.value.indexOf('{{') < 0 ? a.value : a.value.replace(HOLE, (_, p) => toText(lookup(scope, p)));
        el.setAttribute(a.name, v);
      }
      const kids = [];
      build(n.childNodes, scope, kids);
      for (const k of kids) el.appendChild(k);
      out.push(el);
    }
    return out;
  }

  /* ── morph: patch the live DOM to match the freshly built tree ── */
  function bindEvents(live, events) {
    live.__handlers = events || {};
    if (!live.__bound) live.__bound = {};
    for (const type of Object.keys(live.__handlers)) {
      if (live.__bound[type]) continue;
      live.__bound[type] = true;
      live.addEventListener(type, (e) => {
        const h = live.__handlers && live.__handlers[type];
        if (h) h(e);
      });
    }
  }
  function same(a, b) {
    return a.nodeType === b.nodeType && (a.nodeType !== 1 || (a.namespaceURI === b.namespaceURI && a.localName === b.localName));
  }
  function morphChildren(live, next) {
    const lc = Array.from(live.childNodes);
    const nc = Array.from(next.childNodes || next);
    let i = 0;
    for (; i < nc.length; i++) {
      const n = nc[i];
      const l = lc[i];
      if (!l) { live.appendChild(adopt(n)); continue; }
      if (!same(l, n)) { live.replaceChild(adopt(n), l); continue; }
      if (n.nodeType === 3) { if (l.nodeValue !== n.nodeValue) l.nodeValue = n.nodeValue; continue; }
      morphElement(l, n);
    }
    for (let j = lc.length - 1; j >= i; j--) live.removeChild(lc[j]);
  }
  function adopt(n) {
    if (n.nodeType === 1) {
      bindEvents(n, n.__events);
      n.querySelectorAll('*').forEach((c) => bindEvents(c, c.__events));
    }
    return n;
  }
  function morphElement(l, n) {
    const keep = new Set();
    for (const a of Array.from(n.attributes)) {
      keep.add(a.name);
      if (l.getAttribute(a.name) !== a.value) l.setAttribute(a.name, a.value);
    }
    for (const a of Array.from(l.attributes)) if (!keep.has(a.name)) l.removeAttribute(a.name);
    bindEvents(l, n.__events);
    morphChildren(l, n);
  }

  function boot() {
    const tpl = document.getElementById('dc-tpl');
    const src = document.getElementById('dc-logic');
    const root = document.getElementById('dc-root');
    if (!tpl || !src || !root) return;
    const Component = new Function('DCLogic', src.textContent + '\n;return Component;')(DCLogic);
    const comp = new Component({});
    window.__dc = comp;
    let queued = false;
    const render = () => {
      queued = false;
      const vals = comp.renderVals();
      const nodes = build(tpl.content.childNodes, vals, []);
      morphChildren(root, nodes);
    };
    comp.__schedule = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
    window.__dcRender = render;
    render();
    if (typeof comp.componentDidMount === 'function') comp.componentDidMount();
    window.addEventListener('beforeunload', () => { if (typeof comp.componentWillUnmount === 'function') comp.componentWillUnmount(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
