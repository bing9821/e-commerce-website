document.addEventListener('DOMContentLoaded', () => {
  const priceEl = document.getElementById('price-input');
  const discountEl = document.getElementById('discount-input');
  const finalEl = document.getElementById('final-price');

  if (!finalEl) return;

  function fmt(n) {
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(n); }
    catch (e) { return n.toFixed(2); }
  }

  function update() {
    const p = parseFloat(priceEl?.value || 0);
    const d = parseFloat(discountEl?.value || 0);
    const safeD = isFinite(d) ? d : 0;
    const final = Math.max(0, p * (1 - safeD / 100));
    finalEl.textContent = fmt(final);
  }

  // listen to input changes
  priceEl?.addEventListener('input', update);
  discountEl?.addEventListener('input', update);

  // initial update
  update();
});