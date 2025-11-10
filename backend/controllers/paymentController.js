const { stripe } = require('../config/stripe');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { sendPaymentConfirmationEmail } = require('../utils/email');

/**
 * Create Payment Intent with 3D Secure Authentication
 * Step 1: Initialize payment with mandatory authentication
 */
exports.createPaymentIntent = async (req, res) => {
  try {
    const { name, email, phone } = req.body;   

    // Validate input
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

    // Get or create user
    let user = await User.findOne({ email: email.toLowerCase() });
    
    if (!user) {
      user = new User({
        name,
        email: email.toLowerCase(),
        phone
      });
      await user.save();
      console.log('✅ New user created:', email);
    } else {
      // Update user details if changed
      user.name = name;
      user.phone = phone;
      await user.save();
      console.log('✅ User updated:', email);
    }

const amount = Math.round((parseFloat(process.env.WEBINAR_PRICE) || 4.5) * 100);

const paymentIntent = await stripe.paymentIntents.create({
  amount,
  currency: 'usd',
  // let Stripe choose payment methods automatically
  automatic_payment_methods: { enabled: true },
  // prefer automatic 3DS handling rather than forcing 'any'
  payment_method_options: {
    card: {
      request_three_d_secure: 'automatic'
    }
  },
  metadata: {
    userId: user._id.toString(),
    userName: name,
    userEmail: email,
    userPhone: phone,
    webinarTitle: 'Silent Edge Execution Masterclass'
  },
  description: 'Silent Edge Execution Masterclass Registration'
});


      // Note: return_url is not needed here - Stripe Elements handles 3D Secure automatically
     // Create pending payment record
    const payment = new Payment({
      user: user._id,
      userName: name,
      userEmail: email,
      userPhone: phone,
      stripePaymentIntentId: paymentIntent.id,
      amount: amount,
      currency: 'usd',
      status: 'pending',
      webinarTitle: 'Silent Equity Webinar '
    });

    await payment.save();
    console.log('✅ Payment intent created with 3D Secure:', paymentIntent.id);

    res.status(200).json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: amount,
      requiresAuthentication: true // Flag to inform frontend
    });

  } catch (error) {
    console.error('❌ Create payment intent error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create payment intent',
      error: error.message
    });
  }
};

/**
 * Confirm Payment
 * Step 2: Verify payment succeeded after 3D Secure authentication
 */
exports.confirmPayment = async (req, res) => {
  try {
    const { paymentIntentId } = req.body;

    if (!paymentIntentId) {
      return res.status(400).json({
        success: false,
        message: 'Payment Intent ID is required'
      });
    }

    // Retrieve payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    // ✅ Handle different payment statuses
    if (paymentIntent.status === 'requires_action' || paymentIntent.status === 'requires_source_action') {
      return res.status(200).json({
        success: false,
        requiresAction: true,
        message: 'Payment requires additional authentication',
        status: paymentIntent.status
      });
    }

    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({
        success: false,
        message: 'Payment not completed',
        status: paymentIntent.status
      });
    }

    // Find and update payment record
    const payment = await Payment.findOne({ stripePaymentIntentId: paymentIntentId });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: 'Payment record not found'
      });
    }

    // Check if already processed
    if (payment.status === 'succeeded') {
      return res.status(200).json({
        success: true,
        message: 'Payment already processed',
        meetingLink: payment.meetingLink,
        alreadyProcessed: true
      });
    }

    // Update payment record
    payment.status = 'succeeded';
    payment.paidAt = new Date();
    payment.meetingLink = process.env.WEBINAR_MEETING_LINK;
    payment.stripeChargeId = paymentIntent.latest_charge;
    payment.paymentMethod = paymentIntent.payment_method_types[0];

    await payment.save();

    // Update user's registered webinars
    const user = await User.findById(payment.user);
    if (!user.registeredWebinars.includes(payment._id)) {
      user.registeredWebinars.push(payment._id);
      await user.save();
    }

    console.log('✅ Payment confirmed after 3D Secure:', paymentIntentId);

    // ✅ Get Stripe receipt URL
    let receiptUrl = null;
    if (paymentIntent.latest_charge) {
      try {
        const charge = await stripe.charges.retrieve(paymentIntent.latest_charge);
        receiptUrl = charge.receipt_url;
        console.log('✅ Receipt URL generated:', receiptUrl);
      } catch (error) {
        console.error('⚠️ Could not retrieve receipt URL:', error.message);
      }
    }

    // Send confirmation email with receipt
    const emailData = {
      userName: payment.userName,
      userEmail: payment.userEmail,
      amount: payment.amount,
      meetingLink: payment.meetingLink,
      webinarTitle: payment.webinarTitle,
      receiptUrl: receiptUrl,
      paymentId: payment._id.toString(),
      transactionId: paymentIntent.latest_charge,
      paidAt: payment.paidAt
    };

    await sendPaymentConfirmationEmail(emailData);
    console.log('✅ Confirmation email with receipt sent to:', payment.userEmail);

    res.status(200).json({
      success: true,
      message: 'Payment confirmed successfully',
      meetingLink: payment.meetingLink,
      payment: {
        id: payment._id,
        amount: payment.amount,
        status: payment.status,
        paidAt: payment.paidAt
      }
    });

  } catch (error) {
    console.error('❌ Confirm payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to confirm payment',
      error: error.message
    });
  }
};

/**
 * Get Payment Status
 * Check if user has already paid
 */
exports.getPaymentStatus = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const payment = await Payment.findOne({
      userEmail: email.toLowerCase(),
      status: 'succeeded'
    }).sort({ paidAt: -1 });

    if (!payment) {
      return res.status(200).json({
        success: true,
        hasPaid: false
      });
    }

    res.status(200).json({
      success: true,
      hasPaid: true,
      meetingLink: payment.meetingLink,
      paidAt: payment.paidAt
    });

  } catch (error) {
    console.error('❌ Get payment status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get payment status',
      error: error.message
    });
  }
};
