# MFA & Billing Setup Guide

**Date:** May 18, 2026  
**Issues:** MFA login blocked + pricing/billing integration questions

---

## ⚠️ CRITICAL ISSUE: MFA Login Problem

### Your Problem

You have a **6-digit MFA code** but there's **nowhere to enter it** on the login page. You're locked out because:

1. You enter email + password
2. Login fails ("blocked due to security policy")
3. No MFA code input field appears
4. You have the 6-digit code but can't use it

### Root Cause

**The MFA input step is MISSING from the login flow.**

The login page at `veklom.com/login` only shows:
- Email field
- Password field
- "Sign in" button

It should show a **second screen after password** asking for your 6-digit code, but that step isn't appearing.

### Why This Happened

The login page loads a React workspace bundle that handles the MFA flow. The MFA code input is part of the React app, not the static HTML. If the React app has a bug or the MFA route isn't working, you'll be stuck.

### How MFA Should Work

**Normal Flow:**
1. Enter email + password → Click "Sign in"
2. **Backend returns: "MFA required" response**
3. **Frontend shows: MFA code input (6 digits)**
4. Enter your 6-digit code → Submit
5. Backend validates code → You're logged in

**Your Broken Flow:**
1. Enter email + password → Click "Sign in"
2. Backend returns: "Wrong password" OR "Account locked"
3. **MFA code input never appears**
4. You're stuck

---

## 🛠️ IMMEDIATE FIX: Get Back Into Your Account

### Option 1: Use "Forgot Password" (RECOMMENDED)

1. Go to https://veklom.com/login
2. Click **"Forgot password"**
3. Enter your email
4. Check your email for reset link
5. Click link → Set new password
6. **This should bypass MFA temporarily**

⚠️ **If this doesn't work**, the password reset flow may also be broken.

### Option 2: Disable MFA via Backend API

From your API surface documentation, you have:

```
POST /auth/mfa/enable  (Auth required)
```

But there's **NO** `/auth/mfa/disable` endpoint listed.

**This is a problem.** You need:
```
POST /auth/mfa/disable
DELETE /auth/mfa
```

Without this, users who lose MFA access are **permanently locked out**.

### Option 3: Direct Database Access (Admin Only)

If you have database access:

1. Connect to your PostgreSQL/Supabase database
2. Find your user in the `users` or `auth.users` table
3. Set `mfa_enabled = false` or delete the `mfa_secret`
4. Try logging in again with just password

### Option 4: Backend Admin Override

Create an admin API endpoint:

```javascript
// Admin-only endpoint
POST /admin/users/{user_id}/disable-mfa
```

This requires:
- Admin authentication
- User ID
- Disables MFA for that user

---

## 🐛 BUG: Missing MFA Code Input in Login Flow

### What's Wrong

The workspace React app at `/workspace-assets/index-BoJ5MDDe.js` (loaded by `/login/index.html`) is **not rendering the MFA code input** after password submission.

### Expected Behavior

When backend returns:
```json
{
  "status": "mfa_required",
  "message": "Enter your 6-digit code",
  "mfa_token": "temp_session_token"
}
```

The frontend should:
1. Hide email/password form
2. Show MFA code input (6 digits)
3. Show "Verify" button
4. On submit: `POST /auth/mfa/verify` with code + mfa_token

### Why It's Not Working

**Possible causes:**

1. **Backend not returning `mfa_required` status**
   - Backend rejects login entirely instead of asking for MFA
   - Check backend logs: Does it recognize MFA is enabled?

2. **Frontend not handling `mfa_required` response**
   - React code missing MFA flow logic
   - Check browser console for errors

3. **Account locked due to failed attempts**
   - You tried wrong password multiple times
   - Backend locked the account before MFA step

### How to Fix

Add MFA input handling to the workspace React app:

```javascript
// In login component
const handleLogin = async (email, password) => {
  const response = await fetch('https://api.veklom.com/api/v1/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  
  const data = await response.json();
  
  // CHECK FOR MFA REQUIRED
  if (data.status === 'mfa_required' || data.mfa_required === true) {
    // Show MFA input screen
    setShowMFAInput(true);
    setMFAToken(data.mfa_token);
    return;
  }
  
  // Normal login
  if (data.token) {
    localStorage.setItem('veklom_token', data.token);
    window.location.href = '/workspace-app#/overview';
  }
};

const handleMFASubmit = async (code) => {
  const response = await fetch('https://api.veklom.com/api/v1/auth/mfa/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mfa_token: mfaToken,
      code: code
    })
  });
  
  const data = await response.json();
  
  if (data.token) {
    localStorage.setItem('veklom_token', data.token);
    window.location.href = '/workspace-app#/overview';
  }
};
```

---

## 💳 BILLING SETUP: Operating Reserve Model

### How Your Pricing Works

Veklom uses an **Operating Reserve** model, NOT subscriptions.

**Pricing Tiers:**

