require('dotenv').config(); // Load env vars at the top of this file

const Stripe = require('stripe');

// Validate that the key exists
if (!process.env.STRIPE_SECRET_KEY) {
  console.error('❌ ERROR: STRIPE_SECRET_KEY is not defined in .env file');
  process.exit(1);
}

const stripe = Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * Stripe Configuration
 * Exports configured Stripe instance
 */

// Test connection
const testStripeConnection = async () => {
  try {
    const account = await stripe.accounts.retrieve();
    console.log('✅ Stripe Connected: Account Active' );
  } catch (error) {
    console.error('❌ Stripe Connection Error:', error.message);
  }
};

module.exports = { stripe, testStripeConnection };