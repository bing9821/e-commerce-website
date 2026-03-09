const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

class MBAService {
  
  constructor() {
    this.rules = [];
    this.loadRulesFromCSV();
  }

  /**
   * 📂 Load MBA rules from CSV file
   */
  async loadRulesFromCSV() {
    const csvPath = path.join(__dirname, '../data/market_basket_analysis.csv');
    
    // Check if CSV file exists
    if (!fs.existsSync(csvPath)) {
      console.warn('⚠️  MBA CSV file not found at:', csvPath);
      console.warn('⚠️  Please place your market_basket_analysis.csv file in the data/ folder');
      return Promise.resolve([]);
    }
    
    return new Promise((resolve, reject) => {
      const rules = [];
      
      fs.createReadStream(csvPath)
        .pipe(csv())
        .on('data', (row) => {
          // Filter rules with good metrics
          const support = parseFloat(row['Support (%)']);
          const confidence = parseFloat(row['Confidence A→B (%)']);
          const lift = parseFloat(row['Lift A→B']);
          
          // ⭐ ONLY CREATE RULES FOR STRONG ASSOCIATIONS
          // Criteria: Support > 5%, Confidence > 30%, Lift > 1.2
          if (support > 5 && confidence > 30 && lift > 1.2) {
            rules.push({
              id: `mba_${rules.length + 1}`,
              name: `${row['Product A']} + ${row['Product B']} Deal`,
              description: `Buy ${row['Product A']} and ${row['Product B']} together`,
              productA: row['Product A'],
              productB: row['Product B'],
              support: support,
              confidence: confidence,
              lift: lift,
              associationStrength: row['Association Strength'],
              discount: this.calculateDiscountFromMetrics(support, confidence, lift),
              priority: this.calculatePriority(support, confidence, lift)
            });
          }
        })
        .on('end', () => {
          this.rules = rules.sort((a, b) => b.priority - a.priority);
          console.log(`✅ Loaded ${this.rules.length} MBA rules from CSV`);
          resolve(this.rules);
        })
        .on('error', (error) => {
          console.error('❌ Error loading MBA rules:', error);
          reject(error);
        });
    });
  }

  /**
   * 💰 Calculate discount based on association metrics
   */
  calculateDiscountFromMetrics(support, confidence, lift) {
    let discountPercentage = 0;
    
    // Base discount on confidence (more granular)
    if (confidence >= 90) {
      discountPercentage = 18;
    } else if (confidence >= 80) {
      discountPercentage = 15;
    } else if (confidence >= 70) {
      discountPercentage = 12;
    } else if (confidence >= 60) {
      discountPercentage = 10;
    } else if (confidence >= 50) {
      discountPercentage = 8;
    } else if (confidence >= 30) {
      discountPercentage = 5;
    }
    
    // Bonus for high lift (more granular)
    if (lift >= 5.0) {
      discountPercentage += 8;
    } else if (lift >= 4.0) {
      discountPercentage += 6;
    } else if (lift >= 3.0) {
      discountPercentage += 4;
    } else if (lift >= 2.0) {
      discountPercentage += 3;
    } else if (lift >= 1.5) {
      discountPercentage += 2;
    }
    
    // Bonus for high support (more granular)
    if (support >= 50) {
      discountPercentage += 7;
    } else if (support >= 40) {
      discountPercentage += 5;
    } else if (support >= 30) {
      discountPercentage += 3;
    } else if (support >= 20) {
      discountPercentage += 2;
    } else if (support >= 10) {
      discountPercentage += 1;
    }
    
    return {
      type: 'percentage',
      value: Math.min(discountPercentage, 35) // Cap at 35%
    };
  }

  /**
   * 🎯 Calculate rule priority
   */
  calculatePriority(support, confidence, lift) {
    return (confidence * 0.4) + (lift * 10 * 0.4) + (support * 0.2);
  }

