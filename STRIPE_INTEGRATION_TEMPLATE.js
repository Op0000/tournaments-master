/**
 * TEMPLATE: Stripe Integration
 * 
 * This is a template showing how to integrate Stripe with the premium system.
 * This is NOT included by default - use this as a guide for your own implementation.
 */

// ============================================
// SETUP (run once)
// ============================================

// 1. Install Stripe SDK
// npm install stripe

// 2. Add to .env
// STRIPE_SECRET_KEY=sk_test_...
// STRIPE_PUBLISHABLE_KEY=pk_test_...
// WEBHOOK_SECRET=whsec_...

// ============================================
// INITIALIZATION
// ============================================

import Stripe from "stripe";
import {
  createSubscriptionIntent,
  processSubscription,
  renewSubscription,
  markRenewalFailed
} from "../premium/billing.js";
import { PLAN_CONFIG } from "../premium/plans.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * Create a checkout session for upgrading to premium
 * @param {string} guildId - Guild ID
 * @param {string} planType - Plan type (starter, pro, elite)
 * @param {string} billingCycle - "monthly" or "weekly"
 * @returns {string} Checkout session URL
 */
export async function createCheckoutSession(guildId, planType, billingCycle = "monthly") {
  const config = PLAN_CONFIG[planType];
  const price = billingCycle === "monthly" ? config.monthlyPrice : config.weeklyPrice;

  // Create subscription intent first
  const intent = createSubscriptionIntent(guildId, planType, billingCycle);

  // Determine interval
  const interval = billingCycle === "monthly" ? "month" : "week";

  try {
    // Create or get product
    const products = await stripe.products.list({ limit: 100 });
    let product = products.data.find(p => p.metadata?.planType === planType);

    if (!product) {
      product = await stripe.products.create({
        name: `${config.name} Plan - Tournaments Master`,
        description: config.description,
        metadata: {
          planType,
          displayName: config.displayName
        }
      });
    }

    // Create or get price
    const prices = await stripe.prices.list({ product: product.id });
    let stripPrice = prices.data.find(
      p => p.billing_scheme === "per_unit" && p.recurring?.interval === interval
    );

    if (!stripPrice) {
      stripPrice = await stripe.prices.create({
        product: product.id,
        unit_amount: Math.round(price * 100), // Convert to cents
        currency: "usd",
        recurring: {
          interval: interval,
          interval_count: 1,
          trial_period_days: 7 // 7-day free trial
        }
      });
    }

    // Create checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price: stripPrice.id,
          quantity: 1
        }
      ],
      mode: "subscription",
      success_url: `https://yourdomain.com/premium/success?session_id={CHECKOUT_SESSION_ID}&guildId=${guildId}`,
      cancel_url: `https://yourdomain.com/premium/cancel?guildId=${guildId}`,
      customer_email: undefined, // Set if you have Discord user email
      metadata: {
        guildId,
        planType,
        billingCycle,
        intentId: intent.id
      }
    });

    return session.url;
  } catch (error) {
    console.error("Stripe checkout error:", error);
    throw error;
  }
}

/**
 * Handle Stripe webhook events
 * Set up endpoint: POST /webhook/stripe
 * Configure in Stripe dashboard with events:
 * - charge.succeeded
 * - invoice.payment_succeeded
 * - invoice.payment_failed
 * - customer.subscription.deleted
 */
export async function handleStripeWebhook(req, res) {
  const sig = req.headers["stripe-signature"];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.WEBHOOK_SECRET
    );
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return res.sendStatus(400);
  }

  try {
    switch (event.type) {
      case "invoice.payment_succeeded":
        await handleInvoicePaymentSucceeded(event.data.object);
        break;

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object);
        break;

      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object);
        break;

      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object);
        break;

      case "charge.refunded":
        await handleChargeRefunded(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    res.sendStatus(500);
  }
}

/**
 * Handle successful payment
 */
async function handleInvoicePaymentSucceeded(invoice) {
  const guildId = invoice.metadata?.guildId;
  const planType = invoice.metadata?.planType;
  const billingCycle = invoice.metadata?.billingCycle;

  if (!guildId || !planType) {
    console.warn("Missing metadata in invoice:", invoice.id);
    return;
  }

  // Process subscription with Stripe payment info
  processSubscription(guildId, planType, billingCycle, {
    method: "stripe",
    paymentId: invoice.payment_intent,
    invoiceId: invoice.id,
    amount: invoice.amount_paid,
    currency: invoice.currency
  });

  console.log(`✅ Subscription activated for guild ${guildId}`);

  // Send notification to guild (if you have a notifications system)
  // notifyGuild(guildId, "Premium activated!");
}

/**
 * Handle failed payment
 */
