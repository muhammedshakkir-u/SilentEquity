// WebinarPayment.jsx
import React, { useState, useCallback } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import {
  AnimatedBackground,
  PaymentCard,
  ContactInfo,
  SuccessScreen,
  UserDetailsForm
} from '../components/payments';

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

// ✅ Use live API base URL from environment (automatically picks .env.production)
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

const WebinarPayment = () => {
  const [step, setStep] = useState('details');
  const [userDetails, setUserDetails] = useState(null);
  const [clientSecret, setClientSecret] = useState('');
  const [paymentIntentId, setPaymentIntentId] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const webinarData = {
    title: "The Silent Equity Webinar",
    price: 4.5
  };

  const handleUserDetailsSubmit = useCallback(async (formData) => {
    setIsLoading(true);
    setError(null);
    try {
      // ✅ Updated to use live API_BASE_URL
      const response = await fetch(`${API_BASE_URL}/payment/create-intent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.message || 'Failed to create payment intent');
      setUserDetails(formData);
      setClientSecret(data.clientSecret);
      setPaymentIntentId(data.paymentIntentId);
      setStep('payment');
    } catch (err) {
      console.error('❌ Error creating payment intent:', err);
      setError(err.message);
      alert('Error: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handlePaymentSuccess = useCallback(async (stripePaymentIntentId) => {
    try {
      // ✅ Updated to use live API_BASE_URL
      const response = await fetch(`${API_BASE_URL}/payment/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentIntentId: stripePaymentIntentId })
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.message || 'Failed to confirm payment');
      setMeetingLink(data.meetingLink);
      setStep('success');
    } catch (err) {
      console.error('❌ Error confirming payment:', err);
      alert('Payment successful but confirmation failed. Please contact support.');
    }
  }, []);

  const handlePaymentError = useCallback((errorMessage) => {
    setError(errorMessage);
  }, []);

  const handleDashboard = useCallback(() => {
    window.location.href = '/dashboard';
  }, []);

  const handleBack = useCallback(() => {
    setStep('details');
    setClientSecret('');
    setPaymentIntentId('');
  }, []);

  if (step === 'success') {
    return (
      <main style={{
        minHeight: '100vh',
        background: '#000',
        position: 'relative',
        overflowX: 'hidden'
      }}>
        <AnimatedBackground />
        <SuccessScreen
          meetingLink={meetingLink}
          onDashboard={handleDashboard}
        />
      </main>
    );
  }

  return (
    <main style={{
      minHeight: '100vh',
      background: '#000',
      position: 'relative',
      overflowX: 'hidden',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif'
    }}>
      <AnimatedBackground />

      <section style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '0px 20px 60px',
        position: 'relative',
        zIndex: 1
      }}>
        <div style={{ maxWidth: '760px', width: '100%', position: 'relative' }}>
          {/* Header layout */}
          <header className="page-header" role="banner" aria-label="Payment header">
            <div className="header-left">
              {step === 'payment' && (
                <button
                  onClick={handleBack}
                  className="back-btn"
                  aria-label="Go back"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                    <path
                      d="M15 19L8 12l7-7"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="back-label">Back</span>
                </button>
              )}
            </div>

            <div className="header-center">
              <h1 className="page-title">
                {step === 'details' ? 'SECURE YOUR SPOT' : 'COMPLETE PAYMENT'}
              </h1>
              <p className="page-sub">
                {step === 'details'
                  ? 'Enter your details to continue'
                  : 'Complete payment to get instant access'}
              </p>
            </div>

            <div className="header-right" aria-hidden />
          </header>

          {/* Content */}
          {step === 'details' && (
            <>
              <UserDetailsForm
                onSubmit={handleUserDetailsSubmit}
                isLoading={isLoading}
              />
              <ContactInfo />
            </>
          )}

          {step === 'payment' && clientSecret && (
            <Elements stripe={stripePromise} options={{ clientSecret }}>
              <PaymentCard
                webinarData={{
                  ...webinarData,
                  clientSecret
                }}
                onPaymentSuccess={handlePaymentSuccess}
                onPaymentError={handlePaymentError}
              />
              <ContactInfo />
            </Elements>
          )}
        </div>
      </section>

      <style>{`
        .page-header {
          display: grid;
          grid-template-columns: min-content 1fr min-content;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
          padding: 6px 4px;
        }
        .header-left { display: flex; align-items: center; justify-content: flex-start; }
        .header-center { text-align: center; }
        .header-right { width: 48px; }

        .page-title {
          font-size: clamp(28px, 6.5vw, 48px);
          margin: 0 0 6px;
          color: #fff;
          font-weight: 700;
          text-transform: uppercase;
          line-height: 1.05;
        }
        .page-sub {
          margin: 0;
          color: #9fece2;
          font-size: 15px;
        }
        .back-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: rgba(0,0,0,0.35);
          border: 1px solid rgba(0,255,222,0.12);
          color: #00ffde;
          padding: 8px 12px;
          border-radius: 10px;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
          transition: all .12s ease;
        }
        .back-btn:focus { outline: 2px solid rgba(0,255,222,0.28); outline-offset: 2px; }
        .back-label { color: #bff6ea; display: inline-block; }

        @media (max-width: 420px) {
          .back-label { display: none; }
          .back-btn { padding: 8px; border-radius: 8px; }
          .header-right { width: 36px; }
        }

        @media (min-width: 768px) {
          .back-btn { padding: 10px 14px; border-radius: 12px; }
        }

        * { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
      `}</style>
    </main>
  );
};

export default WebinarPayment;