| Tier | Activation Fee | Minimum Reserve | Total Upfront |
|------|---------------|-----------------|---------------|
| **Evaluate** | $0 | $0 | **$0** |
| **Founding** | $395 | $150 | **$545** |
| **Standard** | $795 | $300 | **$1,095** |
| **Regulated** | $2,500+ | $2,500 | **$5,000+** |

### What is an Operating Reserve?

From your pricing page:

> "A USD-denominated balance used for governed execution, exports, and evidence work. It makes budget control explicit before AI runs."

**Key Points:**
- It's a **prepaid balance** (like a wallet)
- You fund it once, use it for AI runs
- It **does NOT expire**
- It's **NOT a subscription** (no monthly charges)

### How Billing Works

**Step 1: Customer Signs Up**
- Selects tier (Founding, Standard, or Regulated)
- Pays activation fee + minimum reserve via Stripe

**Step 2: Funds Go Into Operating Reserve**
- Reserve balance stored in database
- Example: Founding tier = $150 reserve credit

**Step 3: Customer Uses Veklom**
- Runs Playground test → Costs $0.40
- Runs UACP compile → Costs $2.00
- Runs pipeline → Costs $0.40/endpoint

**Step 4: Costs Deducted From Reserve**
- After each run, cost deducted automatically
- Example: $150 reserve - $0.40 = $149.60 remaining

**Step 5: Customer Tops Up When Low**
- Reserve gets low (e.g., $20 left)
- Customer adds funds via Stripe
- Uses API: `POST /wallet/topup/checkout`

### API Endpoints for Billing

From your API surface:

```
# Check Balance
GET /wallet/balance  (Auth required)
Returns: { "balance": 149.60, "currency": "USD" }

# Top Up Reserve
POST /wallet/topup/checkout  (Auth required)
Body: { "amount": 100.00 }
Returns: { "checkout_url": "https://checkout.stripe.com/..." }

# Get Subscription Plans (for activation tiers)
GET /subscriptions/plans  (Public)
Returns: [
  { "name": "Founding", "activation_fee": 395, "min_reserve": 150 },
  { "name": "Standard", "activation_fee": 795, "min_reserve": 300 },
  ...
]
```

### Is Automatic Deduction Set Up?

**YES**, but you need to implement it in your backend.

**How it works:**

1. **Before AI Run:**
   - Check user's wallet balance
   - Estimate cost (use `POST /ai/predict-cost`)
   - If balance < cost → Reject with "Insufficient funds"

2. **After AI Run:**
   - Calculate actual cost
   - Deduct from wallet: `UPDATE wallets SET balance = balance - cost WHERE user_id = ?`
   - Log transaction in audit table

3. **Budget Rules:**
   - User can set limits: `POST /budget/rules`
   - Example: "Max $10/day per user"
   - Backend enforces before execution

### Backend Code Example

```javascript
// Before executing AI request
app.post('/api/v1/exec', async (req, res) => {
  const userId = req.user.id;
  
  // 1. Check wallet balance
  const wallet = await db.query(
    'SELECT balance FROM wallets WHERE user_id = $1',
    [userId]
  );
  
  if (wallet.balance <= 0) {
    return res.status(402).json({
      error: 'Insufficient funds',
      message: 'Please top up your Operating Reserve',
      balance: wallet.balance,
      topup_url: '/billing#/topup'
    });
  }
  
  // 2. Predict cost
  const estimatedCost = await predictCost(req.body);
  
  if (wallet.balance < estimatedCost) {
    return res.status(402).json({
      error: 'Insufficient funds',
      estimated_cost: estimatedCost,
      current_balance: wallet.balance,
      needed: estimatedCost - wallet.balance
    });
  }
  
  // 3. Execute AI request
  const result = await executeAI(req.body);
  const actualCost = result.cost;
  
  // 4. Deduct from wallet
  await db.query(
    'UPDATE wallets SET balance = balance - $1 WHERE user_id = $2',
    [actualCost, userId]
  );
  
  // 5. Log transaction
  await db.query(
    'INSERT INTO transactions (user_id, type, amount, description) VALUES ($1, $2, $3, $4)',
    [userId, 'debit', actualCost, `AI execution: ${req.body.model}`]
  );
  
  // 6. Return result
  res.json({
    result: result.output,
    cost: actualCost,
    remaining_balance: wallet.balance - actualCost
  });
});
```

---

## 📊 Pricing Page Integration

### Is Your Pricing Page Correct?

**YES**, your pricing page at `veklom.com/pricing` is **well-structured** and shows:

✅ Clear tier structure (Evaluate, Founding, Standard, Regulated)  
✅ Upfront costs (activation fee + minimum reserve)  
✅ Per-event pricing (e.g., Playground run = $0.40)  
✅ Operating Reserve explanation  
✅ FAQ section ("What is an Operating Reserve?", "Do reserves expire?")  

### What You Need to Add

**1. Stripe Integration for Activation**

When user clicks "Create workspace" or tier button:

