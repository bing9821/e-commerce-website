// ⭐ MARKET BASKET ANALYSIS - COMPLETE CART PAGE LOGIC

let currentDiscounts = [];
let currentSuggestions = [];
let appliedDiscount = null;

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
  calculateCartTotal();
  
  loadProductSuggestions();
  
  analyzeMBADiscounts();
  
  // Check if we should scroll to unlock section after adding product
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('scrollToUnlock') === 'true') {
    setTimeout(() => {
      const discountsSection = document.getElementById('availableDiscounts');
      if (discountsSection) {
        discountsSection.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'center' 
        });
        
        // Highlight the pink box
        const mbaSection = discountsSection.closest('.mba-discounts-section');
        if (mbaSection) {
          mbaSection.style.animation = 'pulse-highlight 2s ease-in-out';
        }
        
        // Show notification
        showNotification('👇 Click "Apply This Deal" to unlock your discount!', 'success');
      }
      
      // Clean up URL
      window.history.replaceState({}, '', '/cart');
    }, 800);
  }
});

// ⭐ CLOSE RE-ADD SUGGESTION AND SHOW NORMAL SUGGESTIONS
function closeReaddSuggestion() {
  const readdBox = document.querySelector('.readd-suggestion-box');
  if (readdBox) {
    readdBox.style.display = 'none';
  }
  // Load normal product suggestions
  loadProductSuggestions();
}

// ⭐ LOAD PRODUCT SUGGESTIONS
async function loadProductSuggestions() {
  try {
    const response = await fetch('/api/cart/suggestions');
    const data = await response.json();
    
    if (data.success) {
      currentSuggestions = data.suggestions;
      displayProductSuggestions(data.suggestions, data.bestSuggestion);
    }
  } catch (error) {
    console.error('Suggestions error:', error);
    document.getElementById('productSuggestions').innerHTML = 
      '<p class="error">Failed to load suggestions</p>';
  }
}

// ⭐ DISPLAY PRODUCT SUGGESTIONS
function displayProductSuggestions(suggestions, bestSuggestion) {
  const container = document.getElementById('productSuggestions');
  
  if (suggestions.length === 0) {
    container.innerHTML = `
      <div class="no-suggestions">
        <i class="fas fa-lightbulb"></i>
        <p>No suggestions available right now</p>
        <small>Keep shopping to unlock combo deals!</small>
      </div>
    `;
    return;
  }
  
  let html = '<div class="suggestions-grid">';
  
  suggestions.forEach(suggestion => {
    const isBest = bestSuggestion && suggestion.ruleId === bestSuggestion.ruleId;
    const savings = suggestion.potentialSavings;
    
    html += `
      <div class="suggestion-card ${isBest ? 'best-suggestion' : ''}">
        ${isBest ? '<span class="best-suggestion-badge">🔥 BEST DEAL</span>' : ''}
        
        <div class="suggestion-image">
          <img src="${suggestion.suggestedProduct.image}" 
               alt="${suggestion.suggestedProduct.name}"
               onerror="this.src='/images/placeholder.jpg'">
        </div>
        
        <div class="suggestion-content">
          <h4>${suggestion.suggestedProduct.name}</h4>
          <p class="suggestion-price">RM${suggestion.suggestedProduct.price.toFixed(2)}</p>
          
          <div class="unlock-banner">
            <i class="fas fa-unlock-alt"></i>
            <strong>Unlock ${suggestion.discount.value}% OFF</strong>
          </div>
          
          <div class="suggestion-details">
            <div class="detail-row">
              <span>Current Total:</span>
              <span>RM${savings.currentSubtotal.toFixed(2)}</span>
            </div>
            <div class="detail-row">
              <span>After Adding:</span>
              <span>RM${savings.afterAddingProduct.toFixed(2)}</span>
            </div>
            <div class="detail-row highlight">
              <span>Your Discount:</span>
              <span class="savings-amount">-RM${savings.discountAmount.toFixed(2)}</span>
            </div>
            <div class="detail-row total">
              <span><strong>Final Total:</strong></span>
              <span><strong>RM${savings.finalTotal.toFixed(2)}</strong></span>
            </div>
          </div>
          
          <div class="suggestion-metrics">
            <span class="metric">
              <i class="fas fa-chart-line"></i>
              ${suggestion.metrics.confidence.toFixed(0)}% match
            </span>
            <span class="metric">
              <i class="fas fa-fire"></i>
              ${suggestion.metrics.lift.toFixed(1)}x popularity
            </span>
          </div>
          
          <a 
            class="add-suggestion-btn" 
            href="/products/${suggestion.suggestedProduct._id}"
          >
            <i class="fas fa-eye"></i> View & Add to Cart
          </a>
        </div>
      </div>
    `;
  });
  
  html += '</div>';
  container.innerHTML = html;
}

// ⭐ ADD SUGGESTED PRODUCT TO CART
async function addSuggestedProduct(productId, ruleId) {
  try {
    const btn = event.target;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Adding...';
    
    const response = await fetch('/api/cart/add-suggestion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, ruleId })
    });
    
    const data = await response.json();
    
    if (data.success) {
      if (data.discountUnlocked) {
        showNotification(`🎉 Product added! ${data.discount.name} unlocked!`, 'success');
        
        // Reload page with flag to scroll to unlock section
        setTimeout(() => {
          window.location.href = '/cart?scrollToUnlock=true';
        }, 1000);
      } else {
        showNotification('Product added to cart!', 'success');
        setTimeout(() => window.location.reload(), 1000);
      }
      
    } else {
      showNotification(data.message, 'error');
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-plus-circle"></i> Add to Cart & Unlock Deal';
    }
  } catch (error) {
    console.error('Add suggestion error:', error);
    showNotification('Failed to add product', 'error');
    event.target.disabled = false;
    event.target.innerHTML = '<i class="fas fa-plus-circle"></i> Add to Cart & Unlock Deal';
  }
}

