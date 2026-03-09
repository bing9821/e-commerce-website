// ⭐ FIXED: Calculate initial subtotal correctly (BULLETPROOF VERSION)
function calculateSubtotal() {
  const items = document.querySelectorAll('.summary-item');
  let subtotal = 0;
  
  console.log('🧮 Starting subtotal calculation...');
  console.log('📦 Found items:', items.length);
  
  items.forEach((item, index) => {
    // Method 1: Try to get from data attributes (most reliable)
    const unitPrice = parseFloat(item.getAttribute('data-unit-price'));
    const quantity = parseInt(item.getAttribute('data-quantity'));
    
    if (!isNaN(unitPrice) && !isNaN(quantity)) {
      const itemTotal = unitPrice * quantity;
      subtotal += itemTotal;
      console.log(`  Item ${index + 1}: RM${unitPrice} × ${quantity} = RM${itemTotal.toFixed(2)}`);
    } else {
      // Method 2: Fallback - parse from displayed price
      const priceElement = item.querySelector('.item-price');
      if (priceElement) {
        const priceText = priceElement.textContent.trim();
        const itemTotal = parseFloat(priceText.replace('RM', '').replace(/,/g, '').trim());
        
        if (!isNaN(itemTotal)) {
          subtotal += itemTotal;
          console.log(`  Item ${index + 1} (fallback): RM${itemTotal.toFixed(2)}`);
        } else {
          console.error(`  ❌ Item ${index + 1}: Could not parse price from "${priceText}"`);
        }
      }
    }
  });
  
  console.log('💰 Calculated subtotal:', subtotal.toFixed(2));
  
  // Update the original subtotal display
  const subtotalDisplayElem = document.getElementById('subtotal-display');
  if (subtotalDisplayElem) {
    subtotalDisplayElem.textContent = `RM${subtotal.toFixed(2)}`;
    console.log('✅ Updated subtotal-display');
  }

  // Check if there's MBA discount
  let mbaDiscount = 0;
  const discountRow = document.querySelector('.summary-row.discount');
  if (discountRow) {
    const discountElement = discountRow.querySelector('.discount-amount');
    if (discountElement) {
      const discountText = discountElement.textContent.trim();
      mbaDiscount = parseFloat(discountText.replace('-RM', '').replace('RM', '').replace(/,/g, '').trim());
      
      if (isNaN(mbaDiscount)) {
        mbaDiscount = 0;
      }
      
      console.log('🏷️ MBA Discount found:', mbaDiscount.toFixed(2));
    }
  }
  
  // Calculate subtotal after discount
  const subtotalAfterDiscount = Math.max(0, subtotal - mbaDiscount); // Prevent negative values
  console.log('💵 Subtotal after discount:', subtotalAfterDiscount.toFixed(2));
  
  // Update the subtotal after discount display
  const subtotalAfterElem = document.getElementById('subtotal-amount');
  if (subtotalAfterElem) {
    subtotalAfterElem.textContent = `RM${subtotalAfterDiscount.toFixed(2)}`;
    console.log('✅ Updated subtotal-amount');
  }
  
  // Initial total is just subtotal after discount (shipping will be calculated later)
  const totalElem = document.getElementById('total-amount');
  if (totalElem) {
    totalElem.innerHTML = `<strong>RM${subtotalAfterDiscount.toFixed(2)}</strong>`;
    console.log('✅ Updated total-amount');
  }
  
  console.log('✅ Subtotal calculation complete\n');
  
  return subtotalAfterDiscount;
}

// 🔍 DEBUG FUNCTION - Remove after fixing

async function loadDeliveryMethods(postcode) {
  try {
    const response = await fetch(`/api/delivery-methods?postcode=${postcode}`);
    const data = await response.json();
    
    if (data.success && data.methods.length > 0) {
      displayDeliveryMethods(data.methods);
    }
  } catch (error) {
    console.error('Error loading delivery methods:', error);
  }
}

