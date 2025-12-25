# 📧 Complete Email Setup Guide for WinWize with Supabase

This guide will walk you through **every single step** to set up a custom email address (like `noreply@winwize.ng`) and connect it to Supabase for sending verification emails.

---

## 📋 **What You'll Need**

1. A domain name (e.g., `winwize.ng`)
2. Access to your domain's DNS settings
3. A Supabase project
4. An email service provider (we'll use **Resend** - it's free and easy)

---

## 🎯 **Step 1: Choose Your Email Service Provider**

For this guide, we'll use **Resend** because it's:
- ✅ Free tier (3,000 emails/month)
- ✅ Easy to set up
- ✅ Works perfectly with Supabase
- ✅ No credit card required for free tier

**Alternative options:**
- SendGrid (10,000 emails/month free)
- AWS SES (very cheap, but more complex)
- Mailgun (5,000 emails/month free)

---

## 🚀 **Step 2: Set Up Resend Account**

### 2.1 Create Resend Account

1. Go to https://resend.com
2. Click **"Sign Up"**
3. Enter your email and create a password
4. Verify your email address
5. Log in to your Resend dashboard

### 2.2 Get Your API Key

1. In Resend dashboard, click **"API Keys"** in the left sidebar
2. Click **"Create API Key"**
3. Name it: `WinWize Supabase`
4. Select permission: **"Sending access"**
5. Click **"Add"**
6. **COPY THE API KEY** - you'll need this later
   - It looks like: `re_123abc456def789ghi`
   - ⚠️ **Save it somewhere safe - you can't see it again!**

---

## 🌐 **Step 3: Add Your Domain to Resend**

### 3.1 Add Domain

1. In Resend dashboard, click **"Domains"** in the left sidebar
2. Click **"Add Domain"**
3. Enter your domain: `winwize.ng`
4. Click **"Add"**

### 3.2 Verify Domain Ownership

Resend will show you **DNS records** you need to add. You'll see something like this:

```
Type: TXT
Name: _resend
Value: resend-verify=abc123xyz456
```

**Keep this page open** - you'll need these records in the next step.

---

## 🔧 **Step 4: Configure DNS Records**

Now you need to add DNS records to your domain. The process varies by provider:

### 4.1 Find Your DNS Provider

Where did you buy your domain? Common providers:
- **Namecheap**
- **GoDaddy**
- **Cloudflare**
- **Google Domains**
- **Vercel**

### 4.2 Add DNS Records

I'll show you how for **Namecheap** (most common). For others, the process is similar.

#### **For Namecheap:**

1. Log in to Namecheap
2. Go to **Domain List**
3. Click **"Manage"** next to your domain
4. Click **"Advanced DNS"** tab
5. Click **"Add New Record"**

Now add **ALL** the records Resend showed you:

#### **Record 1: Domain Verification (TXT)**
```
Type: TXT Record
Host: _resend
Value: resend-verify=abc123xyz456
TTL: Automatic
```

#### **Record 2: SPF (TXT)**
```
Type: TXT Record
Host: @
Value: v=spf1 include:resend.com ~all
TTL: Automatic
```

#### **Record 3: DKIM (TXT)**
```
Type: TXT Record
Host: resend._domainkey
Value: (long string provided by Resend)
TTL: Automatic
```

#### **Record 4: DMARC (TXT)**
```
Type: TXT Record
Host: _dmarc
Value: v=DMARC1; p=none; rua=mailto:dmarc@winwize.ng
TTL: Automatic
```

#### **Record 5: MX (Mail Exchange)**
```
Type: MX Record
Host: @
Value: feedback-smtp.resend.com
Priority: 10
TTL: Automatic
```

6. Click **"Save All Changes"**

#### **For Cloudflare:**

1. Log in to Cloudflare
2. Select your domain
3. Click **"DNS"** in the left sidebar
4. Click **"Add record"**
5. Add each record as shown above
6. Make sure **Proxy status** is set to **"DNS only"** (gray cloud)

#### **For GoDaddy:**

1. Log in to GoDaddy
2. Go to **My Products**
3. Click **"DNS"** next to your domain
4. Click **"Add"** for each record
5. Add all records as shown above

### 4.3 Wait for DNS Propagation

⏰ **DNS changes can take 5 minutes to 48 hours to propagate**
- Usually takes 15-30 minutes
- You can check status at: https://dnschecker.org

---

## ✅ **Step 5: Verify Domain in Resend**

