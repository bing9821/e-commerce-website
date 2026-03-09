const Product = require('../models/product.model');
const Order = require('../models/order.model');
const mongoose = require('mongoose');

class RecommendationService {
  
  /**
   * 🎯 Get product recommendations (Customer-friendly version)
   */
  async getRecommendations(productId, limit = 4) {
    try {
      const product = await Product.findById(productId);
      
      if (!product) {
        return [];
      }

      let recommendations = [];

      // ⭐ PRIORITY 1: Frequently Bought Together
      const frequentlyBought = await this.getFrequentlyBoughtTogether(productId, limit);
      frequentlyBought.forEach(prod => {
        recommendations.push({ product: prod, source: 'frequently_bought_together' });
      });
      
      if (recommendations.length >= limit) {
        return this.formatRecommendations(recommendations.slice(0, limit));
      }

      // ⭐ PRIORITY 2: Same Category
      const existingIds = recommendations.map(r => r.product._id);
      
      const sameCategory = await Product.find({
        category: product.category,
        _id: { 
          $ne: productId,
          $nin: existingIds
        },
        isActive: true
      })
      .sort({ rating: -1 })
      .limit(limit - recommendations.length);
      
      sameCategory.forEach(prod => {
        recommendations.push({ product: prod, source: 'same_category' });
      });
      
      if (recommendations.length >= limit) {
        return this.formatRecommendations(recommendations.slice(0, limit));
      }

      // ⭐ PRIORITY 3: Best Sellers
      const existingIdsUpdated = recommendations.map(r => r.product._id);
      
      const bestSellers = await Product.find({
        _id: { 
          $ne: productId,
          $nin: existingIdsUpdated
        },
        isActive: true
      })
      .sort({ rating: -1 })
      .limit(limit - recommendations.length);
      
      bestSellers.forEach(prod => {
        recommendations.push({ product: prod, source: 'best_seller' });
      });
      
      return this.formatRecommendations(recommendations.slice(0, limit));
      
    } catch (error) {
      console.error('Error getting recommendations:', error);
      return [];
    }
  }

  /**
   * 🛒 Get frequently bought together products
   */
  async getFrequentlyBoughtTogether(productId, limit = 4) {
    try {
      // Find orders containing this product
      const ordersWithProduct = await Order.find({
        'items.productId': productId,
        status: 'completed'
      });

      if (ordersWithProduct.length === 0) {
        return [];
      }

      // Count co-occurrences
      const coOccurrences = {};

      ordersWithProduct.forEach(order => {
        order.items.forEach(item => {
          const itemId = item.productId.toString();
          
          if (itemId === productId.toString()) return;
          
          if (!coOccurrences[itemId]) {
            coOccurrences[itemId] = 0;
          }
          coOccurrences[itemId]++;
        });
      });

      // Sort by frequency
      const sortedProductIds = Object.entries(coOccurrences)
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([id]) => new mongoose.Types.ObjectId(id));

      // Fetch products
      const products = await Product.find({
        _id: { $in: sortedProductIds },
        isActive: true
      });

      return products;
      
    } catch (error) {
      console.error('Error calculating frequently bought together:', error);
      return [];
    }
  }

  /**
   * 📦 Format recommendations for display
   */
  formatRecommendations(recommendations) {
    return recommendations.map(rec => {
      const product = rec.product;
      // Calculate finalPrice manually
      let finalPrice = product.price;
      if (product.discount && product.discount > 0) {
        const discountAmount = product.price * (product.discount / 100);
        finalPrice = Math.round((product.price - discountAmount) * 100) / 100;
      }
      
      return {
        _id: product._id,
        productName: product.productName,
        price: product.price,
        finalPrice: finalPrice,
        discount: product.discount || 0,
        images: product.images || [],
        rating: product.rating || 0,
        category: product.category,
        isActive: product.isActive,
        recommendationSource: rec.source // Add source indicator
      };
    });
  }

  /**
   * 🏆 Get best sellers
   */
  async getBestSellers(category = null, limit = 10) {
    try {
      const query = { isActive: true };
      if (category) {
        query.category = category;
      }

      return await Product.find(query)
        .sort({ rating: -1 })
        .limit(limit);
        
    } catch (error) {
      console.error('Error getting best sellers:', error);
      return [];
    }
  }
}

module.exports = new RecommendationService();

  