async function handleInvoicePaymentFailed(invoice) {
  const guildId = invoice.metadata?.guildId;

  if (!guildId) return;

  markRenewalFailed(guildId, `Stripe payment failed: ${invoice.payment_intent}`);

  console.warn(`❌ Payment failed for guild ${guildId}`);

  // Send notification to guild
  // notifyGuild(guildId, "Payment failed - please update your billing info");
}

/**
 * Handle subscription updated
 */
async function handleSubscriptionUpdated(subscription) {
  const guildId = subscription.metadata?.guildId;

  if (!guildId) return;

  console.log(`Updated subscription for guild ${guildId}`);

  // Could handle plan changes here
}

/**
 * Handle subscription cancelled
 */
async function handleSubscriptionDeleted(subscription) {
  const guildId = subscription.metadata?.guildId;

  if (!guildId) return;

  // Downgrade guild to free plan
  // setPremiumPlan(guildId, "free");

  console.log(`Cancelled subscription for guild ${guildId}`);

  // Send notification to guild
  // notifyGuild(guildId, "Your premium subscription has been cancelled");
}

/**
 * Handle refunds
 */
async function handleChargeRefunded(charge) {
  const invoice = await stripe.invoices.retrieve(charge.invoice);
  const guildId = invoice.metadata?.guildId;

  if (!guildId) return;

  console.log(`Refund processed for guild ${guildId}`);

  // Could log refund in billing history
}

/**
 * Verify a subscription is active in Stripe
 */
export async function verifySubscriptionActive(guildId, stripeSubscriptionId) {
  try {
    const subscription = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    return subscription.status === "active";
  } catch (error) {
    console.error("Error verifying subscription:", error);
    return false;
  }
}

/**
 * Cancel a subscription in Stripe
 */
export async function cancelStripeSubscription(stripeSubscriptionId) {
  try {
    const deletedSubscription = await stripe.subscriptions.del(stripeSubscriptionId);
    return deletedSubscription;
  } catch (error) {
    console.error("Error cancelling subscription:", error);
    throw error;
  }
}

/**
 * Get customer billing history
 */
export async function getCustomerBillingHistory(stripeCustomerId, limit = 10) {
  try {
    const invoices = await stripe.invoices.list({
      customer: stripeCustomerId,
      limit
    });

    return invoices.data.map(invoice => ({
      id: invoice.id,
      date: new Date(invoice.created * 1000),
      amount: invoice.amount_paid,
      status: invoice.status,
      paid: invoice.paid,
      url: invoice.hosted_invoice_url
    }));
  } catch (error) {
    console.error("Error fetching billing history:", error);
    return [];
  }
}

/**
 * Update payment method
 */
export async function updatePaymentMethod(guildId, stripeCustomerId, paymentMethodId) {
  try {
    const customer = await stripe.customers.update(stripeCustomerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId
      }
    });

    return customer;
  } catch (error) {
    console.error("Error updating payment method:", error);
    throw error;
  }
}

/**
 * Schedule renewal reminder (use with cron job)
 * Run this daily to send reminders 7 days before expiration
 */
export async function sendRenewalReminders() {
  // This would scan all guilds and send reminders
  // Implementation depends on your guild storage system

  console.log("Would send renewal reminders here");
}

/**
 * Process auto-renewals (use with cron job)
 * Run this daily/weekly to renew subscriptions
 */
export async function processAutoRenewals() {
  // This would scan all active subscriptions due for renewal
  // and trigger Stripe billing

  console.log("Would process auto-renewals here");
}

// ============================================
// EXPRESS ROUTES (example)
// ============================================

/*
import express from "express";

const router = express.Router();

// Create checkout
router.post("/checkout", async (req, res) => {
  const { guildId, plan, billingCycle } = req.body;

  try {
    const url = await createCheckoutSession(guildId, plan, billingCycle);
    res.json({ checkoutUrl: url });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Webhook endpoint
router.post("/webhook", express.raw({type: "application/json"}), (req, res) => {
  handleStripeWebhook(req, res);
});

export default router;
*/

// ============================================
// DISCORD BOT INTEGRATION (example)
// ============================================

/*
// In your premium.js command:

import { createCheckoutSession } from "../stripe/integration.js";

case "upgrade":
  const plan = interaction.options.getString("plan");
  
  try {
    const checkoutUrl = await createCheckoutSession(guildId, plan, "monthly");
    
    return interaction.reply({
      content: `Click here to complete your purchase:\n${checkoutUrl}`,
      ephemeral: true
    });
  } catch (error) {
    return interaction.reply("Error creating checkout session");
  }
  break;
*/

export default {
  createCheckoutSession,
  handleStripeWebhook,
  verifySubscriptionActive,
  cancelStripeSubscription,
  getCustomerBillingHistory,
  updatePaymentMethod,
  sendRenewalReminders,
  processAutoRenewals
};
