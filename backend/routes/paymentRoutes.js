const express = require('express');
const router = express.Router();
const {
  createPaymentIntent,
  confirmPayment,
  getPaymentStatus
} = require('../controllers/paymentController');
const {
  validatePaymentIntent,
  validateConfirmPayment
} = require('../middleware/validatePayment');

/**
 * Payment Routes
 */

// POST /api/payment/create-intent
// Create Stripe Payment Intent
router.post('/create-intent', validatePaymentIntent, createPaymentIntent);

// POST /api/payment/confirm
// Confirm payment succeeded
router.post('/confirm', validateConfirmPayment, confirmPayment);

// GET /api/payment/status?email=user@example.com
// Check payment status by email
router.get('/status', getPaymentStatus);

module.exports = router;
