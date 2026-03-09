// File: public/js/product_catalog.js (Final Version)

// This function will be called when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
  const buttons = document.querySelectorAll('.filter-btn');
  const cards = Array.from(document.querySelectorAll('.product-card'));
  const searchInput = document.getElementById('search-input');
  const sortSelect = document.getElementById('sort');
  const grid = document.getElementById('product-grid');

  function applyFilters() {
    const activeBtn = document.querySelector('.filter-btn.active');
    const filter = activeBtn ? activeBtn.dataset.filter : 'all';
    const query = (searchInput?.value || '').trim().toLowerCase();

    let visibleCards = cards.filter(card => {
      const category = card.dataset.category || '';
      const name = (card.querySelector('.product-name')?.textContent || '').toLowerCase();
      const categoryMatch = filter === 'all' || category === filter;
      const searchMatch = !query || name.includes(query) || category.includes(query);
      return categoryMatch && searchMatch;
    });

    if (sortSelect && sortSelect.value !== 'default') {
      const sortValue = sortSelect.value;
      
      visibleCards.sort((a, b) => {
        if (sortValue.startsWith('price-')) {
          // Sort by price
          const priceA = parseFloat((a.querySelector('.discounted-price, .current-price')?.textContent || '0').replace(/[^0-9.-]+/g, '')) || 0;
          const priceB = parseFloat((b.querySelector('.discounted-price, .current-price')?.textContent || '0').replace(/[^0-9.-]+/g, '')) || 0;
          return sortValue === 'price-asc' ? priceA - priceB : priceB - priceA;
        } else if (sortValue.startsWith('rating-')) {
          // Sort by rating
          const ratingA = (a.querySelector('.product-rating')?.querySelectorAll('.fa-solid.fa-star').length || 0);
          const ratingB = (b.querySelector('.product-rating')?.querySelectorAll('.fa-solid.fa-star').length || 0);
          return sortValue === 'rating-asc' ? ratingA - ratingB : ratingB - ratingA;
        }
        return 0;
      });
    }

    // Hide all cards first
    cards.forEach(card => card.style.display = 'none');

    // Append sorted and filtered cards back to the grid to reorder them
    visibleCards.forEach(card => {
      card.style.display = ''; // Make it visible
      grid.appendChild(card); // Append to the end, creating the new order
    });
  }

  // Event Listeners
  buttons.forEach(btn => btn.addEventListener('click', () => {
    buttons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    applyFilters();
  }));

  searchInput?.addEventListener('input', applyFilters);
  sortSelect?.addEventListener('change', applyFilters);

  // Initial application of filters on page load
  applyFilters();

  // delete product: call API then remove card from DOM
  async function deleteProductHandler(productId) {
    if (!confirm('Delete this product?')) return;
    try {
      const res = await fetch(`/products/delete/${productId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      // remove card element
      const card = document.querySelector(`.product-card[data-id="${productId}"]`);
      if (card) card.remove();
      alert('Product deleted');
    } catch (err) {
      console.error(err);
      alert('Failed to delete product.');
    }
  }

  // add to cart handler
  async function addToCartHandler(productId, price, hasVariants) {
    try {
      // If product has variants, redirect to detail page instead
      if (hasVariants) {
        window.location.href = `/products/${productId}`;
        return;
      }
      
      const cartData = { productId, qty: 1 };
      
      // Include price if available (includes discount for bundles)
      if (price) {
        cartData.price = price;
      }
      
      const res = await fetch('/api/cart/add', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cartData)
      });
      if (!res.ok) throw new Error('Add to cart failed');
      
      const data = await res.json();
      
      // Update cart count in navbar
      window.dispatchEvent(new CustomEvent('cartUpdated'));
      
      // Show appropriate message
      if (data.discountApplied && data.discount) {
        alert(`🎉 Added to cart!\n${data.discount.name} applied! You saved RM${data.discount.amount.toFixed(2)}!`);
      } else {
        alert('Added to cart');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to add to cart.');
    }
  }

  // wire up buttons (delegation)
  document.addEventListener('click', (e) => {
    const dBtn = e.target.closest('.btn-delete');
    if (dBtn) { deleteProductHandler(dBtn.dataset.id); return; }

    // ⭐ FIX: Updated class selector to match the actual button class
    const addBtn = e.target.closest('.add-to-cart-btn');
    if (addBtn) { 
      const productId = addBtn.dataset.productId || addBtn.dataset.id;
      const price = addBtn.dataset.price; // Get price (includes discount)
      const hasVariants = addBtn.dataset.hasVariants === 'true'; // Check if product has variants
      addToCartHandler(productId, price, hasVariants); 
      return; 
    }
  });
});

// global stubs
function addToCart(productId) {
  console.log('Adding product to cart:', productId);
  alert(`Product ${productId} added to cart!`);
}

function deleteProduct(productId) {
  if (confirm('Are you sure you want to delete this product?')) {
    console.log('Deleting product:', productId);
    alert(`Product ${productId} would be deleted.`);
  }
}
