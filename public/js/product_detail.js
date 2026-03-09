// File: public/js/product_detail.js

document.addEventListener('DOMContentLoaded', function() {
  
  console.log('🔍 Product detail page loaded');
  
  // ============================================
  // RESTORE PENDING CART ITEM AFTER LOGIN
  // ============================================
  
  const urlParams = new URLSearchParams(window.location.search);
  const autoAdd = urlParams.get('autoAdd');
  
  if (autoAdd === 'true') {
    const pendingCartItem = sessionStorage.getItem('pendingCartItem');
    
    if (pendingCartItem) {
      try {
        const cartData = JSON.parse(pendingCartItem);
        
        // Restore quantity
        const qtyInput = document.getElementById('qty');
        if (qtyInput && cartData.quantity) {
          qtyInput.value = cartData.quantity;
        }
        
        // Restore variants if they exist
        if (cartData.variants) {
          setTimeout(() => {
            // Select color variant
            if (cartData.variants.color) {
              const colorBtn = document.querySelector(`[data-variant-type="color"][data-variant-name="${cartData.variants.color}"]`);
              if (colorBtn) colorBtn.click();
            }
            
            // Select size variant
            if (cartData.variants.size) {
              const sizeBtn = document.querySelector(`[data-variant-type="size"][data-variant-name="${cartData.variants.size}"]`);
              if (sizeBtn) sizeBtn.click();
            }
            
            // Clear pending item
            sessionStorage.removeItem('pendingCartItem');
            
            // Auto-click add to cart button after a short delay
            setTimeout(() => {
              const addBtn = document.getElementById('add-to-cart');
              if (addBtn) {
                alert('✅ Welcome back! Adding your item to cart...');
                addBtn.click();
              }
            }, 500);
          }, 500);
        } else {
          // No variants, just clear and auto-add
          sessionStorage.removeItem('pendingCartItem');
          
          setTimeout(() => {
            const addBtn = document.getElementById('add-to-cart');
            if (addBtn) {
              alert('✅ Welcome back! Adding your item to cart...');
              addBtn.click();
            }
          }, 500);
        }
        
        // Clean up URL
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (err) {
        console.error('Failed to restore cart item:', err);
        sessionStorage.removeItem('pendingCartItem');
      }
    }
  }
  
  // ============================================
  // SWIPER INITIALIZATION
  // ============================================
  
  // Check if Swiper exists
  if (typeof Swiper === 'undefined') {
    console.error('❌ Swiper not loaded!');
    return;
  }
  
  console.log('✅ Swiper loaded');
  
  // Initialize Swiper
  try {
    // Initialize thumbnail gallery first
    const galleryThumbs = new Swiper('.gallery-thumbs', {
      spaceBetween: 10,
      slidesPerView: 4,
      freeMode: true,
      watchSlidesProgress: true,
      breakpoints: {
        320: {
          slidesPerView: 3,
          spaceBetween: 5
        },
        480: {
          slidesPerView: 4,
          spaceBetween: 10
        }
      }
    });
    
    console.log('✅ Thumbnail swiper initialized');
    
    // Initialize main gallery
    const galleryTop = new Swiper('.gallery-top', {
      spaceBetween: 10,
      navigation: {
        nextEl: '.swiper-button-next',
        prevEl: '.swiper-button-prev',
      },
      pagination: {
        el: '.swiper-pagination',
        clickable: true,
      },
      thumbs: {
        swiper: galleryThumbs
      },
      // ⭐ Add these options
      loop: false,
      autoHeight: false,
      observer: true,
      observeParents: true,
    });
    
    console.log('✅ Main gallery initialized');
    
    // Log image load events
    document.querySelectorAll('.gallery-top img').forEach((img, index) => {
      img.addEventListener('load', function() {
        console.log(`✅ Image ${index + 1} loaded:`, this.src);
      });
      
      img.addEventListener('error', function() {
        console.error(`❌ Image ${index + 1} failed:`, this.src);
        // Show placeholder
        this.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="400"%3E%3Crect fill="%23ddd" width="400" height="400"/%3E%3Ctext fill="%23999" x="50%25" y="50%25" text-anchor="middle" dy=".3em" font-family="Arial" font-size="18"%3EImage Not Found%3C/text%3E%3C/svg%3E';
      });
    });
    
  } catch (err) {
    console.error('❌ Swiper initialization error:', err);
  }
  
  console.log('🎉 Initialization complete');
  
  // ============================================
  // QUANTITY CONTROLS
  // ============================================
  
  const qtyInput = document.getElementById('qty');
  const qtyIncr = document.getElementById('qty-incr');
  const qtyDecr = document.getElementById('qty-decr');
  
  if (qtyIncr && qtyInput) {
    qtyIncr.addEventListener('click', function() {
      const current = parseInt(qtyInput.value) || 1;
      qtyInput.value = current + 1;
    });
  }
  
  if (qtyDecr && qtyInput) {
    qtyDecr.addEventListener('click', function() {
      const current = parseInt(qtyInput.value) || 1;
      if (current > 1) {
        qtyInput.value = current - 1;
      }
    });
  }
  
  // Prevent invalid input
  if (qtyInput) {
    qtyInput.addEventListener('input', function() {
      const val = parseInt(this.value);
      if (isNaN(val) || val < 1) {
        this.value = 1;
      }
    });
  }
  
  // ============================================
  // VARIANT SELECTION FUNCTIONALITY
  // ============================================
  
  // Make selectedVariants global so it can be accessed by add to cart
  window.selectedVariants = {
    color: { name: null, modifier: 0 },
    size: { name: null, modifier: 0 }
  };
  
  const variantsSelection = document.querySelector('.variants-selection');
  
  if (variantsSelection) {
    console.log('✅ Variants found on page');
    
    const basePriceElement = document.getElementById('base-price');
    const calculatedPriceElement = document.getElementById('calculated-price');
    const selectedVariantsDisplay = document.getElementById('selected-variants-display');
    
    // Get base price from data attribute
    const basePriceValue = basePriceElement ? basePriceElement.dataset.basePrice : null;
    const basePrice = parseFloat(basePriceValue);
    
    console.log('💰 Base price element:', basePriceElement);
    console.log('💰 Base price value from data:', basePriceValue);
    console.log('💰 Parsed base price:', basePrice);
    
    if (isNaN(basePrice)) {
      console.error('❌ Base price is NaN! Check if product has a price set.');
      return;
    }
    
    // Handle variant button clicks
    const variantButtons = document.querySelectorAll('.variant-btn');
    
    variantButtons.forEach(btn => {
      btn.addEventListener('click', function() {
        const variantType = this.dataset.variantType;
        const variantName = this.dataset.variantName;
        const priceModifier = parseFloat(this.dataset.priceModifier) || 0;
        
        console.log(`🎯 Clicked ${variantType}: ${variantName}, modifier: ${priceModifier}`);
        
        // Remove 'selected' class from other buttons of same type
        document.querySelectorAll(`.variant-btn[data-variant-type="${variantType}"]`).forEach(b => {
          b.classList.remove('selected');
        });
        
        // Add 'selected' class to clicked button
        this.classList.add('selected');
        
        // Update selected variants (using global window.selectedVariants)
        window.selectedVariants[variantType] = {
          name: variantName,
          modifier: priceModifier
        };
        
        console.log('📋 All selected variants:', window.selectedVariants);
        
        // Calculate new price
        updatePrice();
        updateSelectedDisplay();
      });
    });
    
    function updatePrice() {
      const colorModifier = window.selectedVariants.color.modifier || 0;
      const sizeModifier = window.selectedVariants.size.modifier || 0;
      const totalModifier = colorModifier + sizeModifier;
      const newPrice = basePrice + totalModifier;
      
      console.log(`💵 Calculating: ${basePrice} + ${colorModifier} (color) + ${sizeModifier} (size) = ${newPrice}`);
      
      if (calculatedPriceElement) {
        calculatedPriceElement.textContent = newPrice.toFixed(2);
      }
      
      // Also update the top price display
      const topPriceElement = document.getElementById('base-price');
      if (topPriceElement) {
        topPriceElement.textContent = 'RM' + newPrice.toFixed(2);
      }
    }
    
    function updateSelectedDisplay() {
      if (!selectedVariantsDisplay) return;
      
      const selections = [];
      
      if (window.selectedVariants.color.name) {
        selections.push(`Type: ${window.selectedVariants.color.name}`);
      }
      
      if (window.selectedVariants.size.name) {
        selections.push(`Size: ${window.selectedVariants.size.name}`);
      }
      
      if (selections.length > 0) {
        selectedVariantsDisplay.innerHTML = `<strong>Selected:</strong> ${selections.join(' • ')}`;
        selectedVariantsDisplay.style.display = 'block';
      } else {
        selectedVariantsDisplay.innerHTML = '<span class="hint-text">Please select options above</span>';
        selectedVariantsDisplay.style.display = 'block';
      }
    }
    
    // Initialize display
    updateSelectedDisplay();
  }
  
  // ============================================
  // ADD TO CART
  // ============================================
  
  const addToCartBtn = document.getElementById('add-to-cart');
  const addToCartBtnAlt = document.querySelector('.add-to-cart-btn');
  const targetBtn = addToCartBtn || addToCartBtnAlt;
  
  if (targetBtn) {
    targetBtn.addEventListener('click', async function(e) {
      e.preventDefault();
      
      const productId = this.dataset.productId;
      const qty = parseInt(qtyInput?.value) || 1;
      
      if (!productId) {
        alert('Product ID not found');
        return;
      }
      
      // Get base price (including any discount) from the page
      const basePriceElement = document.getElementById('base-price');
      const basePrice = parseFloat(basePriceElement?.dataset.basePrice || 0);
      
      // Check if product has variants and validate selections
      const hasVariants = document.querySelector('.variants-selection');
      let finalPrice = basePrice; // Start with base price (already includes discount for bundles)
      let variantData = null;
      
      if (hasVariants) {
        const colorOptions = document.getElementById('color-options');
        const sizeOptions = document.getElementById('size-options');
        
        // Check if color variant is required and selected
        if (colorOptions && !document.querySelector('.variant-btn[data-variant-type="color"].selected')) {
          alert('⚠️ Please select a type (color) option!');
          return;
        }
        
        // Check if size variant is required and selected
        if (sizeOptions && !document.querySelector('.variant-btn[data-variant-type="size"].selected')) {
          alert('⚠️ Please select a size option!');
          return;
        }
        
        // Get selected variants from the global window.selectedVariants object
        if (typeof window.selectedVariants !== 'undefined') {
          // Add variant modifiers to base price
          const colorModifier = window.selectedVariants.color?.modifier || 0;
          const sizeModifier = window.selectedVariants.size?.modifier || 0;
          finalPrice = basePrice + colorModifier + sizeModifier;
          
          // Prepare variant data to send
          variantData = {
            color: window.selectedVariants.color?.name || null,
            size: window.selectedVariants.size?.name || null
          };
          
          console.log('🛒 Adding to cart with variants:', variantData, 'Price:', finalPrice);
        }
      } else {
        // No variants - use base price (which includes discount if any)
        console.log('🛒 Adding to cart without variants, Price:', finalPrice);
      }
      
      // Add visual feedback
      const originalText = this.textContent;
      this.textContent = 'Adding...';
      this.disabled = true;
      
      try {
        const cartItem = {
          productId: productId,
          qty: qty
        };
        
        // Include price and variants if they exist
        if (finalPrice) {
          cartItem.price = finalPrice;
        }
        
        if (variantData) {
          cartItem.variants = variantData;
        }
        
        console.log('📦 Sending to cart API:', cartItem);
        
        const res = await fetch('/api/cart/add', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cartItem)
        });
        
        const data = await res.json();
        
        console.log('📥 Cart API response:', { status: res.status, data });
        
        // Check if user is not logged in (401 error)
        if (res.status === 401) {
          console.log('🚫 User not logged in - saving selections and redirecting');
          
          // Save product selections to restore after login
          const productSelections = {
            productId: productId,
            quantity: qty,
            price: finalPrice,
            variants: variantData,
            returnUrl: window.location.pathname
          };
          
          sessionStorage.setItem('pendingCartItem', JSON.stringify(productSelections));
          console.log('💾 Saved to sessionStorage:', productSelections);
          
          // Show error and redirect to login
          alert('⚠️ Please login to add items to cart');
          
          // Redirect to login page
          window.location.href = '/login';
          return;
        }
        
        // Check for other errors
        if (!data.ok) {
          throw new Error(data.message || 'Failed to add to cart');
        }
        
        // Update cart count in navbar if function exists
        if (window.updateCartCount) {
          window.updateCartCount();
        }
        
        // Dispatch custom event for cart update
        window.dispatchEvent(new CustomEvent('cartUpdated'));
        
        // Show success and redirect
        this.textContent = 'Added!';
        setTimeout(() => {
          window.location.href = '/cart?scrollToUnlock=true';
        }, 500);
        
      } catch (err) {
        console.error('Add to cart error:', err);
        alert('Failed to add to cart. Please try again.');
        this.textContent = originalText;
        this.disabled = false;
      }
    });
  }
  
});