function displayDeliveryMethods(methods) {
  const container = document.getElementById('delivery-methods-container');
  
  let html = '';
  methods.forEach(method => {
    const isRequired = method.required ? ' (Required for fruits)' : '';
    const isDisabled = !method.available ? 'disabled' : '';
    
    html += `
      <label class="delivery-option ${isDisabled}">
        <input 
          type="radio" 
          name="deliveryMethod" 
          value="${method.id}" 
          ${method.required ? 'checked' : ''}
          ${isDisabled}
          onchange="handleDeliveryMethodChange()"
        >
        <div class="delivery-info">
          <div class="delivery-name">
            <strong>${method.name}</strong>
            ${method.required ? '<span class="required-badge">Required</span>' : ''}
          </div>
          <div class="delivery-description">${method.description}${isRequired}</div>
          <div class="delivery-time">
            <i class="fas fa-clock"></i> ${method.time}
          </div>
        </div>
        <div class="delivery-price">
          ${method.fee === 0 ? 'FREE' : method.fee}
        </div>
      </label>
    `;
  });
  
  container.innerHTML = html;
  
  const requiredMethod = methods.find(m => m.required);
  if (requiredMethod) {
    selectedDeliveryMethod = requiredMethod.id;
    showDeliveryDateTime(requiredMethod.id);
    updateShipping();
  }
}

function handleDeliveryMethodChange() {
  const deliveryMethod = document.querySelector('input[name="deliveryMethod"]:checked')?.value;
  if (deliveryMethod) {
    showDeliveryDateTime(deliveryMethod);
    updateShipping();
  }
}

function showDeliveryDateTime(deliveryMethod) {
  const datetimeSection = document.getElementById('delivery-datetime-section');
  const dateInput = document.getElementById('deliveryDate');
  const timeSelect = document.getElementById('deliveryTime');
  
  if (deliveryMethod === 'pickup') {
    // Hide date/time for self pickup
    datetimeSection.style.display = 'none';
    dateInput.removeAttribute('required');
    timeSelect.removeAttribute('required');
  } else {
    // Show date/time for delivery methods
    datetimeSection.style.display = 'block';
    dateInput.setAttribute('required', 'required');
    timeSelect.setAttribute('required', 'required');
    
    // Set minimum date to today
    const today = new Date();
    const minDate = today.toISOString().split('T')[0];
    dateInput.setAttribute('min', minDate);
    
    // Set minimum date based on delivery method
    if (deliveryMethod === 'express') {
      // Express: Can deliver from tomorrow (1-2 days)
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      dateInput.setAttribute('min', tomorrow.toISOString().split('T')[0]);
      dateInput.setAttribute('max', getMaxDate(2));
    } else if (deliveryMethod === 'standard') {
      // Standard: 3-5 days
      const minDelivery = new Date(today);
      minDelivery.setDate(minDelivery.getDate() + 3);
      dateInput.setAttribute('min', minDelivery.toISOString().split('T')[0]);
      dateInput.setAttribute('max', getMaxDate(5));
    }
  }
}

function getMaxDate(daysFromNow) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  return date.toISOString().split('T')[0];
}

async function updateShipping() {
  const deliveryMethod = document.querySelector('input[name="deliveryMethod"]:checked')?.value;
  const state = document.getElementById('state').value;
  const postcode = document.getElementById('postcode').value;
  const country = document.getElementById('country').value;
  
  console.log('🚚 updateShipping called:', { deliveryMethod, state, postcode, country });
  
  if (!deliveryMethod || !state || postcode.length !== 5) {
    console.log('⚠️ Missing required fields - not calculating shipping');
    return;
  }
  
  selectedDeliveryMethod = deliveryMethod;
  console.log('✅ All fields present, fetching shipping calculation...');
  
  try {
    const response = await fetch('/api/calculate-shipping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deliveryMethod,
        state,
        postcode,
        country
      })
    });
    
    const data = await response.json();
    console.log('📦 Backend response:', data);
    
    if (data.success) {
      console.log('✅ Shipping calculated successfully:', data.pricing);
      currentPricing = data.pricing;
      updatePricingDisplay(data.pricing);
      const placeOrderBtn = document.getElementById('placeOrderBtn');
      if (placeOrderBtn) placeOrderBtn.disabled = false;
      // Hide restriction banner if successful
      const restrictionBanner = document.getElementById('restriction-banner');
      if (restrictionBanner) {
        restrictionBanner.style.display = 'none';
      }
    } else {
      console.log('❌ Shipping calculation failed:', data.message);
      // Show restriction error prominently
      showRestrictionError(data.message, data.restriction);
      const placeOrderBtn = document.getElementById('placeOrderBtn');
      if (placeOrderBtn) placeOrderBtn.disabled = true;
      // Keep shipping as "Calculated at next step" to avoid parse errors
      const shippingAmount = document.getElementById('shipping-amount');
      if (shippingAmount) shippingAmount.textContent = 'N/A';
    }
  } catch (error) {
    console.error('💥 Error calculating shipping:', error);
    showError('Failed to calculate shipping');
  }
}

