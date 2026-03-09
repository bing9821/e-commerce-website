function initRatingStars(){
  const container = document.getElementById('rating-stars');
  const input = document.getElementById('rating-input'); // matches your template
  if (!container || !input) return;
  const stars = Array.from(container.querySelectorAll('.star'));
  const initial = Number(container.dataset.value) || 0;

  function paint(v){
    stars.forEach(s => {
      const val = Number(s.dataset.value);
      s.classList.toggle('active', val <= v);
      s.textContent = val <= v ? '★' : '☆';
    });
    input.value = v;
  }

  stars.forEach(s => {
    s.addEventListener('click', () => paint(Number(s.dataset.value)));
    s.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); paint(Number(s.dataset.value)); }
    });
  });

  paint(initial);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initRatingStars);
} else {
  initRatingStars();
}