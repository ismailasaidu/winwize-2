# 📋 KYC VERIFICATION ADMIN GUIDE

## 🎯 What is KYC and Why It's Important

**KYC (Know Your Customer)** is a verification process that confirms the identity of users before they can withdraw funds from the platform.

### Why KYC is Required:
1. **Fraud Prevention** - Stops fake accounts from withdrawing money
2. **Legal Compliance** - Required by Nigerian financial regulations
3. **Security** - Protects both users and the platform
4. **Trust** - Builds credibility with verified users
5. **Risk Management** - Prevents money laundering and suspicious activities

---

## 🔍 How to Access KYC Verifications

1. Log in to **Admin Panel** (`/admin`)
2. Click on **"Users"** tab
3. Look for users with KYC status badges:
   - 🟡 **Pending** - Waiting for your review
   - 🟢 **Approved** - Already verified
   - 🔴 **Rejected** - Previously rejected
   - ⚪ **Not Submitted** - User hasn't submitted KYC yet

---

## ✅ What to Check When Approving KYC

### **Step 1: Verify Personal Information**
Check that the user has provided:
- ✅ **Full Name** (must match ID exactly)
- ✅ **Date of Birth** (must be 18+ years old)
- ✅ **Phone Number** (valid 11-digit Nigerian number)
- ✅ **Residential Address** (complete and realistic)

### **Step 2: Verify Identity Documents**
The user must provide **ONE** of the following:
- **NIN (National Identification Number)** - 11 digits
- **Driver's License Number**
- **Voter's Card Number**
- **International Passport Number**

**What to Check:**
- ✅ ID number format is correct
- ✅ ID type matches the number provided
- ✅ Name on ID matches the name in profile

### **Step 3: Optional - BVN Verification**
If user provided **BVN (Bank Verification Number)**:
- ✅ Should be 11 digits
- ✅ Can be used for faster verification
- ⚠️ **Note:** BVN is optional but recommended

---

## ✅ WHEN TO APPROVE KYC

**Approve if:**
1. ✅ All required fields are filled correctly
2. ✅ Name matches across all documents
3. ✅ User is 18+ years old
4. ✅ Phone number is valid Nigerian number (11 digits)
5. ✅ Address looks realistic and complete
6. ✅ ID number format is correct for the ID type
7. ✅ No suspicious or fake information

---

## ❌ WHEN TO REJECT KYC

**Reject if:**
1. ❌ Missing required information
2. ❌ Name doesn't match ID
3. ❌ User is under 18 years old
4. ❌ Phone number is invalid
5. ❌ Address is incomplete or fake
6. ❌ ID number format is wrong
7. ❌ Suspicious or fraudulent information
8. ❌ Duplicate account detected

**When rejecting, always provide a clear reason so the user can fix it!**

---

## 📝 How to Approve/Reject KYC in Admin Panel

### **Method 1: From Users Tab**
1. Go to **Admin Panel** → **Users** tab
2. Find user with "Pending" KYC status
3. Click **"View Details"** button (eye icon)
4. Review all KYC information
5. Click **"Approve KYC"** or **"Reject KYC"**
6. If rejecting, enter reason for rejection

### **Method 2: Direct Database Access**
1. Go to **Supabase Dashboard**
2. Navigate to **Table Editor** → **kyc_verifications**
3. Find the user's KYC record
4. Change **status** field to:
   - `approved` - User can now withdraw
   - `rejected` - User must resubmit
   - `pending` - Still under review

---

## 🔐 KYC and Withdrawal Connection

### **How KYC Protects Withdrawals:**

1. **User tries to withdraw** → System checks KYC status
2. **If KYC not submitted** → User is redirected to KYC page
3. **If KYC pending** → User must wait for admin approval
4. **If KYC rejected** → User must fix issues and resubmit
5. **If KYC approved** → Withdrawal proceeds normally

### **Backend Protection:**
The withdrawal Edge Function (`process-instant-withdrawal`) automatically checks KYC status before processing any withdrawal. Even if someone bypasses the frontend, the backend will block them.

---

## 📊 KYC Verification Checklist

Use this checklist when reviewing each KYC submission:

```
□ Full name provided and matches ID
□ Date of birth provided (user is 18+)
□ Valid 11-digit phone number
□ Complete residential address
□ Valid ID type selected
□ ID number format is correct
□ BVN provided (optional but recommended)
□ No duplicate accounts detected
□ No suspicious information
□ All information looks legitimate
```

---

## 🚨 Red Flags to Watch For

**Reject immediately if you see:**
- 🚩 Fake or random names (e.g., "Test User", "John Doe")
- 🚩 Invalid phone numbers (e.g., all zeros, repeated digits)
- 🚩 Incomplete addresses (e.g., just "Lagos")
- 🚩 Wrong ID number formats
- 🚩 Age under 18 years
- 🚩 Multiple accounts with same details
- 🚩 Suspicious patterns (e.g., many accounts from same IP)

---

## 💡 Best Practices

1. **Review KYC submissions daily** - Don't keep users waiting too long
2. **Be thorough but fair** - Verify carefully but don't reject unnecessarily
3. **Provide clear rejection reasons** - Help users fix their mistakes
4. **Keep records** - Document any suspicious patterns
5. **Stay updated** - Know the latest ID formats and regulations

---

## 📞 Common Questions

### Q: How long should KYC approval take?
**A:** Ideally within 24-48 hours. Faster is better for user experience.

### Q: Can users withdraw without KYC?
**A:** No. The system blocks all withdrawals until KYC is approved.

### Q: What if user provides wrong information?
**A:** Reject with clear reason. User can resubmit with correct info.

### Q: Is BVN mandatory?
**A:** No, it's optional. But it helps verify identity faster.

### Q: Can I approve KYC without all documents?
**A:** No. All required fields must be filled correctly.

---

## 🎯 Summary

**KYC is essential for:**
- ✅ Preventing fraud
- ✅ Legal compliance
- ✅ Protecting user accounts
- ✅ Building trust
- ✅ Secure withdrawals

**Your role as admin:**
- 🔍 Review submissions carefully
- ✅ Approve legitimate users quickly
- ❌ Reject suspicious submissions
- 📝 Provide clear feedback
- 🛡️ Protect the platform

---

**Remember:** KYC verification is the first line of defense against fraud. Take it seriously, but also be fair to legitimate users who want to withdraw their winnings! 🎯