1. Go back to Resend dashboard
2. Click **"Domains"**
3. Click **"Verify"** next to your domain
4. If DNS records are correct, you'll see: ✅ **"Verified"**
5. If not verified yet, wait 15-30 minutes and try again

---

## 🔗 **Step 6: Connect Resend to Supabase**

### 6.1 Get Your Resend SMTP Credentials

Resend provides SMTP credentials:

```
SMTP Host: smtp.resend.com
SMTP Port: 465 (SSL) or 587 (TLS)
SMTP Username: resend
SMTP Password: (Your Resend API Key from Step 2.2)
```

### 6.2 Configure Supabase Email Settings

1. Go to your Supabase project dashboard
2. Click **"Authentication"** in the left sidebar
3. Click **"Email Templates"**
4. Scroll down to **"SMTP Settings"**
5. Click **"Enable Custom SMTP"**

### 6.3 Enter SMTP Details

Fill in the form:

```
Sender email: noreply@winwize.ng
Sender name: WinWize

SMTP Host: smtp.resend.com
SMTP Port: 587
SMTP Username: resend
SMTP Password: re_123abc456def789ghi (your Resend API key)

Enable TLS: ✅ Yes
```

6. Click **"Save"**

---

## 📝 **Step 7: Customize Email Templates**

### 7.1 Update Email Templates in Supabase

1. In Supabase dashboard, go to **Authentication** → **Email Templates**
2. You'll see templates for:
   - **Confirm signup**
   - **Magic Link**
   - **Change Email Address**
   - **Reset Password**

### 7.2 Customize "Confirm Signup" Template

Click **"Confirm signup"** and replace with:

```html
<h2>Welcome to WinWize! 🎮</h2>

<p>Hi there,</p>

<p>Thanks for signing up! Click the button below to verify your email address and start playing:</p>

<p>
  <a href="{{ .ConfirmationURL }}" 
     style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
    Verify Email Address
  </a>
</p>

<p>Or copy and paste this link into your browser:</p>
<p>{{ .ConfirmationURL }}</p>

<p>This link expires in 24 hours.</p>

<p>If you didn't create an account, you can safely ignore this email.</p>

<p>
  Best regards,<br>
  The WinWize Team
</p>
```

### 7.3 Customize "Reset Password" Template

Click **"Reset Password"** and replace with:

```html
<h2>Reset Your WinWize Password 🔐</h2>

<p>Hi there,</p>

<p>We received a request to reset your password. Click the button below to create a new password:</p>

<p>
  <a href="{{ .ConfirmationURL }}" 
     style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: bold;">
    Reset Password
  </a>
</p>

<p>Or copy and paste this link into your browser:</p>
<p>{{ .ConfirmationURL }}</p>

<p>This link expires in 1 hour.</p>

<p>If you didn't request a password reset, you can safely ignore this email.</p>

<p>
  Best regards,<br>
  The WinWize Team
</p>
```

4. Click **"Save"** for each template

---

## 🧪 **Step 8: Test Email Sending**

### 8.1 Test Signup Email

1. Go to your WinWize website
2. Click **"Sign Up"**
3. Enter a test email address (use your real email)
4. Fill in the form and submit
5. Check your inbox for the verification email

### 8.2 What to Check

✅ **Email arrives** (check spam folder too)
✅ **Sender shows**: `WinWize <noreply@winwize.ng>`
✅ **Email looks good** (formatting, links work)
✅ **Verification link works** (click it and verify account)

### 8.3 If Email Doesn't Arrive

**Check these things:**

1. **Spam folder** - Check your spam/junk folder
2. **DNS records** - Verify all DNS records are correct at https://dnschecker.org
3. **Resend domain status** - Make sure domain shows "Verified" in Resend
4. **Supabase logs** - Check Supabase logs for errors:
   - Go to Supabase → **Logs** → **Auth Logs**
5. **SMTP credentials** - Double-check SMTP settings in Supabase

---

## 🔍 **Step 9: Monitor Email Delivery**

### 9.1 Check Resend Dashboard

1. Go to Resend dashboard
2. Click **"Emails"** in the left sidebar
3. You'll see all sent emails with status:
   - ✅ **Delivered** - Email sent successfully
   - ⏳ **Queued** - Email is being sent
   - ❌ **Bounced** - Email failed (invalid address)
   - 📧 **Opened** - Recipient opened the email

### 9.2 Set Up Email Notifications

1. In Resend, click **"Settings"**
2. Click **"Webhooks"**
3. Add webhook URL to get notified of bounces/complaints
4. This helps you monitor email health

