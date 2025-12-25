# 🔧 Email Verification Troubleshooting Guide

## ❌ Current Error
**"Error sending confirmation email"** - This means Supabase cannot send emails through your SMTP server.

---

## ✅ Step-by-Step Fix

### 1️⃣ **Verify Your SMTP Settings in Supabase**

Go to your Supabase Dashboard:
1. Navigate to **Authentication** → **Email Templates**
2. Scroll down to **SMTP Settings**
3. Click **Enable Custom SMTP**

### 2️⃣ **Configure SMTP for support@winwize.ng**

You need to get these details from your email hosting provider:

#### **Common Email Providers:**

**If using cPanel/Hosting Provider:**
- **SMTP Host**: `mail.winwize.ng` or `smtp.winwize.ng`
- **SMTP Port**: `587` (TLS) or `465` (SSL)
- **SMTP Username**: `support@winwize.ng`
- **SMTP Password**: Your email password
- **Encryption**: TLS (for port 587) or SSL (for port 465)

**If using Gmail (Google Workspace):**
- **SMTP Host**: `smtp.gmail.com`
- **SMTP Port**: `587`
- **SMTP Username**: `support@winwize.ng`
- **SMTP Password**: App-specific password (not your regular password)
- **Encryption**: TLS

**If using Outlook/Office 365:**
- **SMTP Host**: `smtp.office365.com`
- **SMTP Port**: `587`
- **SMTP Username**: `support@winwize.ng`
- **SMTP Password**: Your email password
- **Encryption**: TLS

### 3️⃣ **Set Sender Details**

In the same SMTP Settings section:
- **Sender Email**: `support@winwize.ng`
- **Sender Name**: `WinWize Support` or `WinWize`

### 4️⃣ **Test the Connection**

After saving your SMTP settings:
1. Click the **"Send Test Email"** button in Supabase
2. Enter your personal email
3. Check if you receive the test email
4. **Check spam folder** if you don't see it in inbox

---

## 🚨 Common Issues & Solutions

### Issue 1: "Authentication Failed"
**Solution**: 
- Double-check your email password
- If using Gmail, you need an **App Password**, not your regular password
- Enable "Less Secure Apps" or use OAuth2 if required by your provider

### Issue 2: "Connection Timeout"
**Solution**:
- Try port 465 instead of 587 (or vice versa)
- Check if your hosting provider blocks SMTP ports
- Contact your hosting provider to enable SMTP

### Issue 3: "Emails Go to Spam"
**Solution**:
- Add SPF record to your domain DNS
- Add DKIM record to your domain DNS
- Add DMARC record to your domain DNS
- Contact your hosting provider for help with these

### Issue 4: "Still Not Working"
**Solution**:
- Contact your email hosting provider support
- Ask them for the correct SMTP settings
- Ask them to verify your email account is set up correctly

---

## 📧 Alternative: Use Supabase Default Email (Temporary)

If you can't get SMTP working immediately, you can temporarily use Supabase's default email:

1. Go to **Authentication** → **Email Templates**
2. **Disable Custom SMTP**
3. This will use Supabase's email service (emails will come from noreply@mail.app.supabase.io)
4. This is fine for testing, but you should set up your own SMTP for production

---

## 🔍 How to Get Your SMTP Details

### If you have cPanel:
1. Log into your cPanel
2. Go to **Email Accounts**
3. Find `support@winwize.ng`
4. Click **"Connect Devices"** or **"Configure Email Client"**
5. You'll see the SMTP settings there

### If you don't have access:
Contact your hosting provider (the company where you registered winwize.ng) and ask:
- "What are the SMTP settings for support@winwize.ng?"
- They should provide: Host, Port, Username, Password, and Encryption type

---

## ✅ After SMTP is Working

Once you've configured SMTP correctly in Supabase:

1. **Test Signup**: Try creating a new account
2. **Check Email**: You should receive verification email within 1-2 minutes
3. **Check Spam**: If not in inbox, check spam/junk folder
4. **Verify**: Click the link in the email
5. **Sign In**: You should now be able to sign in

---

## 📞 Need Help?

If you're still having issues:
1. Check Supabase logs: Dashboard → Edge Functions → send-verification-email → Logs
2. Contact your email hosting provider
3. Share the exact error message from Supabase logs

---

**Remember**: The code is working perfectly. The issue is purely with SMTP configuration in Supabase. Once that's set up correctly, everything will work! 🎉
