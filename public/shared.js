(function(){
  /* Inject shared styles */
  var style = document.createElement('style');
  style.textContent = `
    /* Navigation Sidebar Drawer */
    .sb-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.68);backdrop-filter:blur(4px);z-index:85;opacity:0;pointer-events:none;transition:opacity .25s}
    .sb-backdrop.open{opacity:1;pointer-events:auto}
    .sidebar{position:fixed;top:0;left:0;height:100%;width:min(310px,86vw);z-index:90;background:#120e0a;border-right:1px solid var(--line,#3a2f1c);padding:calc(20px + env(safe-area-inset-top,0px)) 20px 24px;transform:translateX(-100%);visibility:hidden;transition:transform .28s ease,visibility .28s;display:flex;flex-direction:column;gap:14px;overflow-y:auto}
    .sidebar.open{transform:translateX(0);visibility:visible}
    .sb-head{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line,#3a2f1c);padding-bottom:14px}
    .sb-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--gold2,#f2cf7a);font:600 22px 'Cormorant Garamond',Georgia,serif}
    .sb-brand img{width:38px;height:38px;border-radius:50%;border:1px solid var(--gold,#d9a93f);object-fit:cover}
    .sb-close{background:none;border:1px solid var(--line,#3a2f1c);color:var(--ink,#f3e9d2);width:36px;height:36px;border-radius:50%;font-size:20px;cursor:pointer}
    .sb-group-title{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--muted,#b3a58a);margin:6px 0 4px 8px}
    .sb-links{display:flex;flex-direction:column;gap:4px}
    .sb-links a,.sb-links button{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:none;border:1px solid transparent;color:var(--ink,#f3e9d2);text-decoration:none;padding:11px 12px;border-radius:10px;font:500 15px Figtree,system-ui,sans-serif;cursor:pointer;transition:background .2s,border-color .2s,color .2s}
    .sb-links a:hover,.sb-links button:hover,.sb-links a.active{background:rgba(217,169,63,.12);border-color:rgba(217,169,63,.35);color:var(--gold2,#f2cf7a)}
    .sb-foot{margin-top:auto;padding-top:14px;border-top:1px solid var(--line,#3a2f1c);font-size:13px;color:var(--muted,#b3a58a)}

    /* Sidebar Toggle Trigger */
    .sb-toggle{display:inline-flex;align-items:center;gap:8px;background:rgba(21,17,12,.85);border:1px solid var(--line,#3a2f1c);color:var(--gold2,#f2cf7a);border-radius:10px;padding:8px 12px;font:600 14px Figtree,system-ui,sans-serif;cursor:pointer;transition:border-color .2s,background .2s}
    .sb-toggle:hover{border-color:var(--gold,#d9a93f);background:rgba(217,169,63,.12)}

    /* Floating Scroll Up / Down Controls (Every Page) */
    .scroll-stack{position:fixed;left:18px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:45;display:flex;flex-direction:column;gap:8px}
    .sc-btn{width:44px;height:44px;border-radius:50%;border:1px solid var(--gold,#d9a93f);background:rgba(21,17,12,.92);color:var(--gold2,#f2cf7a);display:grid;place-items:center;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.5);transition:transform .2s,background .2s,opacity .25s}
    .sc-btn:hover{transform:translateY(-2px);background:var(--gold,#d9a93f);color:#1a1204}
    .sc-btn.hidden{opacity:.35}

    /* Add to Home Screen Modal / Banner */
    .a2hs-modal{position:fixed;inset:0;z-index:100;background:rgba(0,0,0,.75);display:none;place-items:center;padding:16px}
    .a2hs-modal.open{display:grid}
    .a2hs-box{width:min(100%,420px);background:#15110c;border:1px solid var(--gold,#d9a93f);border-radius:14px;padding:24px;color:var(--ink,#f3e9d2);box-shadow:0 20px 60px rgba(0,0,0,.7)}
    .a2hs-box h3{margin:0 0 8px;font:600 26px 'Cormorant Garamond',Georgia,serif;color:var(--gold2,#f2cf7a)}
    .a2hs-box p,.a2hs-box li{color:var(--muted,#b3a58a);font-size:14px;line-height:1.5}
    .a2hs-box ol{padding-left:20px;margin:10px 0 18px}
    .a2hs-actions{display:flex;gap:10px;justify-content:flex-end}
  `;
  document.head.appendChild(style);

  /* Register Service Worker */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(function(){});
  }

  /* Build Sidebar HTML */
  var path = location.pathname.split('/').pop() || 'index.html';
  if (path === '') path = 'index.html';
  var backdrop = document.createElement('div');
  backdrop.className = 'sb-backdrop';
  backdrop.id = 'sbBackdrop';

  var aside = document.createElement('aside');
  aside.className = 'sidebar';
  aside.id = 'appSidebar';
  aside.setAttribute('aria-label', 'Website Pages Sidebar');
  aside.innerHTML = `
    <div class="sb-head">
      <a class="sb-brand" href="/index.html">
        <img src="/logo.jpg" alt="Haneef Perfumes">
        <span>Haneef Perfumes</span>
      </a>
      <button class="sb-close" id="sbClose" aria-label="Close sidebar">&times;</button>
    </div>

    <div class="sb-group-title">All Webpages</div>
    <nav class="sb-links">
      <a href="/index.html" class="${path === 'index.html' ? 'active' : ''}">🏠 Storefront &amp; Collections</a>
      <a href="/index.html#dashboard">📊 Store &amp; Scent Dashboard</a>
      <a href="/index.html#suggestions">✨ Scent Finder &amp; Suggestions</a>
      <a href="/about.html" class="${path === 'about.html' ? 'active' : ''}">🏺 Craft &amp; Heritage (About)</a>
      <a href="/login.html" class="${path === 'login.html' ? 'active' : ''}">📦 Delivery Details &amp; Profile</a>
    </nav>

    <div class="sb-group-title">Quick Actions</div>
    <div class="sb-links">
      <button type="button" id="sbInstallBtn">📲 Add Icon to Home Screen</button>
      <a href="https://wa.me/919845191351" target="_blank" rel="noopener">💬 Chat on WhatsApp</a>
      <a href="tel:+919845191351">📞 Call +91 98451 91351</a>
    </div>

    <div class="sb-foot">
      Haneef Perfumes &middot; Artisanal Attars, Oud &amp; Bakhoor
    </div>
  `;

  /* Floating Scroll Buttons (Top & Bottom) */
  var scrollStack = document.createElement('div');
  scrollStack.className = 'scroll-stack';
  scrollStack.setAttribute('aria-label', 'Page Scroll Controls');
  scrollStack.innerHTML = `
    <button type="button" class="sc-btn" id="scTop" title="Scroll to top" aria-label="Scroll to top">&#8593;</button>
    <button type="button" class="sc-btn" id="scBottom" title="Scroll to bottom" aria-label="Scroll to bottom">&#8595;</button>
  `;

  /* Add to Home Screen Modal */
  var a2hsModal = document.createElement('div');
  a2hsModal.className = 'a2hs-modal';
  a2hsModal.id = 'a2hsModal';
  a2hsModal.innerHTML = `
    <div class="a2hs-box" role="dialog" aria-modal="true" aria-labelledby="a2hsTitle">
      <h3 id="a2hsTitle">Add Haneef Perfumes to Home Screen</h3>
      <p id="a2hsDesc">Install our store icon on your phone or desktop for instant 1-tap ordering.</p>
      <ol id="a2hsSteps">
        <li><strong>Android (Chrome / Edge):</strong> Tap the <strong>&#8942;</strong> menu in the top-right corner and select <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
        <li><strong>iPhone / iPad (Safari):</strong> Tap the <strong>Share</strong> icon at the bottom of Safari and choose <strong>Add to Home Screen</strong>.</li>
        <li><strong>Desktop (Chrome / Edge):</strong> Click the install icon in the right side of the address bar.</li>
      </ol>
      <div class="a2hs-actions">
        <button type="button" class="btn ghost" id="a2hsClose" style="padding:8px 18px;font-size:14px">Close</button>
        <button type="button" class="btn" id="a2hsNativeBtn" style="display:none;padding:8px 18px;font-size:14px">Install Now</button>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  document.body.appendChild(aside);
  document.body.appendChild(scrollStack);
  document.body.appendChild(a2hsModal);

  /* Sidebar open/close wiring */
  function openSidebar(){ aside.classList.add('open'); backdrop.classList.add('open'); }
  function closeSidebar(){ aside.classList.remove('open'); backdrop.classList.remove('open'); }
  document.getElementById('sbClose').onclick = closeSidebar;
  backdrop.onclick = closeSidebar;
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') { closeSidebar(); a2hsModal.classList.remove('open'); } });
  window.openAppSidebar = openSidebar;

  /* Attach to any .sb-toggle buttons on the page */
  document.querySelectorAll('.sb-toggle').forEach(function(btn){ btn.onclick = openSidebar; });

  /* Scroll up / down logic */
  var scTop = document.getElementById('scTop');
  var scBottom = document.getElementById('scBottom');
  scTop.onclick = function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); };
  scBottom.onclick = function(){ window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); };
  function syncScrollButtons(){
    var y = window.scrollY || document.documentElement.scrollTop;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    scTop.classList.toggle('hidden', y < 80);
    scBottom.classList.toggle('hidden', max - y < 80);
  }
  window.addEventListener('scroll', syncScrollButtons, { passive: true });
  syncScrollButtons();

  /* Add to Home Screen (beforeinstallprompt + fallback instructions) */
  var deferredPrompt = null;
  var nativeBtn = document.getElementById('a2hsNativeBtn');
  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    deferredPrompt = e;
    nativeBtn.style.display = 'inline-block';
  });

  function triggerHomeScreen(){
    closeSidebar();
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function(){ deferredPrompt = null; nativeBtn.style.display = 'none'; });
    } else {
      a2hsModal.classList.add('open');
    }
  }
  window.triggerHomeScreen = triggerHomeScreen;
  document.getElementById('sbInstallBtn').onclick = triggerHomeScreen;
  document.getElementById('a2hsClose').onclick = function(){ a2hsModal.classList.remove('open'); };
  nativeBtn.onclick = function(){
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function(){ deferredPrompt = null; a2hsModal.classList.remove('open'); });
    }
  };
  document.querySelectorAll('.a2hs-trigger').forEach(function(el){ el.onclick = triggerHomeScreen; });
})();