  /**
   * 🔍 Analyze cart and find applicable MBA discounts
   */
  async analyzeCart(cartItems) {
    const Product = require('../models/product.model');
    
    const itemsWithDetails = await Promise.all(
      cartItems.map(async (item) => {
        // Check if productId is already populated (is an object)
        if (item.productId && typeof item.productId === 'object' && item.productId.productName) {
          return { ...item, product: item.productId };
        }
        // Otherwise fetch the product
        const product = await Product.findById(item.productId);
        return { ...item, product: product };
      })
    );

    const cartProductNames = itemsWithDetails.map(item => 
      item.product ? item.product.productName.trim() : ''
    ).filter(name => name);

    console.log('🛒 Cart products:', cartProductNames);

    const applicableDiscounts = [];
    
    for (const rule of this.rules) {
      const hasProductA = cartProductNames.some(name => 
        this.fuzzyMatch(name, rule.productA)
      );
      const hasProductB = cartProductNames.some(name => 
        this.fuzzyMatch(name, rule.productB)
      );

      if (hasProductA && hasProductB) {
        console.log(`✅ MBA Match: ${rule.productA} + ${rule.productB}`);
        const productAItem = itemsWithDetails.find(item => 
          item.product && this.fuzzyMatch(item.product.productName, rule.productA)
        );
        const productBItem = itemsWithDetails.find(item => 
          item.product && this.fuzzyMatch(item.product.productName, rule.productB)
        );

        if (productAItem && productBItem) {
          const subtotal = this.calculatePairSubtotal(productAItem, productBItem);
          const discountAmount = (subtotal * rule.discount.value) / 100;

          applicableDiscounts.push({
            ruleId: rule.id,
            name: rule.name,
            description: rule.description,
            discountType: rule.discount.type,
            discountValue: rule.discount.value,
            discountAmount: discountAmount,
            priority: rule.priority,
            metrics: {
              support: rule.support,
              confidence: rule.confidence,
              lift: rule.lift,
              strength: rule.associationStrength
            },
            appliedTo: [productAItem.product._id, productBItem.product._id]
          });
        }
      }
    }

    // ⭐ DEDUPLICATE REVERSE PAIRS (A+B and B+A are the same combo)
    const deduplicatedDiscounts = this.deduplicateReversePairs(applicableDiscounts);
    
    deduplicatedDiscounts.sort((a, b) => b.priority - a.priority);
    return deduplicatedDiscounts;
  }

  /**
   * 🔄 Deduplicate reverse pairs (A+B = B+A)
   * Keep only the discount with better metrics
   */
  deduplicateReversePairs(discounts) {
    const seen = new Map();
    const result = [];

    for (const discount of discounts) {
      // Extract product IDs from the discount
      const productIds = discount.appliedTo.map(id => id.toString()).sort();
      const key = productIds.join('_');

      if (!seen.has(key)) {
        // First time seeing this combo
        seen.set(key, discount);
        result.push(discount);
      } else {
        // Already have this combo - keep the one with better discount
        const existing = seen.get(key);
        if (discount.discountAmount > existing.discountAmount) {
          // Replace with better discount
          const index = result.indexOf(existing);
          result[index] = discount;
          seen.set(key, discount);
        }
      }
    }

    return result;
  }

  /**
   * 🎁 Get product suggestions to unlock discounts
   */
  async getSuggestedProducts(cartItems) {
    const Product = require('../models/product.model');
    
    const itemsWithDetails = await Promise.all(
      cartItems.map(async (item) => {
        const product = await Product.findById(item.productId);
        return { ...item, product: product };
      })
    );

    const cartProductNames = itemsWithDetails.map(item => 
      item.product ? item.product.productName.trim() : ''
    ).filter(name => name);

    const suggestions = [];
    const seenProducts = new Set();

    for (const rule of this.rules) {
      const hasProductA = cartProductNames.some(name => 
        this.fuzzyMatch(name, rule.productA)
      );
      const hasProductB = cartProductNames.some(name => 
        this.fuzzyMatch(name, rule.productB)
      );

      // Suggest Product B if user has Product A
      if (hasProductA && !hasProductB) {
        const suggestedProductName = rule.productB;
        
        if (!seenProducts.has(suggestedProductName)) {
          const suggestedProduct = await Product.findOne({
            productName: { $regex: new RegExp(suggestedProductName, 'i') }
          });

          if (suggestedProduct) {
            suggestions.push({
              ruleId: rule.id,
              ruleName: rule.name,
              currentProduct: rule.productA,
              suggestedProduct: {
                _id: suggestedProduct._id,
                name: suggestedProduct.productName,
                price: suggestedProduct.finalPrice || suggestedProduct.price,
                image: suggestedProduct.images?.[0] || '/images/placeholder.jpg',
                category: suggestedProduct.category
              },
              discount: {
                type: rule.discount.type,
                value: rule.discount.value
              },
              metrics: {
                confidence: rule.confidence,
                lift: rule.lift,
                support: rule.support
              },
              priority: rule.priority,
              message: `Add ${suggestedProduct.productName} to unlock ${rule.discount.value}% discount!`
            });

            seenProducts.add(suggestedProductName);
          }
        }
      }

      // Suggest Product A if user has Product B
      if (hasProductB && !hasProductA) {
        const suggestedProductName = rule.productA;
        
        if (!seenProducts.has(suggestedProductName)) {
          const suggestedProduct = await Product.findOne({
            productName: { $regex: new RegExp(suggestedProductName, 'i') }
          });

          if (suggestedProduct) {
            suggestions.push({
              ruleId: rule.id,
              ruleName: rule.name,
              currentProduct: rule.productB,
              suggestedProduct: {
                _id: suggestedProduct._id,
                name: suggestedProduct.productName,
                price: suggestedProduct.finalPrice || suggestedProduct.price,
                image: suggestedProduct.images?.[0] || '/images/placeholder.jpg',
                category: suggestedProduct.category
              },
              discount: {
                type: rule.discount.type,
                value: rule.discount.value
              },
              metrics: {
                confidence: rule.confidence,
                lift: rule.lift,
                support: rule.support
              },
              priority: rule.priority,
              message: `Add ${suggestedProduct.productName} to unlock ${rule.discount.value}% discount!`
            });

            seenProducts.add(suggestedProductName);
          }
        }
      }
    }

    suggestions.sort((a, b) => b.priority - a.priority);
    return suggestions;
  }