// ⭐ ANALYZE CART FOR MBA DISCOUNTS
async function analyzeMBADiscounts() {
  try {
    const response = await fetch('/api/cart/analyze-discounts');
    const data = await response.json();
    
    if (data.success) {
      currentDiscounts = data.discounts;
      displayAvailableDiscounts(data.discounts, data.bestDiscount);
    }
  } catch (error) {
    console.error('MBA analysis error:', error);
    document.getElementById('availableDiscounts').innerHTML = 
      '<p class="error">Failed to load combo deals</p>';
  }
}

// ⭐ DISPLAY AVAILABLE DISCOUNTS
function displayAvailableDiscounts(discounts, bestDiscount) {
  const container = document.getElementById('availableDiscounts');
  
  if (discounts.length === 0) {
    container.innerHTML = `
      <div class="no-discounts">
        <i class="fas fa-info-circle"></i>
        <p>Add suggested products above to unlock combo deals!</p>
      </div>
    `;
    return;
  }
  
  let html = '';
  
  discounts.forEach(discount => {
    const isBest = bestDiscount && discount.ruleId === bestDiscount.ruleId;
    
    html += `
      <div class="discount-card ${isBest ? 'best-deal' : ''}" data-rule-id="${discount.ruleId}">
        ${isBest ? '<span class="best-badge">🏆 BEST DEAL</span>' : ''}
        
        <div class="discount-header">
          <h4>${discount.name}</h4>
          <span class="discount-value">${discount.discountValue}% OFF</span>
        </div>
        
        <p class="discount-description">${discount.description}</p>
        
        <div class="discount-metrics">
          <div class="metric">
            <span class="metric-label">Confidence:</span>
            <span class="metric-value">${discount.metrics.confidence.toFixed(1)}%</span>
          </div>
          <div class="metric">
            <span class="metric-label">Lift:</span>
            <span class="metric-value">${discount.metrics.lift.toFixed(2)}x</span>
          </div>
          <div class="metric">
            <span class="metric-label">Popularity:</span>
            <span class="metric-value">${discount.metrics.strength}</span>
          </div>
        </div>
        
        <div class="discount-savings">
          💰 You save: <strong>RM${discount.discountAmount.toFixed(2)}</strong>
        </div>
        
        <button 
          class="apply-discount-btn" 
          onclick="applyMBADiscount('${discount.ruleId}')"
        >
          <i class="fas fa-check-circle"></i> Apply This Deal
        </button>
        
        <div class="data-driven-badge">
          <i class="fas fa-chart-line"></i> Based on customer purchase patterns
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

// ⭐ APPLY MBA DISCOUNT
async function applyMBADiscount(ruleId) {
  try {
    const response = await fetch('/api/cart/apply-mba-discount', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ruleId: ruleId })
    });
    
    const data = await response.json();
    
    if (data.success) {
      appliedDiscount = data.discount;
      
      document.getElementById('mbaDiscountRow').style.display = 'flex';
      document.getElementById('mbaDiscountName').textContent = data.discount.name;
      document.getElementById('mbaDiscountAmount').textContent = 
        `-RM${data.discount.amount.toFixed(2)}`;
      
      calculateCartTotal();
      showNotification('🎉 Combo deal applied! Check your cart total above.', 'success');
      
      document.querySelectorAll('.discount-card').forEach(card => {
        card.classList.remove('applied');
      });
      event.target.closest('.discount-card').classList.add('applied');
      
      // Scroll back up to cart totals to show the discount
      setTimeout(() => {
        const cartTotals = document.querySelector('.cart-totals');
        if (cartTotals) {
          cartTotals.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
          
          // Highlight the discount row
          const discountRow = document.getElementById('mbaDiscountRow');
          if (discountRow) {
            discountRow.style.animation = 'pulse-highlight 2s ease-in-out';
          }
        }
      }, 500);
      
    } else {
      showNotification(data.message, 'error');
    }
  } catch (error) {
    console.error('Apply discount error:', error);
    showNotification('Failed to apply discount', 'error');
  }
}

// ⭐ CALCULATE CART TOTAL
function calculateCartTotal() {
  const items = document.querySelectorAll('.cart-item');
  let subtotal = 0;
  
  items.forEach(item => {
    const priceText = item.querySelector('.item-total').textContent;
    const price = parseFloat(priceText.replace('RM', ''));
    subtotal += price;
  });
  
  const mbaDiscount = appliedDiscount ? appliedDiscount.amount : 0;
  const total = subtotal - mbaDiscount;
  
  document.getElementById('subtotal').textContent = `RM${subtotal.toFixed(2)}`;
  document.getElementById('total').textContent = `RM${total.toFixed(2)}`;
}

// ⭐ SHOW NOTIFICATION
function showNotification(message, type) {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  
  let icon = 'exclamation-circle';
  if (type === 'success') icon = 'check-circle';
  else if (type === 'warning') icon = 'exclamation-triangle';
  
  notification.innerHTML = `
    <i class="fas fa-${icon}"></i>
    ${message}
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => notification.classList.add('show'), 100);
  setTimeout(() => {
    notification.classList.remove('show');
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}
