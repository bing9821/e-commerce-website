const nodemailer = require('nodemailer');

class EmailService {
  constructor() {
    this.transporter = null;
    this.initialize();
  }

  /**
   * Initialize email transporter
   */
  initialize() {
    // Check if email credentials are configured
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.log('⚠️  Email credentials not configured. Email sending disabled.');
      return;
    }

    try {
      this.transporter = nodemailer.createTransport({
        service: 'gmail', // You can change to 'outlook', 'yahoo', etc.
        auth: {
          user: process.env.EMAIL_USER,
          pass: process.env.EMAIL_PASS
        }
      });

      console.log('✅ Email service initialized');
    } catch (error) {
      console.error('❌ Failed to initialize email service:', error.message);
    }
  }

  /**
   * Send order confirmation email
   */
  async sendOrderConfirmation(orderData) {
    if (!this.transporter) {
      console.log('⚠️  Email service not configured. Skipping email.');
      return { success: false, message: 'Email service not configured' };
    }

    try {
      const {
        email,
        fullName,
        orderId,
        items,
        pricing,
        deliveryMethod,
        estimatedDeliveryDate,
        shippingAddress,
        orderDate
      } = orderData;

      // Format order date
      const formattedDate = new Date(orderDate).toLocaleString('en-MY', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });

      // Format estimated delivery
      const formattedDelivery = estimatedDeliveryDate 
        ? new Date(estimatedDeliveryDate).toLocaleDateString('en-MY', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          })
        : deliveryMethod === 'pickup' 
          ? 'Ready in 2-3 hours'
          : deliveryMethod === 'express'
            ? '1-2 days'
            : '3-5 days';

      // Build items HTML
      const itemsHTML = items.map(item => `
        <tr>
          <td style="padding: 12px; border-bottom: 1px solid #e0e6ed;">
            <strong>${item.productName}</strong>
            ${item.variants?.color || item.variants?.size ? 
              `<br><small style="color: #7f8c8d;">${item.variants.color || ''} ${item.variants.size || ''}</small>` 
              : ''}
          </td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e6ed; text-align: center;">${item.quantity}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e6ed; text-align: right;">RM${item.price.toFixed(2)}</td>
          <td style="padding: 12px; border-bottom: 1px solid #e0e6ed; text-align: right;"><strong>RM${(item.price * item.quantity).toFixed(2)}</strong></td>
        </tr>
      `).join('');

      // Email HTML content
      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { font-family: 'Jost', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #2c3e50; margin: 0; padding: 0; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
            .header { background: linear-gradient(135deg, #6D957F 0%, #E1C0C1 100%); padding: 30px 20px; text-align: center; color: white; }
            .header h1 { margin: 0; font-size: 28px; font-weight: 700; }
            .success-icon { font-size: 48px; margin-bottom: 10px; }
            .content { padding: 30px 20px; }
            .order-id { background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 20px 0; text-align: center; }
            .order-id strong { color: #6D957F; font-size: 18px; }
            .section { margin: 25px 0; }
            .section-title { font-size: 18px; font-weight: 700; color: #2c3e50; margin-bottom: 15px; border-bottom: 2px solid #6D957F; padding-bottom: 8px; }
            .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e0e6ed; }
            .info-label { color: #7f8c8d; }
            .info-value { font-weight: 600; text-align: right; }
            table { width: 100%; border-collapse: collapse; margin: 15px 0; }
            th { background: #f8f9fa; padding: 12px; text-align: left; font-weight: 600; border-bottom: 2px solid #6D957F; }
            .total-row { background: #f8f9fa; font-weight: 700; font-size: 16px; }
            .total-row td { padding: 15px 12px !important; }
            .footer { background: #f8f9fa; padding: 20px; text-align: center; color: #7f8c8d; font-size: 14px; }
            .button { display: inline-block; padding: 12px 30px; background: #6D957F; color: white; text-decoration: none; border-radius: 8px; margin: 15px 0; font-weight: 600; }
            .address { background: #f8f9fa; padding: 15px; border-radius: 8px; margin-top: 10px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="success-icon">✓</div>
              <h1>Order Confirmed!</h1>
              <p style="margin: 10px 0 0 0;">Thank you for your order, ${fullName}!</p>
            </div>
            
            <div class="content">
              <div class="order-id">
                <p style="margin: 0; color: #7f8c8d;">Order ID</p>
                <strong>${orderId}</strong>
              </div>

              <div class="section">
                <div class="section-title">Order Details</div>
                <div class="info-row">
                  <span class="info-label">Order Date:</span>
                  <span class="info-value">${formattedDate}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Delivery Method:</span>
                  <span class="info-value">${
                    deliveryMethod === 'pickup' ? 'Self Pickup' :
                    deliveryMethod === 'express' ? 'Express Delivery (1-2 days)' :
                    'Standard Delivery (3-5 days)'
                  }</span>
                </div>
                <div class="info-row" style="border: none;">
                  <span class="info-label">Estimated Delivery:</span>
                  <span class="info-value">${formattedDelivery}</span>
                </div>
              </div>

              ${deliveryMethod !== 'pickup' ? `
              <div class="section">
                <div class="section-title">Shipping Address</div>
                <div class="address">
                  <strong>${shippingAddress.fullName}</strong><br>
                  ${shippingAddress.phone}<br>
                  ${shippingAddress.address}<br>
                  ${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.postcode}<br>
                  ${shippingAddress.country}
                </div>
              </div>
              ` : ''}

              <div class="section">
                <div class="section-title">Order Items</div>
                <table>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th style="text-align: center;">Qty</th>
                      <th style="text-align: right;">Price</th>
                      <th style="text-align: right;">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsHTML}
                  </tbody>
                </table>
              </div>

              <div class="section">
                <div class="section-title">Payment Summary</div>
                <div class="info-row">
                  <span class="info-label">Subtotal:</span>
                  <span class="info-value">RM${pricing.subtotal.toFixed(2)}</span>
                </div>
                ${pricing.mbaDiscount > 0 ? `
                <div class="info-row" style="color: #27ae60;">
                  <span class="info-label">🎁 Combo Discount:</span>
                  <span class="info-value">-RM${pricing.mbaDiscount.toFixed(2)}</span>
                </div>
                ` : ''}
                <div class="info-row">
                  <span class="info-label">Shipping Fee:</span>
                  <span class="info-value">${pricing.shippingFee === 0 ? 'FREE' : 'RM' + pricing.shippingFee.toFixed(2)}</span>
                </div>
                <div class="info-row" style="border: none; font-size: 18px; font-weight: 700; color: #6D957F; margin-top: 10px;">
                  <span>Total:</span>
                  <span>RM${pricing.total.toFixed(2)}</span>
                </div>
              </div>

              <div style="text-align: center; margin-top: 30px;">
                <p style="color: #7f8c8d; margin-bottom: 15px;">Track your order status anytime</p>
                <a href="http://localhost:3000/orders" class="button">View My Orders</a>
              </div>
            </div>

            <div class="footer">
              <p style="margin: 0 0 10px 0;"><strong>Niu Kee - Kedai Limau Tambun</strong></p>
              <p style="margin: 0;">Thank you for shopping with us!</p>
              <p style="margin: 10px 0 0 0; font-size: 12px;">
                Questions? Contact us at <a href="mailto:${process.env.EMAIL_USER}" style="color: #6D957F;">${process.env.EMAIL_USER}</a>
              </p>
            </div>
          </div>
        </body>
        </html>
      `;

      // Plain text version
      const textContent = `
Order Confirmation - Niu Kee

Thank you for your order, ${fullName}!

Order ID: ${orderId}
Order Date: ${formattedDate}
Delivery Method: ${deliveryMethod === 'pickup' ? 'Self Pickup' : deliveryMethod === 'express' ? 'Express Delivery' : 'Standard Delivery'}
Estimated Delivery: ${formattedDelivery}

${deliveryMethod !== 'pickup' ? `
Shipping Address:
${shippingAddress.fullName}
${shippingAddress.phone}
${shippingAddress.address}
${shippingAddress.city}, ${shippingAddress.state} ${shippingAddress.postcode}
${shippingAddress.country}
` : ''}

Order Items:
${items.map(item => `- ${item.productName} x${item.quantity} = RM${(item.price * item.quantity).toFixed(2)}`).join('\n')}

Payment Summary:
Subtotal: RM${pricing.subtotal.toFixed(2)}
${pricing.mbaDiscount > 0 ? `Combo Discount: -RM${pricing.mbaDiscount.toFixed(2)}\n` : ''}Shipping Fee: ${pricing.shippingFee === 0 ? 'FREE' : 'RM' + pricing.shippingFee.toFixed(2)}
Total: RM${pricing.total.toFixed(2)}

Track your order: http://localhost:3000/orders

Thank you for shopping with us!
Niu Kee - Kedai Limau Tambun
      `.trim();

      // Send email
      const info = await this.transporter.sendMail({
        from: `"Niu Kee" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: `Order Confirmation - ${orderId}`,
        text: textContent,
        html: htmlContent
      });

      console.log('✅ Order confirmation email sent:', info.messageId);
      return { success: true, messageId: info.messageId };

    } catch (error) {
      console.error('❌ Failed to send order confirmation email:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Test email configuration
   */
  async testConnection() {
    if (!this.transporter) {
      return { success: false, message: 'Email service not configured' };
    }

    try {
      await this.transporter.verify();
      console.log('✅ Email service connection verified');
      return { success: true, message: 'Email service is ready' };
    } catch (error) {
      console.error('❌ Email service connection failed:', error.message);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new EmailService();