```javascript
// Frontend
const handleSelectTier = async (tier) => {
  // tier = 'founding' | 'standard' | 'regulated'
  
  const response = await fetch('https://api.veklom.com/api/v1/subscriptions/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({
      plan: tier,
      success_url: 'https://veklom.com/workspace-app#/overview',
      cancel_url: 'https://veklom.com/pricing'
    })
  });
  
  const { checkout_url } = await response.json();
  window.location.href = checkout_url;  // Redirect to Stripe
};
```

**2. Stripe Webhook Handler**

When payment succeeds:

```javascript
// Backend webhook
app.post('/webhooks/stripe', async (req, res) => {
  const event = req.body;
  
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const userId = session.metadata.user_id;
    const tier = session.metadata.plan;
    
    // Get tier details
    const plans = {
      founding: { activation: 395, reserve: 150 },
      standard: { activation: 795, reserve: 300 },
      regulated: { activation: 2500, reserve: 2500 }
    };
    
    // Create wallet with initial reserve
    await db.query(
      'INSERT INTO wallets (user_id, balance) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET balance = balance + $2',
      [userId, plans[tier].reserve]
    );
    
    // Activate workspace
    await db.query(
      'UPDATE users SET tier = $1, activated = true WHERE id = $2',
      [tier, userId]
    );
    
    // Send confirmation email
    await sendEmail(userId, 'Welcome to Veklom!');
  }
  
  res.json({ received: true });
});
```

**3. Top-Up Flow**

In workspace app, when balance is low:

```javascript
// Frontend: Billing page
const handleTopUp = async (amount) => {
  const response = await fetch('https://api.veklom.com/api/v1/wallet/topup/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    },
    body: JSON.stringify({ amount })
  });
  
  const { checkout_url } = await response.json();
  window.location.href = checkout_url;
};
```

---

## ✅ CHECKLIST: What You Need to Do

### Immediate (Get Back Into Your Account)

- [ ] Try "Forgot password" flow
- [ ] If that fails, disable MFA via database
- [ ] If that fails, create admin MFA disable endpoint
- [ ] Test login flow to verify MFA code input appears

### Short Term (Fix MFA Bug)

- [ ] Add MFA code input screen to workspace React app
- [ ] Add `POST /auth/mfa/verify` endpoint handler
- [ ] Add `POST /auth/mfa/disable` endpoint for emergencies
- [ ] Add "Lost MFA device?" recovery flow
- [ ] Test full MFA flow end-to-end

### Medium Term (Complete Billing Integration)

- [ ] Add Stripe checkout for activation tiers
- [ ] Add Stripe webhook handler for payment success
- [ ] Implement wallet balance checks before AI execution
- [ ] Implement automatic cost deduction after AI runs
- [ ] Add wallet top-up flow in workspace
- [ ] Add budget rules enforcement
- [ ] Add transaction history page
- [ ] Add low-balance warnings

### Long Term (Full Billing Features)

- [ ] Add invoice generation
- [ ] Add usage analytics dashboard
- [ ] Add cost breakdown per service
- [ ] Add team billing (shared wallet)
- [ ] Add enterprise invoicing (PO, NET-30)
- [ ] Add budget alerts via email/Slack

---

## 🚨 CRITICAL MISSING ENDPOINTS

### MFA Management

You have:
```
POST /auth/mfa/enable  ✅
```

You're missing:
```
POST /auth/mfa/disable      ❌ (CRITICAL)
POST /auth/mfa/verify       ❌ (CRITICAL)
POST /auth/mfa/backup-codes ❌ (Important)
GET  /auth/mfa/status       ❌ (Nice to have)
```

### Billing/Wallet

You have:
```
GET  /wallet/balance         ✅
POST /wallet/topup/checkout  ✅
GET  /subscriptions/plans    ✅
```

You're missing:
```
GET  /wallet/transactions    ❌ (Important)
GET  /wallet/usage-history   ❌ (Important)
POST /subscriptions/activate ❌ (CRITICAL for first payment)
POST /budget/alerts          ❌ (Nice to have)
```

---

## 📝 SUMMARY

### Your MFA Problem

**Issue:** Login page doesn't show MFA code input field  
**Cause:** React app missing MFA flow logic  
**Fix:** Add MFA code input screen + `/auth/mfa/verify` endpoint  
**Workaround:** Use "Forgot password" or disable MFA via database  

### Your Billing Question

**Question:** "Is pricing set up to automatically deduct?"

**Answer:** 
- **Pricing page**: ✅ YES, correctly shows Operating Reserve model
- **Automatic deduction**: ❌ NO, you need to implement it in backend
- **Stripe integration**: ❌ MISSING, need to add checkout flow
- **Wallet system**: 🟡 PARTIALLY, API endpoints exist but need implementation

**What's Needed:**
1. Stripe checkout for activation payment
2. Stripe webhook to credit reserve after payment
3. Backend logic to deduct costs after each AI run
4. Top-up flow when balance gets low

Your pricing model is **correct and well-designed**. You just need to wire up the backend to actually charge the wallet and integrate Stripe for payments.

---

**Status:** ⚠️ **BLOCKED — Need MFA Fix + Billing Implementation**  
**Priority:** 🔴 **HIGH — You can't log in without MFA fix**  

*Report Generated: May 18, 2026*
