const Product = require('../models/product.model');
const postcodeService = require('./postcode.service');

class ShippingService {
  
  CONFIG = {
    FREE_SHIPPING_THRESHOLD: 60,
    PICKUP: 0,
    EXPRESS_MULTIPLIER: 1.4,
    IPOH_POSTCODES: {
      ranges: [
        { min: 30000, max: 30990 },
        { min: 31000, max: 31450 }  // Extended to include 31400
      ]
    }
  };

  getShippingInfo(postcode) {
    const zoneData = postcodeService.getZoneFromPostcode(postcode);
    if (!zoneData.success) {
      return {
        error: true,
        message: 'Invalid postcode. Please check and try again.'
      };
    }
    return zoneData;
  }

  isIpohPostcode(postcode) {
    const cleanPostcode = parseInt(postcode.toString().replace(/\s/g, ''));
    return this.CONFIG.IPOH_POSTCODES.ranges.some(range => 
      cleanPostcode >= range.min && cleanPostcode <= range.max
    );
  }

  async cartContainsFruits(cartItems) {
    for (const item of cartItems) {
      // Check direct category field
      if (item.category === 'fruits') {
        console.log('🍎 Found fruits in cart (category field)');
        return true;
      }
      
      // Check populated productId
      if (item.productId && typeof item.productId === 'object' && item.productId.category === 'fruits') {
        console.log('🍎 Found fruits in cart (populated productId)');
        return true;
      }
      
      // Fallback: fetch product if needed
      if (item.productId && typeof item.productId === 'string') {
        const product = await Product.findById(item.productId);
        if (product && product.category === 'fruits') {
          console.log('🍎 Found fruits in cart (fetched product)');
          return true;
        }
      }
    }
    console.log('✅ No fruits in cart');
    return false;
  }

  async calculateShippingFee(subtotal, deliveryMethod, state, postcode, cartItems, country = 'Malaysia') {
    if (deliveryMethod === 'pickup') {
      return {
        fee: 0,
        zone: 'PICKUP',
        method: 'Self Pickup',
        isFree: true,
        message: '📦 Self Pickup - No shipping fee',
        deliveryTime: 'Ready in 2-3 hours'
      };
    }

    const hasFruits = await this.cartContainsFruits(cartItems);

    if (hasFruits) {
      const isIpoh = this.isIpohPostcode(postcode);
      
      if (!isIpoh) {
        return {
          error: true,
          message: '🍎 Fresh fruits can only be delivered within Ipoh area (Postcode: 30000-31350) with express delivery (1-2 days)',
          restriction: 'fruits_ipoh_only'
        };
      }
      
      if (deliveryMethod !== 'express') {
        return {
          error: true,
          message: '🍎 Fresh fruits require express delivery (1-2 days) to maintain freshness',
          restriction: 'fruits_express_only'
        };
      }
    }

    // Get zone info from postcode service
    const shippingInfo = this.getShippingInfo(postcode);
    if (shippingInfo.error) {
      return shippingInfo;
    }

    const baseFee = shippingInfo.shippingRate;
    const zoneName = shippingInfo.zone;

    if (subtotal >= this.CONFIG.FREE_SHIPPING_THRESHOLD) {
      return {
        fee: 0,
        zone: zoneName,
        state: shippingInfo.state,
        method: deliveryMethod === 'express' ? 'Express Delivery' : 'Standard Delivery',
        isFree: true,
        message: '🎉 Free Shipping! (Order above RM60)',
        savedAmount: baseFee,
        deliveryTime: deliveryMethod === 'express' ? '1-2 days' : '3-5 days',
        hasFruits: hasFruits
      };
    }

    const expressMultiplier = deliveryMethod === 'express' ? this.CONFIG.EXPRESS_MULTIPLIER : 1;
    const finalFee = baseFee * expressMultiplier;
    const amountNeeded = this.CONFIG.FREE_SHIPPING_THRESHOLD - subtotal;

    return {
      fee: finalFee,
      zone: zoneName,
      state: shippingInfo.state,
      method: deliveryMethod === 'express' ? 'Express Delivery' : 'Standard Delivery',
      isFree: false,
      message: `Add RM${amountNeeded.toFixed(2)} more for FREE shipping!`,
      amountNeeded: amountNeeded,
      deliveryTime: deliveryMethod === 'express' ? '1-2 days' : '3-5 days',
      hasFruits: hasFruits
    };
  }

  async calculateOrderTotal(items, deliveryMethod, state, postcode, country = 'Malaysia', providedSubtotal = null) {
    // Use provided subtotal (which includes MBA discount) or calculate from items
    const subtotal = providedSubtotal !== null 
      ? providedSubtotal 
      : items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    const shipping = await this.calculateShippingFee(subtotal, deliveryMethod, state, postcode, items, country);

    if (shipping.error) {
      return {
        error: true,
        message: shipping.message,
        restriction: shipping.restriction
      };
    }

    const total = subtotal + shipping.fee;

    return {
      subtotal: parseFloat(subtotal.toFixed(2)),
      shippingFee: parseFloat(shipping.fee.toFixed(2)),
      total: parseFloat(total.toFixed(2)),
      shipping: shipping
    };
  }

  async getAvailableDeliveryMethods(cartItems, postcode) {
    const hasFruits = await this.cartContainsFruits(cartItems);
    const isIpoh = this.isIpohPostcode(postcode);

    const methods = [];

    methods.push({
      id: 'pickup',
      name: 'Self Pickup',
      description: 'Pick up at our store',
      time: 'Ready in 2-3 hours',
      fee: 0,
      available: true
    });

    methods.push({
      id: 'express',
      name: 'Express Delivery',
      description: hasFruits ? 'Required for fresh fruits' : 'Fast delivery',
      time: '1-2 days',
      fee: 'Varies by location',
      available: true,
      required: hasFruits && isIpoh
    });

    if (!hasFruits) {
      methods.push({
        id: 'standard',
        name: 'Standard Delivery',
        description: 'Regular delivery',
        time: '3-5 days',
        fee: 'Varies by location',
        available: true
      });
    }

    return methods;
  }
}

module.exports = new ShippingService();
