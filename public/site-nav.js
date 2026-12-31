// The top bar on every page: beaker and name go home, plus a link to each project. Edit it here and every page changes.
// Use: <script src="/site-nav.js"></script> in the head, then <site-nav> first in the body.
//   cta="Join the list" href="#join"   changes the bright button (LinkedIn by default)
//   over                               floats on top, for pages that already leave room for it
// It draws itself apart from the page's own styles, so no page can break it.
(() => {
  const BASE = 'https://blakelearninglabs.com';
  const LINKS = [
    ['Home', '/'],
    ['AI Role-Play', '/role-play'],
    ['Second Brain', '/second-brain'],
    ['Brainy Lab', 'https://brainylabkids.com'],
    ['Chat Vault', '/chat-scraper'],
    ['Parent Class', '/parents/'],
  ];
  const CSS = `
:host{display:block;position:sticky;top:0;left:0;right:0;z-index:40;font:500 14px/1 "Segoe UI Variable Text",Inter,system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:0;text-align:left}
:host([over]){position:fixed}
*{box-sizing:border-box}
nav{height:64px;display:flex;align-items:center;gap:6px;padding:0 clamp(16px,3vw,48px);background:rgba(5,6,11,.82);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid rgba(255,255,255,.08)}
a,button{font:inherit;color:#b4bcd4;text-decoration:none;white-space:nowrap;cursor:pointer}
.home{display:flex;align-items:center;gap:10px;min-height:48px;margin-right:auto;color:#fff;font-size:16px;font-weight:650;letter-spacing:-.01em}
.home img{height:38px;width:auto;filter:drop-shadow(0 0 9px rgba(120,130,255,.6));transition:transform .25s}
.home:hover img{transform:rotate(-8deg) scale(1.06)}
.links{display:flex;align-items:center;gap:2px}
.links a{display:flex;align-items:center;min-height:44px;padding:0 12px;border-radius:10px;transition:color .15s}
.links a:hover{color:#fff}
.links a[aria-current]{color:#fff;box-shadow:inset 0 -2px #8f9bff;border-radius:0}
.cta{display:inline-flex;align-items:center;min-height:42px;padding:0 18px;margin-left:10px;border-radius:99px;background:#fff;color:#07080f;font-weight:600;transition:box-shadow .2s}
.cta:hover{box-shadow:0 0 0 4px rgba(255,255,255,.16)}
.menu{display:none;align-items:center;min-height:44px;padding:0 16px;margin-left:6px;border:1px solid rgba(255,255,255,.22);border-radius:99px;background:none;color:#fff}
.in{display:none!important}
:focus-visible{outline:2px solid #6fe3ff;outline-offset:2px}
@media(max-width:1080px){
  .menu{display:inline-flex}
  .links{display:none;position:absolute;top:64px;left:0;right:0;flex-direction:column;align-items:stretch;padding:8px clamp(16px,3vw,48px) 18px;background:#090b14;border-bottom:1px solid rgba(255,255,255,.12);box-shadow:0 30px 60px #000a}
  .open .links{display:flex}
  .links a{min-height:50px;padding:0 4px;font-size:17px;border-bottom:1px solid rgba(255,255,255,.07)}
  .links a[aria-current]{box-shadow:none;color:#8fdcff}
}
@media(max-width:560px){.out{display:none}.links .in{display:flex!important;color:#fff;font-weight:650;border:0}}
@media print{:host{display:none!important}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}`;

  customElements.define('site-nav', class extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: 'open' });
      const make = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
      const here = location.pathname.replace(/(index)?\.html$/, '').replace(/(.)\/$/, '$1');
      const to = (path) => (path.startsWith('/') ? BASE + path : path);

      const home = make('a', { className: 'home', href: to('/') }, make('img', { src: 'flask.png', alt: '' }), 'Blake Learning Labs');
      const links = make('div', { className: 'links', id: 'links' });
      for (const [name, path] of LINKS) {
        const a = make('a', { href: to(path) }, name);
        if (name === 'Second Brain') a.setAttribute('aria-current', 'page');
        links.append(a);
      }
      const label = this.getAttribute('cta') || 'Connect on LinkedIn';
      const href = this.getAttribute('href') || 'https://www.linkedin.com/in/danielblake-trainer/';
      links.append(make('a', { className: 'in', href }, label)); // phones: the button moves into the menu
      const menu = make('button', { className: 'menu', type: 'button' }, 'Menu');
      menu.setAttribute('aria-controls', 'links');
      const nav = make('nav', {}, home, links, make('a', { className: 'cta out', href }, label), menu);
      nav.setAttribute('aria-label', 'Site');

      const open = (yes) => { nav.classList.toggle('open', yes); menu.setAttribute('aria-expanded', yes); menu.textContent = yes ? 'Close' : 'Menu'; };
      open(false);
      menu.onclick = () => open(!nav.classList.contains('open'));
      links.onclick = () => open(false);
      document.addEventListener('click', (e) => { if (!e.composedPath().includes(this)) open(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
      root.append(make('style', { textContent: CSS }), nav);
    }
  });
})();