---

## 🎨 **Step 10: Advanced Customization (Optional)**

### 10.1 Add Logo to Emails

Update your email templates to include your logo:

```html
<div style="text-align: center; margin-bottom: 20px;">
  <img src="https://yourdomain.com/logo.png" 
       alt="WinWize Logo" 
       style="width: 150px; height: auto;">
</div>
```

### 10.2 Add Footer with Social Links

```html
<div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; color: #6b7280; font-size: 14px;">
  <p>Follow us on social media:</p>
  <p>
    <a href="https://twitter.com/winwise" style="margin: 0 10px;">Twitter</a>
    <a href="https://facebook.com/winwise" style="margin: 0 10px;">Facebook</a>
    <a href="https://instagram.com/winwise" style="margin: 0 10px;">Instagram</a>
  </p>
  <p>© 2024 WinWize. All rights reserved.</p>
  <p>
    <a href="https://winwise.ng/privacy" style="color: #6b7280;">Privacy Policy</a> | 
    <a href="https://winwise.ng/terms" style="color: #6b7280;">Terms of Service</a>
  </p>
</div>
```

---

## 🛡️ **Step 11: Email Deliverability Best Practices**

### 11.1 Warm Up Your Domain

When you first start sending emails:
- Start with **small volumes** (10-20 emails/day)
- Gradually increase over 2-3 weeks
- This builds your sender reputation

### 11.2 Monitor Bounce Rate

- Keep bounce rate **below 5%**
- Remove invalid email addresses
- Use email validation before signup

### 11.3 Avoid Spam Triggers

**Don't use these words in subject lines:**
- FREE, WINNER, CASH PRIZE, URGENT
- All caps: "VERIFY YOUR EMAIL"
- Too many exclamation marks!!!

**Good subject lines:**
- "Verify your WinWize account"
- "Welcome to WinWize"
- "Reset your password"

---

## 📊 **Step 12: Troubleshooting Common Issues**

### Issue 1: Emails Going to Spam

**Solutions:**
1. Check SPF, DKIM, DMARC records are correct
2. Warm up your domain (send gradually)
3. Ask users to add `noreply@winwize.ng` to contacts
4. Improve email content (less promotional language)

### Issue 2: Emails Not Sending

**Solutions:**
1. Check Supabase logs for errors
2. Verify SMTP credentials are correct
3. Check Resend API key is valid
4. Ensure domain is verified in Resend

### Issue 3: Slow Email Delivery

**Solutions:**
1. Check Resend status page: https://status.resend.com
2. Verify DNS records have propagated
3. Check your internet connection
4. Contact Resend support if persistent

---

## 📞 **Step 13: Getting Help**

### Resend Support
- Documentation: https://resend.com/docs
- Discord: https://resend.com/discord
- Email: support@resend.com

### Supabase Support
- Documentation: https://supabase.com/docs/guides/auth/auth-smtp
- Discord: https://discord.supabase.com
- GitHub: https://github.com/supabase/supabase

### DNS Help
- DNS Checker: https://dnschecker.org
- MX Toolbox: https://mxtoolbox.com

---

## ✅ **Final Checklist**

Before going live, verify:

- [ ] Domain verified in Resend
- [ ] All DNS records added and propagated
- [ ] SMTP configured in Supabase
- [ ] Email templates customized
- [ ] Test emails sent and received
- [ ] Emails not going to spam
- [ ] Verification links work correctly
- [ ] Password reset emails work
- [ ] Sender name shows correctly
- [ ] Email formatting looks good on mobile

---

## 🎉 **You're Done!**

Your custom email system is now set up! Users will receive professional emails from `noreply@winwize.ng` when they:
- Sign up for an account
- Reset their password
- Change their email address
- Receive notifications

**Next Steps:**
1. Monitor email delivery in Resend dashboard
2. Adjust email templates based on user feedback
3. Set up email analytics to track open rates
4. Consider adding transactional emails for game wins, withdrawals, etc.

---

## 💡 **Pro Tips**

1. **Use a subdomain for emails**: `mail.winwise.ng` instead of `winwise.ng` to protect your main domain reputation
2. **Set up DMARC reporting**: Get weekly reports on email authentication
3. **Create email templates for all user actions**: Welcome, game win, withdrawal processed, etc.
4. **A/B test subject lines**: See what gets better open rates
5. **Keep emails simple**: Plain text + one CTA button works best

---

**Need more help?** Feel free to ask! 🚀
