# 🚀 BrainCash Live Deployment Setup Guide

## 📸 Screenshot This Guide for Later Reference

---

## 🔧 Step 1: Update Supabase Email Settings

### When to do this:
When you're ready to use your BrainCash email for user authentication

### Steps:
1. Go to your **Supabase Dashboard** (https://supabase.com/dashboard)
2. Select your BrainCash project
3. Click **Authentication** in the left sidebar
4. Click **Providers** tab
5. Click on **Email** provider
6. Scroll to **SMTP Settings**
7. Enable **Custom SMTP**
8. Enter your BrainCash email SMTP details:
   - **Host:** Your email provider's SMTP host (e.g., smtp.gmail.com)
   - **Port:** Usually 587 or 465
   - **Username:** Your BrainCash email address
   - **Password:** Your email password or app-specific password
   - **Sender Email:** Your BrainCash email
   - **Sender Name:** BrainCash
9. Click **Save**

### Test it:
- Try signing up a new user
- Check if verification email arrives from your BrainCash email

---

## 💳 Step 2: Add Paystack Live Secret Key

### When to do this:
When you're ready to accept real payments (currently using test keys)

### Steps:
1. Go to your **Paystack Dashboard** (https://dashboard.paystack.com)
2. Switch to **Live Mode** (toggle at top right)
3. Go to **Settings** → **API Keys & Webhooks**
4. Copy your **Live Secret Key** (starts with `sk_live_`)
5. Go to your **Supabase Dashboard**
6. Click **Edge Functions** in the left sidebar
7. Click **Manage secrets** button
8. Find the secret named `PAYSTACK_SECRET_KEY`
9. Click **Edit** (pencil icon)
10. Replace the test key with your **Live Secret Key**
11. Click **Save**

### Important Notes:
- ⚠️ **Never share your live secret key**
- ⚠️ Keep test keys for development
- ✅ Live keys start with `sk_live_`
- ✅ Test keys start with `sk_test_`

---

## 🌐 Step 3: Update Environment Variables (If Needed)

### When to do this:
If you need to update Supabase connection details

### Steps:
1. Open your project's `.env` file
2. Update these values if needed:
   ```
   VITE_PUBLIC_SUPABASE_URL=your_supabase_url
   VITE_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
3. Save the file
4. Restart your development server or redeploy

---

## 🎯 Step 4: Verify Everything Works

### Checklist:
- [ ] Users can sign up and receive verification emails
- [ ] Users can add funds via Paystack
- [ ] Payments are processed successfully
- [ ] Withdrawals work instantly
- [ ] Tournaments display correctly on homepage
- [ ] Admin panel shows all transactions
- [ ] All game modes are accessible

---

## 🛠️ Admin Panel Features

### What You Can Do:
1. **Users Management**
   - View all users
   - Lock/unlock accounts
   - View user details and balances
   - Delete users if needed

2. **Games Management**
   - Create new game types
   - Set entry fees and prize pools
   - Enable/disable games
   - Configure game settings per type

3. **Tournaments Management**
   - Create tournaments with custom questions
   - Set start time (end time auto-calculated)
   - Configure prize distribution (1st, 2nd, 3rd place percentages)
   - Manage tournament questions
   - Determine winners automatically
   - Process payouts

4. **Financial Management**
   - View all transactions (deposits, withdrawals, wins)
   - Approve/reject withdrawals
   - Track revenue and payouts
   - Monitor pending transactions

5. **Questions Bank**
   - Add new questions
   - Edit existing questions
   - Delete questions
   - Assign questions to tournaments

6. **Notifications**
   - Send notifications to all users
   - Send targeted notifications
   - Choose notification types (info, success, warning, error)

7. **Settings**
   - Configure question time limits
   - Set entry fees
   - Adjust prize pools
   - Set lifeline prices
   - Configure withdrawal limits and fees
   - Set signup and referral bonuses

---

## 📊 Understanding Admin Panel Status Fields

### User Status:
- **Active** - User can play games normally
- **Locked** - User cannot access their account (use for suspicious activity)
- **Verified** - User has completed KYC verification

### Transaction Status:
- **Completed** - Transaction successful, money transferred
- **Pending** - Waiting for admin approval (withdrawals)
- **Failed** - Transaction failed, money refunded if applicable

### Tournament Status:
- **Upcoming** - Tournament scheduled but not started
- **Active** - Tournament currently running
- **Completed** - Tournament finished, winners determined

### Game Status:
- **Active** - Game available for players
- **Inactive** - Game hidden from players

---

## 🎮 Tournament Setup Guide

### Creating a Tournament:
1. Go to **Admin Panel** → **Tournaments** tab
2. Click **Create Tournament**
3. Fill in details:
   - **Name:** Tournament title
   - **Description:** Brief description
   - **Game Type:** Quiz, Word Puzzle, or Archery
   - **Entry Fee:** Cost to join (₦0 for free)
   - **Prize Pool:** Total prize money
   - **Max Participants:** Maximum players allowed
   - **Start Time:** When tournament begins
   - **Total Questions:** Number of questions
   - **Question Time:** Seconds per question
4. Set **Prize Distribution:**
   - 1st Place: % of prize pool
   - 2nd Place: % of prize pool
   - 3rd Place: % of prize pool
   - (Must total 100%)
5. Click **Create Tournament**
6. Click **Manage Questions** to add questions
7. Tournament will automatically appear on homepage!

### End Time Calculation:
- **Automatically calculated** based on:
  - Start time
  - Number of questions
  - Time per question
- Example: 10 questions × 5 seconds = 50 seconds duration

---

## 💰 Prize Distribution Example

### If Prize Pool = ₦10,000:
- **1st Place (50%):** ₦5,000
- **2nd Place (30%):** ₦3,000
- **3rd Place (20%):** ₦2,000

### You can customize percentages:
- **Winner takes all:** 100%, 0%, 0%
- **Top 2 only:** 60%, 40%, 0%
- **Equal split:** 33.33%, 33.33%, 33.34%

---

## 🔒 Security Best Practices

### Do's:
✅ Use strong passwords for admin accounts
✅ Keep secret keys private
✅ Regularly monitor transactions
✅ Review user activity for suspicious behavior
✅ Test in test mode before going live
✅ Backup your database regularly

### Don'ts:
❌ Share admin credentials
❌ Expose secret keys in code
❌ Ignore suspicious transactions
❌ Skip KYC verification for large withdrawals
❌ Use test keys in production

---

## 📞 Support

### If You Need Help:
1. Check the FAQ page on your website
2. Review this setup guide
3. Contact Readdy.ai support
4. Check Supabase documentation
5. Check Paystack documentation

---

## ✅ Pre-Launch Checklist

Before going live, verify:
- [ ] Supabase email configured with BrainCash email
- [ ] Paystack live secret key added
- [ ] Test signup and email verification
- [ ] Test payment flow (add funds)
- [ ] Test withdrawal flow
- [ ] Test tournament creation
- [ ] Test game modes
- [ ] Admin panel accessible
- [ ] All transactions visible in admin
- [ ] Homepage displays tournaments correctly
- [ ] Mobile responsive design works
- [ ] Terms and Privacy pages updated
- [ ] Contact information correct

---

## 🎉 You're Ready to Launch!

Once all steps are complete, your BrainCash platform is ready for real users and real money!

**Good luck with your launch! 🚀**
