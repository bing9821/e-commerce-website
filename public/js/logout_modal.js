// ...existing code...
document.addEventListener('DOMContentLoaded', () => {
  try {
    // modal may be rendered directly or inside <logout-modal>
    const wrapper = document.querySelector('logout-modal');
    let modal = document.getElementById('logout-modal');
    if (!modal && wrapper) modal = wrapper.querySelector('#logout-modal');

    // move modal to top-level to avoid stacking-context issues
    if (modal && modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    const showModal = () => {
      const m = document.getElementById('logout-modal');
      if (!m) return;
      m.removeAttribute('hidden');
      m.setAttribute('aria-hidden', 'false');
      const conf = m.querySelector('#logout-confirm');
      conf && conf.focus();
    };

    const hideModal = () => {
      const m = document.getElementById('logout-modal');
      if (!m) return;
      m.setAttribute('hidden', '');
      m.setAttribute('aria-hidden', 'true');
      const link = document.querySelector('#logout-link');
      link && link.focus();
    };

    document.addEventListener('click', (e) => {
      if (!e || !e.target) return;

      // Debug: Log what element was clicked
      if (e.target.closest) {
        const logoutLink = e.target.closest('#logout-link');
        const checkoutBtn = e.target.closest('.checkout-btn');
        
        if (checkoutBtn) {
          console.log('Checkout button clicked - should NOT show modal');
          return; // Explicitly return to prevent modal from showing
        }
        
        if (logoutLink) {
          console.log('Logout link clicked - showing modal');
          e.preventDefault();
          showModal();
          return;
        }
      }

      if (e.target.closest && e.target.closest('#logout-confirm')) {
        window.location.href = '/logout';
        return;
      }

      if (e.target.closest && e.target.closest('#logout-cancel')) {
        console.log('Cancel button clicked');
        hideModal();
        return;
      }

      const m = document.getElementById('logout-modal');
      if (m && e.target === m) hideModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideModal();
    });
  } catch (err) {
    console.error('logout_modal init error:', err);
  }
});
// ...existing code...