import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const authHelpers = {
  signIn: async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        if (error.message.includes('Email not confirmed')) {
          throw new Error('EMAIL_NOT_VERIFIED');
        }
        throw error;
      }

      return data;
    } catch (error: any) {
      console.error('Sign in error:', error);
      throw error;
    }
  },

  signUp: async (email: string, password: string, fullName: string, phone: string) => {
    try {
      console.log('🔄 Creating account for:', email);
      
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            phone: phone,
          },
          emailRedirectTo: `${window.location.origin}/email-verified`,
          // ✅ Disable email confirmation - users can log in immediately
          emailConfirmation: false,
        },
      });

      if (error) {
        console.error('❌ Signup error:', error);
        
        if (error.message.includes('already registered') || error.message.includes('User already registered')) {
          throw new Error('This email is already registered');
        }
        
        throw error;
      }

      if (!data.user) {
        throw new Error('Failed to create account');
      }

      console.log('✅ Account created successfully');
      return data;
    } catch (error: any) {
      console.error('Signup error:', error);
      throw error;
    }
  },

  signOut: async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Sign out error:', error);
        throw error;
      }
      console.log('✅ Signed out successfully');
    } catch (error: any) {
      console.error('Sign out error:', error);
      throw error;
    }
  },

  resetPassword: async (email: string) => {
    try {
      console.log('🔄 Sending password reset via Edge Function to:', email);
      
      // Call the Edge Function that uses SMTP
      const response = await fetch(`${supabaseUrl}/functions/v1/send-password-reset-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({ email }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        console.error('❌ Edge Function error:', result);
        throw new Error(result.error || 'Failed to send password reset email');
      }

      console.log('✅ Password reset email sent successfully via SMTP');
      return result;
    } catch (error: any) {
      console.error('Reset password error:', error);
      throw error;
    }
  },

  updateProfileVerification: async (userId: string) => {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ email_verified: true })
        .eq('id', userId);
      
      if (error) {
        console.error('Error updating profile verification:', error);
      }
    } catch (error) {
      console.error('Error in updateProfileVerification:', error);
    }
  },

  resendVerificationEmail: async (email: string) => {
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email,
      });

      if (error) {
        throw error;
      }
    } catch (error: any) {
      console.error('Error resending verification email:', error);
      throw error;
    }
  },

  getCurrentUser: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  },

  getProfile: async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (error) {
      // ✅ FIX: If profile doesn't exist, create it automatically
      if (error.code === 'PGRST116') {
        console.log('Profile not found, creating new profile...');
        
        // Get user data from auth
        const { data: { user } } = await supabase.auth.getUser();
        
        if (user) {
          // Generate referral code
          const generateReferralCode = () => {
            const random = Math.random().toString(36).substring(2, 8).toUpperCase();
            return `USER${random}`;
          };
          
          // Create new profile
          const { data: newProfile, error: createError } = await supabase
            .from('profiles')
            .insert([
              {
                id: userId,
                full_name: user.user_metadata?.full_name || 'User',
                email: user.email,
                phone: user.user_metadata?.phone || '',
                referral_code: generateReferralCode(),
                wallet_balance: 0,
                total_earnings: 0,
                games_played: 0,
                games_won: 0,
                email_verified: user.email_confirmed_at != null,
              },
            ])
            .select()
            .single();
          
          if (createError) {
            console.error('Error creating profile:', createError);
            return null;
          }
          
          console.log('✅ Profile created successfully');
          return newProfile;
        }
      }
      
      console.error('Error fetching profile:', error);
      return null;
    }
    
    return data;
  }
};

// ✅ ADD: Admin settings helper
export const adminSettings = {
  getSetting: async (key: string): Promise<string | null> => {
    try {
      const { data, error } = await supabase
        .from('admin_settings')
        .select('setting_value')
        .eq('setting_key', key)
        .single();

      if (error) {
        console.error(`Error fetching setting ${key}:`, error);
        return null;
      }

      // ✅ FIX: Handle JSONB data type - extract the actual value
      return data?.setting_value || null;
    } catch (error) {
      console.error(`Error in getSetting for ${key}:`, error);
      return null;
    }
  }
};

const authService = {
  // ✅ NEW: Reset password request
  resetPassword: async (email: string) => {
    try {
      console.log('🔄 Attempting to send password reset email to:', email);
      console.log('🔗 Redirect URL:', `${window.location.origin}/reset-password`);
      
      const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`
      });

      if (error) {
        console.error('❌ Reset password error details:', {
          message: error.message,
          status: error.status,
          name: error.name,
          fullError: error
        });
        
        // Check for specific error types
        if (error.message.includes('rate limit') || error.message.includes('Rate limit')) {
          throw new Error('RATE_LIMIT');
        } else if (error.message.includes('SMTP') || error.message.includes('email') || error.message.includes('Email')) {
          console.error('📧 Email service error - check Supabase email settings');
          throw new Error('EMAIL_SERVICE_ERROR');
        } else if (error.message.includes('not found') || error.message.includes('User not found')) {
          // Don't reveal if email exists for security
          console.log('✅ Password reset request processed (email may not exist)');
          return { success: true, email };
        } else {
          console.error('🔴 Unknown error:', error.message);
          throw new Error('UNKNOWN_ERROR');
        }
      }

      console.log('✅ Password reset email sent successfully');
      console.log('📧 Check inbox and spam folder for:', email);
      return { success: true, email };
    } catch (error: any) {
      console.error('❌ Reset password catch error:', error);
      
      // Re-throw with specific error codes
      if (error.message === 'RATE_LIMIT' || error.message === 'EMAIL_SERVICE_ERROR' || error.message === 'UNKNOWN_ERROR') {
        throw error;
      }
      
      throw new Error('UNKNOWN_ERROR');
    }
  }
};

export default authService;