function showRestrictionError(message, restriction) {
  // Create or update restriction banner
  let banner = document.getElementById('restriction-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'restriction-banner';
    banner.className = 'info-banner error';
    const container = document.getElementById('delivery-methods-container');
    container.parentNode.insertBefore(banner, container);
  }
  
  banner.style.display = 'flex';
  banner.innerHTML = `
    <i class="fas fa-exclamation-triangle"></i>
    <div>
      <strong>Delivery Restriction</strong><br>
      ${message}
    </div>
  `;
  
  // Scroll to banner
  banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function updatePricingDisplay(pricing) {
  console.log('📊 updatePricingDisplay called with pricing:', pricing);
  
  // Update subtotal after discount (this is what backend returns)
  const subtotalAfterDiscountElem = document.getElementById('subtotal-amount');
  if (subtotalAfterDiscountElem) {
    console.log('💵 Updating subtotal-amount to:', pricing.subtotal.toFixed(2));
    subtotalAfterDiscountElem.textContent = `RM${pricing.subtotal.toFixed(2)}`;
  }
  
  // Update shipping fee
  const shippingElem = document.getElementById('shipping-amount');
  if (shippingElem) {
    shippingElem.textContent = pricing.shippingFee === 0 ? 'FREE' : `RM${pricing.shippingFee.toFixed(2)}`;
  }
  
  // Calculate and display total (pricing.subtotal is already after discount)
  const total = pricing.subtotal + pricing.shippingFee;
  const totalElem = document.getElementById('total-amount');
  if (totalElem) {
    totalElem.innerHTML = `<strong>RM${total.toFixed(2)}</strong>`;
  }
  
  // Handle free shipping banner
  const banner = document.getElementById('free-shipping-banner');
  if (banner) {
    if (pricing.shipping.isFree && pricing.shipping.savedAmount) {
      banner.style.display = 'block';
      banner.className = 'free-shipping-banner success';
      banner.innerHTML = `
        <i class="fas fa-check-circle"></i>
        ${pricing.shipping.message}
        <small>You saved RM${pricing.shipping.savedAmount}!</small>
      `;
    } else if (pricing.shipping.amountNeeded) {
      banner.style.display = 'block';
      banner.className = 'free-shipping-banner info';
      banner.innerHTML = `
        <i class="fas fa-info-circle"></i>
        ${pricing.shipping.message}
      `;
    } else {
      banner.style.display = 'none';
    }
  }
  
  // Handle fruits info banner
  const infoBanner = document.getElementById('delivery-info-banner');
  if (infoBanner) {
    if (pricing.shipping.hasFruits) {
      infoBanner.style.display = 'block';
      infoBanner.className = 'info-banner warning';
      infoBanner.innerHTML = `
        <i class="fas fa-apple-alt"></i>
        <strong>Fresh Fruits Delivery:</strong> Your order contains fresh fruits. 
        Express delivery (1-2 days) is required to maintain freshness.
      `;
    } else {
      infoBanner.style.display = 'none';
    }
  }
}

function showError(message) {
  const infoBanner = document.getElementById('delivery-info-banner');
  infoBanner.style.display = 'block';
  infoBanner.className = 'info-banner error';
  infoBanner.innerHTML = `
    <i class="fas fa-exclamation-triangle"></i>
    ${message}
  `;
}

// Postcode lookup for auto-filling city and state
document.getElementById('postcode')?.addEventListener('blur', async function(e) {
  const postcode = e.target.value.trim();
  
  if (postcode.length !== 5) {
    return; // Only lookup valid 5-digit postcodes
  }
  
  try {
    console.log('📍 Looking up postcode:', postcode);
    const response = await fetch(`/api/lookup-postcode?postcode=${postcode}`);
    const data = await response.json();
    
    if (data.success) {
      console.log('✅ Postcode lookup result:', data);
      
      // Auto-fill city field
      const cityInput = document.getElementById('city');
      if (cityInput && data.city) {
        cityInput.value = data.city;
        console.log('📍 City auto-filled:', data.city);
      }
      
      // Auto-fill state field
      const stateSelect = document.getElementById('state');
      if (stateSelect && data.state) {
        stateSelect.value = data.state;
        console.log('📍 State auto-filled:', data.state);
        
        // Trigger change event to update shipping
        stateSelect.dispatchEvent(new Event('change'));
      }
      
      // Show success message
      const postcodeMsg = document.getElementById('postcode-message');
      if (postcodeMsg) {
        postcodeMsg.textContent = `✓ ${data.city}, ${data.state}`;
        postcodeMsg.style.color = 'green';
      }
      
      // 🚚 Automatically load delivery methods after successful postcode lookup
      console.log('🚚 Loading delivery methods for postcode:', postcode);
      await loadDeliveryMethods(postcode);
    } else {
      console.log('⚠️ Postcode not found:', postcode);
      const postcodeMsg = document.getElementById('postcode-message');
      if (postcodeMsg) {
        postcodeMsg.textContent = 'Postcode not found. Please enter city and state manually.';
        postcodeMsg.style.color = 'orange';
      }
    }
  } catch (error) {
    console.error('❌ Postcode lookup error:', error);
    const postcodeMsg = document.getElementById('postcode-message');
    if (postcodeMsg) {
      postcodeMsg.textContent = 'Unable to lookup postcode. Please enter city and state manually.';
      postcodeMsg.style.color = 'red';
    }
  }
});

document.getElementById('state').addEventListener('change', updateShipping);
document.getElementById('country').addEventListener('change', updateShipping);

// Validate delivery date is not in the past
document.getElementById('deliveryDate')?.addEventListener('change', function(e) {
  const selectedDate = new Date(e.target.value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  if (selectedDate < today) {
    alert('Please select a future date for delivery');
    e.target.value = '';
  }
});

document.getElementById('checkout-form').addEventListener('submit', async function(e) {
  e.preventDefault();
  
  const formData = new FormData(this);
  const data = Object.fromEntries(formData);
  data.deliveryMethod = selectedDeliveryMethod;
  
  // Validate delivery date/time for non-pickup orders
  if (selectedDeliveryMethod !== 'pickup') {
    const deliveryDate = document.getElementById('deliveryDate').value;
    const deliveryTime = document.getElementById('deliveryTime').value;
    
    if (!deliveryDate || !deliveryTime) {
      alert('Please select delivery date and time');
      return;
    }
    
    // Check if date is in the past
    const selectedDate = new Date(deliveryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (selectedDate < today) {
      alert('Cannot select a past date for delivery');
      return;
    }
  }
  
  const btn = document.getElementById('placeOrderBtn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
  
  try {
    const response = await fetch('/order/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (result.success) {
      showOrderSuccessModal(result.order, result.pointsEarned);
    } else {
      alert(result.message);
      btn.disabled = false;
      btn.innerHTML = '<i class="fas fa-check-circle"></i> Place Order';
    }
  } catch (error) {
    console.error('Checkout error:', error);
    alert('Failed to place order. Please try again.');
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-check-circle"></i> Place Order';
  }
});

function showOrderSuccessModal(order, pointsEarned = 0) {
  const modal = document.getElementById('orderSuccessModal');
  
  // Check if all required fields are filled
  const requiredFields = ['fullName', 'email', 'phone', 'address', 'postcode', 'city', 'state'];
  const formComplete = requiredFields.every(fieldId => {
    const field = document.getElementById(fieldId);
    return field && field.value.trim() !== '';
  });
  
  // Check if shipping has been calculated
  const shippingCalculated = currentPricing !== null;
  
  if (!formComplete) {
    alert('⚠️ Please complete all required fields');
    return;
  }
  
  if (!shippingCalculated) {
    alert('⚠️ Please wait for shipping calculation');
    return;
  }
  
  
  const orderDate = new Date(order.createdAt).toLocaleString('en-MY', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  
  const estimatedDate = order.estimatedDeliveryDate ? 
    new Date(order.estimatedDeliveryDate).toLocaleDateString('en-MY', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }) : order.deliveryTime;
  
  document.getElementById('modal-orderId').textContent = order.orderId;
  document.getElementById('modal-total').textContent = `RM${order.total.toFixed(2)}`;
  document.getElementById('modal-delivery').textContent = 
    order.deliveryMethod === 'pickup' ? 'Self Pickup' :
    order.deliveryMethod === 'express' ? 'Express Delivery (1-2 days)' :
    'Standard Delivery (3-5 days)';
  document.getElementById('modal-estimatedDate').textContent = estimatedDate;
  document.getElementById('modal-orderDate').textContent = orderDate;
  document.getElementById('modal-pointsEarned').textContent = `${pointsEarned} points`;
  
  // Show modal with proper centering
  modal.style.display = 'flex';
  document.body.classList.add('modal-open'); // Prevent body scroll
}

// Close modal when clicking outside (on the dark overlay)
document.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('orderSuccessModal');
  if (modal) {
    modal.addEventListener('click', (e) => {
      // Only close if clicking the overlay, not the modal content
      if (e.target.id === 'orderSuccessModal') {
        modal.style.display = 'none';
        document.body.classList.remove('modal-open');
      }
    });
  }
  
  // Calculate initial subtotal on page load
  calculateSubtotal();
});

// ============================================
//  ENHANCED BUTTON INTERACTIONS
// ============================================

document.addEventListener('DOMContentLoaded', function() {
  const placeOrderBtn = document.getElementById('placeOrderBtn');
  const backToCartBtn = document.querySelector('.btn-secondary');
  
  // Add hover sound effects and smooth interactions
  const buttons = document.querySelectorAll('.btn-primary, .btn-secondary');
  buttons.forEach(btn => {
    btn.addEventListener('mouseenter', () => {
      if (!btn.disabled && !btn.classList.contains('btn-loading')) {
        btn.style.transform = 'translateY(-2px)';
      }
    });
    
    btn.addEventListener('mouseleave', () => {
      if (!btn.classList.contains('btn-loading')) {
        btn.style.transform = 'translateY(0)';
      }
    });
  });
  
  // Enhanced form submission with loading state
  const checkoutForm = document.getElementById('checkout-form');
  if (checkoutForm && placeOrderBtn) {
    checkoutForm.addEventListener('submit', function(e) {
      if (!placeOrderBtn.classList.contains('btn-loading') && !placeOrderBtn.disabled) {
        // Add loading state
        placeOrderBtn.classList.add('btn-loading');
        placeOrderBtn.setAttribute('data-original-text', placeOrderBtn.textContent);
        
        // The form will continue to submit normally
        // Loading state will be visible until page redirects/reloads
      }
    });
  }
  
  // Smooth scroll to form sections when validation fails
  const formInputs = checkoutForm ? checkoutForm.querySelectorAll('input[required], select[required]') : [];
  formInputs.forEach(input => {
    input.addEventListener('invalid', function(e) {
      e.preventDefault();
      
      // Find the parent form-section
      const formSection = this.closest('.form-section');
      if (formSection) {
        formSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // Add pulse animation to the section
        formSection.style.animation = 'none';
        setTimeout(() => {
          formSection.style.animation = 'pulse 0.5s ease-in-out';
        }, 10);
      }
      
      // Focus the invalid field after scroll
      setTimeout(() => {
        this.focus();
      }, 500);
    });
  });
});

// Pulse animation for invalid sections
const style = document.createElement('style');
style.textContent = `
  @keyframes pulse {
    0%, 100% {
      transform: scale(1);
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
    }
    50% {
      transform: scale(1.02);
      box-shadow: 0 4px 20px rgba(220, 53, 69, 0.3);
    }
  }
`;
document.head.appendChild(style);
