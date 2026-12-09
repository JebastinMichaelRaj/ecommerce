const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../utils/logger');

const transporter = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null;

const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const layout = (title, body) => `<!doctype html><html><body style="margin:0;background:#eef2f0;font-family:Arial,Helvetica,sans-serif;color:#16211f">
<div style="max-width:560px;margin:0 auto;padding:24px"><div style="background:#14403a;color:#fff;padding:18px 24px;border-radius:8px 8px 0 0;font-size:20px;font-weight:bold">Hearth &amp; Hand</div>
<div style="background:#fff;padding:24px;border-radius:0 0 8px 8px"><h2 style="margin-top:0">${esc(title)}</h2>${body}</div></div></body></html>`;

/** Never throws: a failed email must not fail an order. */
async function sendMail({ to, subject, html }) {
  try {
    if (!transporter) {
      logger.info(`[email:dev] to=${to} subject="${subject}"`);
      return;
    }
    await transporter.sendMail({ from: env.emailFrom, to, subject, html });
  } catch (err) {
    logger.error(`Email to ${to} failed: ${err.message}`);
  }
}

const sendOrderConfirmation = (user, order) =>
  sendMail({
    to: user.email,
    subject: `Order ${order.orderNumber} confirmed`,
    html: layout(
      `Thanks, ${user.firstName}! Your order is confirmed.`,
      `<p>Order <b>${esc(order.orderNumber)}</b> · estimated delivery <b>${order.deliveryDate ? order.deliveryDate.toDateString() : 'soon'}</b></p>
       <table style="width:100%;border-collapse:collapse">${order.items.map((i) => `<tr><td style="padding:6px 0">${esc(i.name)} × ${i.quantity}</td><td style="text-align:right">${inr(i.price * i.quantity)}</td></tr>`).join('')}
       <tr><td style="padding-top:10px"><b>Total paid</b></td><td style="text-align:right;padding-top:10px"><b>${inr(order.totalAmount)}</b></td></tr></table>
       <p>We'll email you when it ships.</p>`
    ),
  });

const sendStatusUpdate = (user, order) =>
  sendMail({
    to: user.email,
    subject: `Order ${order.orderNumber} is ${order.status.toLowerCase()}`,
    html: layout(
      `Your order is ${order.status.toLowerCase()}`,
      `<p>Order <b>${esc(order.orderNumber)}</b> is now <b>${esc(order.status)}</b>.</p>${order.trackingNumber ? `<p>Tracking number: <b>${esc(order.trackingNumber)}</b></p>` : ''}`
    ),
  });

const sendPasswordReset = (user, link) =>
  sendMail({
    to: user.email,
    subject: 'Reset your Hearth & Hand password',
    html: layout('Reset your password', `<p>Use the button below within 1 hour. If you didn't ask for this, ignore this email.</p><p><a href="${esc(link)}" style="background:#14403a;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">Choose a new password</a></p>`),
  });

const sendBackInStock = (user, product) =>
  sendMail({
    to: user.email,
    subject: `${product.name} is back in stock`,
    html: layout('Back in stock', `<p><b>${esc(product.name)}</b> is available again. Stock is limited, so order soon.</p><p><a href="${esc(env.clientUrl.split(',')[0])}/products/${product._id}">View product</a></p>`),
  });

const sendRefundNotice = (user, order) =>
  sendMail({
    to: user.email,
    subject: `Refund started for ${order.orderNumber}`,
    html: layout('Your refund is on its way', `<p>We've started a refund of <b>${inr(order.totalAmount)}</b> for order <b>${esc(order.orderNumber)}</b>. It usually reaches your account in 5-7 business days.</p>`),
  });

module.exports = { sendMail, sendOrderConfirmation, sendStatusUpdate, sendPasswordReset, sendBackInStock, sendRefundNotice };
