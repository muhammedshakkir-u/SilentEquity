/**
 * Payment Validation Middleware
 * Validates payment request data
 */

exports.validatePaymentIntent = (req, res, next) => {
  const { name, email, phone } = req.body;

  // Check required fields
  if (!name || !email || !phone) {
    return res.status(400).json({
      success: false,
      message: 'Name, email, and phone are required'
    });
  }

  // Validate email format
  const emailRegex = /^\S+@\S+\.\S+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid email format'
    });
  }

  // Validate name (at least 2 characters)
  if (name.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Name must be at least 2 characters long'
    });
  }

  // Validate phone (basic check)
  const phoneRegex = /^[0-9+\-\s()]{10,}$/;
  if (!phoneRegex.test(phone)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid phone number format'
    });
  }

  next();
};

exports.validateConfirmPayment = (req, res, next) => {
  const { paymentIntentId } = req.body;

  if (!paymentIntentId) {
    return res.status(400).json({
      success: false,
      message: 'Payment Intent ID is required'
    });
  }

  if (!paymentIntentId.startsWith('pi_')) {
    return res.status(400).json({
      success: false,
      message: 'Invalid Payment Intent ID format'
    });
  }

  next();
};  