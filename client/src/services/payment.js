const SRC = 'https://checkout.razorpay.com/v1/checkout.js';

function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection.'));
    document.body.appendChild(s);
  });
}

/**
 * Opens Razorpay Checkout. Resolves with the signed payment response, or rejects with
 * { dismissed: true } when the customer closes the window, or an Error on payment failure.
 */
export async function openRazorpay(rz, user) {
  await loadScript();
  return new Promise((resolve, reject) => {
    const instance = new window.Razorpay({
      key: rz.key,
      order_id: rz.orderId,
      amount: rz.amount,
      currency: rz.currency,
      name: rz.name,
      description: rz.description,
      prefill: { name: user ? `${user.firstName} ${user.lastName}` : '', email: user?.email, contact: user?.phone },
      theme: { color: '#14403a' },
      handler: resolve,
      modal: { ondismiss: () => reject({ dismissed: true }) },
    });
    instance.on('payment.failed', (r) => reject(new Error(r.error?.description || 'Payment failed.')));
    instance.open();
  });
}
