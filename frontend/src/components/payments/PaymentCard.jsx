// PaymentCard.jsx with 3D Secure Support
import React, { memo, useState, useEffect } from 'react';
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js';

const PaymentCard = memo(({ webinarData, onPaymentSuccess, onPaymentError }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [cardFontSize, setCardFontSize] = useState('16px');
  const [authenticationStatus, setAuthenticationStatus] = useState('');

  useEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      if (w <= 360) setCardFontSize('13px');
      else if (w <= 420) setCardFontSize('14px');
      else if (w <= 768) setCardFontSize('15px');
      else setCardFontSize('16px');
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) {
      setError('Stripe has not loaded yet. Please wait.');
      return;
    }
    
    setIsProcessing(true);
    setError(null);
    setAuthenticationStatus('');

    try {
      // ✅ Step 1: Confirm the payment with card details
      setAuthenticationStatus('Verifying card details...');
      
      const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(
        webinarData.clientSecret,
        {
          payment_method: {
            card: elements.getElement(CardElement),
          }
        }
      );

      if (stripeError) {
        throw new Error(stripeError.message);
      }

      // ✅ Step 2: Handle different payment statuses
      if (paymentIntent) {
        switch (paymentIntent.status) {
          case 'requires_action':
          case 'requires_source_action':
            // 3D Secure authentication required
            setAuthenticationStatus('Waiting for bank authentication...');
            
            // This will trigger 3D Secure popup/redirect
            const { error: authError, paymentIntent: confirmedPayment } = 
              await stripe.confirmCardPayment(webinarData.clientSecret);
            
            if (authError) {
              throw new Error(authError.message);
            }
            
            if (confirmedPayment && confirmedPayment.status === 'succeeded') {
              setAuthenticationStatus('Payment authenticated successfully!');
              onPaymentSuccess(confirmedPayment.id);
            } else {
              throw new Error('Authentication failed or cancelled');
            }
            break;

          case 'succeeded':
            // Payment succeeded without additional authentication
            setAuthenticationStatus('Payment successful!');
            onPaymentSuccess(paymentIntent.id);
            break;

          case 'processing':
            setAuthenticationStatus('Payment is processing...');
            setError('Payment is being processed. Please wait.');
            setIsProcessing(false);
            break;

          case 'requires_payment_method':
            throw new Error('Payment failed. Please try a different card.');

          case 'canceled':
            throw new Error('Payment was cancelled.');

          default:
            throw new Error(`Unexpected payment status: ${paymentIntent.status}`);
        }
      } else {
        throw new Error('Payment not completed');
      }
    } catch (err) {
      console.error('Payment error:', err);
      const errorMsg = err.message || 'Payment failed';
      setError(errorMsg);
      setAuthenticationStatus('');
      onPaymentError && onPaymentError(errorMsg);
      setIsProcessing(false);
    }
  };

  const cardElementOptions = {
    style: {
      base: {
        fontSize: cardFontSize,
        color: '#fff',
        fontFamily: 'Arial, sans-serif',
        '::placeholder': { color: 'rgba(159,236,226,0.5)' },
        lineHeight: '1.4',
      },
      invalid: {
        color: '#ff6b6b',
        iconColor: '#ff6b6b',
      },
    },
    hidePostalCode: false,
  };

  return (
    <div className="payment-card-wrapper">
      <h2 className="pc-title">{webinarData.title}</h2>

      <div className="pc-price-row">
        <span>Amount</span>
        <span className="pc-amount">${webinarData.price}</span>
      </div>

      {/* ✅ 3D Secure Info Banner */}
      <div className="secure-auth-info">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
        <div>
          <strong>Secure Payment with 3D Secure</strong>
          <p>You may be asked to verify this payment with your bank via OTP/SMS</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="card-input-box" aria-label="Card details">
          <label className="card-label">Card Details</label>
          <div className="card-element-container">
            <CardElement options={cardElementOptions} />
          </div>
        </div>

        {/* ✅ Show authentication status */}
        {authenticationStatus && (
          <div className="auth-status" role="status">
            <span className="spinner-small" aria-hidden />
            {authenticationStatus}
          </div>
        )}

        {error && (
          <div className="pc-error" role="alert">{error}</div>
        )}

        <button
          type="submit"
          disabled={!stripe || isProcessing}
          className="pay-btn"
        >
          {isProcessing ? (
            <span className="processing">
              <span className="spinner" aria-hidden />
              PROCESSING PAYMENT...
            </span>
          ) : 'PAY SECURELY'}
        </button>
      </form>

      <div className="pc-secure">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
          <rect x="3" y="11" width="18" height="11" rx="2" stroke="currentColor" strokeWidth="2"/>
          <path d="M7 11V7C7 4.79086 8.79086 3 11 3H13C15.2091 3 17 4.79086 17 7V11" stroke="currentColor" strokeWidth="2"/>
        </svg>
        <span>Protected by Stripe & 3D Secure authentication</span>
      </div>

      <style>{`
        .payment-card-wrapper {
          background: rgba(6,20,22,0.90);
          border: 1px solid rgba(0,255,222,0.25);
          border-radius: 16px;
          padding: 28px;
          box-shadow: 0 24px 60px rgba(0,0,0,0.4), 0 8px 24px rgba(0,255,222,0.12) inset;
          margin-bottom: 32px;
          backdrop-filter: blur(10px);
        }

        .pc-title {
          color: #ccfff7;
          font-size: 20px;
          margin: 0 0 18px;
          text-align: center;
        }

        .pc-price-row {
          display:flex;
          justify-content:space-between;
          align-items:center;
          padding-bottom:12px;
          margin-bottom:16px;
          border-bottom:1px solid rgba(0,255,222,0.12);
          color: #9fece2;
        }
        .pc-amount { color: #fff; font-size: 28px; font-weight:700; }

        /* ✅ 3D Secure Info Banner */
        .secure-auth-info {
          display: flex;
          gap: 12px;
          background: rgba(0,255,222,0.08);
          border: 1px solid rgba(0,255,222,0.2);
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 18px;
          color: #9fece2;
          font-size: 13px;
          line-height: 1.4;
        }
        .secure-auth-info svg {
          flex-shrink: 0;
          margin-top: 2px;
          color: #00ffde;
        }
        .secure-auth-info strong {
          display: block;
          color: #ccfff7;
          margin-bottom: 4px;
        }
        .secure-auth-info p {
          margin: 0;
          opacity: 0.85;
        }

        .card-input-box {
          background: rgba(0,0,0,0.3);
          border: 1px solid rgba(0,255,222,0.12);
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 18px;
          box-sizing: border-box;
        }
        .card-label {
          display:block;
          color:#9fece2;
          font-size:13px;
          margin-bottom:8px;
          font-weight:500;
        }

        .card-element-container {
          width:100%;
          box-sizing: border-box;
          background: transparent;
          padding: 8px 6px;
          border-radius: 6px;
        }

        /* ✅ Authentication status indicator */
        .auth-status {
          display: flex;
          align-items: center;
          gap: 10px;
          background: rgba(0,255,222,0.08);
          border: 1px solid rgba(0,255,222,0.2);
          border-radius: 8px;
          padding: 12px;
          margin-bottom: 12px;
          color: #00ffde;
          font-size: 14px;
          font-weight: 500;
        }

        .spinner-small {
          width: 16px;
          height: 16px;
          border: 2px solid rgba(0,255,222,0.2);
          border-top-color: #00ffde;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        .pc-error {
          background: rgba(255,0,0,0.06);
          border: 1px solid rgba(255,0,0,0.16);
          border-radius: 8px;
          padding: 10px;
          margin-bottom: 12px;
          color: #ff6b6b;
          font-size: 13px;
        }

        .pay-btn {
          width:100%;
          background: #00ffde;
          color:#000;
          border:none;
          padding:14px 18px;
          font-size:15px;
          font-weight:700;
          border-radius:8px;
          cursor:pointer;
          text-transform:uppercase;
          letter-spacing:0.04em;
          box-shadow:0 4px 20px rgba(0,255,222,0.26);
          transition:transform .18s ease, box-shadow .18s ease;
        }
        .pay-btn:disabled { opacity:0.7; cursor:not-allowed; }
        .pay-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow:0 8px 30px rgba(0,255,222,0.35); }

        .pc-secure {
          display:flex;
          align-items:center;
          justify-content:center;
          gap:8px;
          color: rgba(159,236,226,0.6);
          font-size:12px;
          margin-top:12px;
        }

        .processing { display:flex; align-items:center; justify-content:center; gap:8px; }
        .spinner { width:16px; height:16px; border:2px solid rgba(0,0,0,0.18); border-top-color:#000; border-radius:50%; animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform:rotate(360deg); } }

        @media (max-width: 480px) {
          .payment-card-wrapper { padding: 18px; border-radius: 12px; }
          .pc-title { font-size: 18px; }
          .pc-amount { font-size: 22px; }
          .secure-auth-info { font-size: 12px; padding: 10px; }
          .card-input-box { padding: 10px; }
          .pay-btn { padding:12px 14px; font-size:14px; }
        }
      `}</style>
    </div>
  );
});

PaymentCard.displayName = 'PaymentCard';

export default PaymentCard;
