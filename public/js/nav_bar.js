class SiteNav extends HTMLElement {
  async connectedCallback() {
    // If HBS already rendered the nav partial inside <site-nav>, initialize it directly.
    if (this.innerHTML && this.innerHTML.trim().length > 0) {
      try {
        this.initNav();
        return;
      } catch (err) {
        console.warn('initNav failed on existing markup, will attempt fetch fallback', err);
        // fall through to fetch if initialization fails
      }
    }

    // Fallback: try to fetch a static nav fragment from public root if no markup present
    const src = this.getAttribute('data-src') || '/nav.html';
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
      const html = await res.text();
      // inject markup
      this.innerHTML = html;

      // ensure Font Awesome stylesheet is available (load once into document head)
      try {
        const faDetector = () => {
          const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
          return links.some(l => l.href && (l.href.includes('font-awesome') || l.href.includes('fontawesome') || l.href.includes('all.min.css')));
        };
        if (!faDetector()) {
          const faHref = 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/7.0.1/css/all.min.css';
          const link = document.createElement('link');
          link.rel = 'stylesheet';
          link.href = faHref;
          link.crossOrigin = 'anonymous';
          document.head.appendChild(link);
        }
      } catch (err) {
        // non-fatal; if injection fails, icons may not load but nav still works
        console.warn('Could not inject Font Awesome stylesheet:', err);
      }

      // initialization: wire toggle and active link highlights
      this.initNav();
    } catch (err) {
      console.error('Failed to load nav:', err);
      this.innerHTML = '<nav class="site-nav-fallback"><a href="/">Home</a></nav>';
    }
  }

  initNav() {
    const nav = this.querySelector('.site-nav');
    if (!nav) return;

    // hamburger toggle: open the left sidebar (user menu)
    const btn = nav.querySelector('.nav-toggle');
    const sidebar = nav.querySelector('#user-sidebar');
    const backdrop = document.querySelector('.sidebar-backdrop');
    if (btn && sidebar) {
      const setSidebarState = (open) => {
        btn.setAttribute('aria-expanded', String(Boolean(open)));
        sidebar.classList.toggle('open', Boolean(open));
        sidebar.setAttribute('aria-hidden', String(!open));
        if (backdrop) {
          backdrop.hidden = !open;
          backdrop.classList.toggle('visible', Boolean(open));
        }
      };

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !sidebar.classList.contains('open');
        setSidebarState(open);
      });

      // clicking the backdrop should close the sidebar
      if (backdrop) backdrop.addEventListener('click', () => setSidebarState(false));
    }

    // active link - mark current page
    const links = Array.from(nav.querySelectorAll('a[href]'));
    const current = location.pathname.split('/').pop() || '';
    links.forEach(a => {
      const href = a.getAttribute('href').split('/').pop();
      if (href === current || (href === '' && current === '')) a.classList.add('active');
    });

    // load and display saved user profile (from localStorage)
    const profilePic = nav.querySelector('.profile-pic');
    const profileName = nav.querySelector('.profile-name');
    const loadProfile = () => {
      try {
        const raw = localStorage.getItem('userProfile');
        if (!raw) return;
        const data = JSON.parse(raw);
        if (data && profileName) profileName.textContent = data.name || 'Guest';
        if (data && profilePic && data.image) profilePic.src = data.image;
      } catch (err) {
        console.warn('Failed to load userProfile from localStorage', err);
      }
    };
    loadProfile();

    // update profile if it changes in another tab/window
    window.addEventListener('storage', (e) => {
      if (e.key === 'userProfile') loadProfile();
    });

    // update cart count badge
    const updateCartCount = async () => {
      try {
        const badge = nav.querySelector('#cart-count');
        if (!badge) return;
        
        const response = await fetch('/api/cart/count', { credentials: 'same-origin' });
        if (response.ok) {
          const data = await response.json();
          const count = data.count || 0;
          badge.textContent = count;
          badge.setAttribute('data-count', count);
        }
      } catch (err) {
        console.warn('Failed to fetch cart count:', err);
      }
    };
    
    // update cart count on page load
    updateCartCount();
    
    // listen for cart update events
    window.addEventListener('cartUpdated', updateCartCount);

    // optional: keep submenu accessible on focus/hover
    nav.querySelectorAll('.has-sub').forEach(item => {
      const submenu = item.querySelector('.sub-menu');
      const toggle = item.querySelector(':scope > a');

      // show on hover (desktop)
      item.addEventListener('mouseenter', () => {
        submenu && submenu.classList.add('visible');
      });
      item.addEventListener('mouseleave', () => {
        submenu && submenu.classList.remove('visible');
      });

      // keyboard focus shows submenu
      if (toggle) toggle.addEventListener('focus', () => submenu && submenu.classList.add('visible'));

      // prevent navigation on click and toggle submenu instead
      if (toggle) {
        toggle.addEventListener('click', (e) => {
          // allow modifier-click (open in new tab/window)
          if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          const isOpen = submenu && (submenu.classList.contains('open') || submenu.classList.contains('visible'));
          if (submenu) {
            submenu.classList.toggle('open');
            submenu.classList.toggle('visible', !isOpen);
            // update aria attributes
            submenu.setAttribute('aria-hidden', String(isOpen));
            toggle.setAttribute('aria-expanded', String(!isOpen));
          }
        });
      }

      // simple blur handling: hide after a short delay when focus leaves
      item.querySelectorAll('a').forEach(link => link.addEventListener('blur', () => {
        setTimeout(() => {
          // only remove visible/open if focus truly left the submenu
          const active = document.activeElement;
          if (!item.contains(active)) {
            submenu && submenu.classList.remove('visible');
            submenu && submenu.classList.remove('open');
            submenu && submenu.setAttribute('aria-hidden', 'true');
            toggle && toggle.setAttribute('aria-expanded', 'false');
          }
        }, 150);
      }));
    });

    // close any open submenu on outside click or Escape
    document.addEventListener('click', (e) => {
      nav.querySelectorAll('.has-sub').forEach(item => {
        if (!item.contains(e.target)) {
          const submenu = item.querySelector('.sub-menu');
          const toggle = item.querySelector(':scope > a');
          if (submenu) {
            submenu.classList.remove('open');
            submenu.classList.remove('visible');
            submenu.setAttribute('aria-hidden', 'true');
          }
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
        }
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        nav.querySelectorAll('.has-sub').forEach(item => {
          const submenu = item.querySelector('.sub-menu');
          const toggle = item.querySelector(':scope > a');
          if (submenu) {
            submenu.classList.remove('open');
            submenu.classList.remove('visible');
            submenu.setAttribute('aria-hidden', 'true');
          }
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
        });
        // close sidebar if open
        const sidebarEl = nav.querySelector('#user-sidebar');
        const backdropEl = document.querySelector('.sidebar-backdrop');
        if (sidebarEl && sidebarEl.classList.contains('open')) {
          sidebarEl.classList.remove('open');
          sidebarEl.setAttribute('aria-hidden', 'true');
          if (backdropEl) { backdropEl.hidden = true; backdropEl.classList.remove('visible'); }
          const toggleBtn = nav.querySelector('.nav-toggle');
          if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
        }
      }
    });
  }
}

customElements.define('site-nav', SiteNav);