  /**
   * 🔤 Fuzzy match product names
   */
  fuzzyMatch(name1, name2) {
    const clean1 = name1.toLowerCase().trim();
    const clean2 = name2.toLowerCase().trim();
    
    // Exact match
    if (clean1 === clean2) return true;
    
    // Direct substring match
    if (clean1.includes(clean2) || clean2.includes(clean1)) return true;
    
    // Remove common descriptive words and brand names
    const removeWords = ['fresh', 'organic', 'premium', 'local', 'imported', 'hicomi', 'ipoh', 'chang jiang', 'yee kong', 'lok kee', 'master looi', 'yee hup'];
    let simplified1 = clean1;
    let simplified2 = clean2;
    
    removeWords.forEach(word => {
      simplified1 = simplified1.replace(new RegExp(word, 'gi'), '').trim();
      simplified2 = simplified2.replace(new RegExp(word, 'gi'), '').trim();
    });
    
    // Check simplified versions
    if (simplified1 === simplified2) return true;
    if (simplified1.includes(simplified2) || simplified2.includes(simplified1)) return true;
    
    // Check if all keywords from shorter name appear in longer name
    const keywords1 = clean1.split(/\s+/).filter(w => w.length > 2);
    const keywords2 = clean2.split(/\s+/).filter(w => w.length > 2);
    
    // Use shorter keyword list as search terms
    const [shorter, longer] = keywords1.length < keywords2.length 
      ? [keywords1, keywords2] 
      : [keywords2, keywords1];
    
    // Check if most keywords from shorter name appear in longer name
    const matchCount = shorter.filter(keyword => 
      longer.some(word => word.includes(keyword) || keyword.includes(word))
    ).length;
    
    return matchCount >= Math.max(1, shorter.length * 0.6); // 60% keyword match
  }

  /**
   * 💰 Calculate subtotal for a product pair
   */
  calculatePairSubtotal(itemA, itemB) {
    const priceA = itemA.product.finalPrice || itemA.product.price;
    const priceB = itemB.product.finalPrice || itemB.product.price;
    const qtyA = itemA.quantity || 1;
    const qtyB = itemB.quantity || 1;
    
    console.log('📊 Calculating pair subtotal:', {
      productA: itemA.product.productName,
      priceA,
      qtyA,
      productB: itemB.product.productName,
      priceB,
      qtyB,
      subtotal: (priceA * qtyA) + (priceB * qtyB)
    });
    
    return (priceA * qtyA) + (priceB * qtyB);
  }

  /**
   * 📊 Calculate potential savings
   */
  calculatePotentialSavings(suggestion, cartItems) {
    const currentSubtotal = cartItems.reduce((sum, item) => {
      return sum + (item.price * item.quantity);
    }, 0);

    const suggestedProductPrice = suggestion.suggestedProduct.price;
    const newSubtotal = currentSubtotal + suggestedProductPrice;
    const potentialDiscount = (newSubtotal * suggestion.discount.value) / 100;

    return {
      currentSubtotal: currentSubtotal,
      afterAddingProduct: newSubtotal,
      discountAmount: potentialDiscount,
      finalTotal: newSubtotal - potentialDiscount,
      savings: potentialDiscount
    };
  }

  /**
   * 🎯 Get best discount/suggestion
   */
  getBestDiscount(discounts) {
    if (discounts.length === 0) return null;
    return discounts.reduce((best, current) => 
      current.discountAmount > best.discountAmount ? current : best
    );
  }

  getBestSuggestion(suggestions) {
    if (suggestions.length === 0) return null;
    return suggestions.reduce((best, current) => 
      current.discount.value > best.discount.value ? current : best
    );
  }

  /**
   * 📊 Get rule statistics
   */
  getRuleStats() {
    if (this.rules.length === 0) {
      return {
        totalRules: 0,
        averageDiscount: 0,
        topRules: []
      };
    }
    
    return {
      totalRules: this.rules.length,
      averageDiscount: this.rules.reduce((sum, r) => sum + r.discount.value, 0) / this.rules.length,
      topRules: this.rules.slice(0, 5).map(r => ({
        name: r.name,
        discount: r.discount.value + '%',
        confidence: r.confidence.toFixed(1) + '%',
        lift: r.lift.toFixed(2)
      }))
    };
  }
}

module.exports = new MBAService();
