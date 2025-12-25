import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WithdrawalRequest {
  amount: number;
  bankCode: string;
  accountNumber: string;
  accountName: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // ✅ V19: Extract JWT token properly
    const authHeader = req.headers.get('Authorization');
    console.log('🔐 ========== AUTH CHECK V19 ==========');
    console.log('🔐 Authorization Header Present:', !!authHeader);

    if (!authHeader) {
      console.log('❌ CRITICAL: No authorization header found');
      return new Response(JSON.stringify({ 
        error: 'Authentication failed. Please log in again.',
        errorType: 'NO_AUTH_HEADER',
        details: 'No authorization header'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      });
    }

    // ✅ V19: Extract the JWT token from "Bearer <token>"
    const token = authHeader.replace('Bearer ', '');
    console.log('🔐 Token extracted, length:', token.length);

    // ✅ V19: Create Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    
    console.log('🔐 Creating Supabase client with service role...');
    
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    // ✅ V19: Verify JWT token manually
    console.log('🔐 Verifying JWT token...');
    const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);

    console.log('🔐 ========== AUTH RESULT V19 ==========');
    console.log('🔐 User Found:', !!user);
    console.log('🔐 User ID:', user?.id);
    console.log('🔐 Auth Error:', authError?.message);

    if (authError || !user) {
      console.log('❌ AUTHENTICATION FAILED');
      console.log('❌ Error:', authError?.message);
      return new Response(JSON.stringify({ 
        error: 'Authentication failed. Please log in again.',
        errorType: 'AUTH_FAILED',
        details: authError?.message || 'Invalid token'
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      });
    }

    console.log('✅ User authenticated successfully:', user.id);
    console.log('✅ User email:', user.email);

    const { amount, bankCode, accountNumber, accountName }: WithdrawalRequest = await req.json();

    console.log('💰 ========== WITHDRAWAL REQUEST V19 ==========');
    console.log('💰 User ID:', user.id);
    console.log('💰 Requested Amount:', amount);
    console.log('💰 Bank Code:', bankCode);
    console.log('💰 Account Number:', accountNumber);
    console.log('💰 Account Name:', accountName);

    // Validate amount
    const withdrawAmount = Number(amount);
    if (isNaN(withdrawAmount) || withdrawAmount < 500) {
      console.log('❌ Invalid amount:', withdrawAmount);
      return new Response(
        JSON.stringify({ 
          error: 'Minimum withdrawal is ₦500',
          errorType: 'INVALID_AMOUNT'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    // ✅ Fetch user profile - checking balance
    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      console.log('❌ Profile fetch error:', profileError);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to fetch user profile',
          errorType: 'PROFILE_ERROR'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      );
    }

    console.log('🔍 ========== CHECKING BALANCE V19 ==========');
    console.log('🔍 Total Winnings (Balance):', profile.total_winnings);

    // ✅ V19: Check if user has enough balance INCLUDING ₦10 Paystack fee
    const PAYSTACK_FEE = 10;
    const currentBalance = Number(profile.total_winnings) || 0;
    const totalRequired = withdrawAmount + PAYSTACK_FEE;

    console.log('💰 ========== BALANCE CALCULATION V19 ==========');
    console.log('💰 Current Balance:', currentBalance);
    console.log('💰 Withdrawal Amount:', withdrawAmount);
    console.log('💰 Paystack Fee:', PAYSTACK_FEE);
    console.log('💰 Total Required:', totalRequired);
    console.log('💰 Has Enough?', currentBalance >= totalRequired);

    // ✅ V19: Validate user has enough balance for withdrawal + fee
    if (currentBalance < totalRequired) {
      const errorMsg = `Insufficient balance. You need ₦${totalRequired.toLocaleString()} (₦${withdrawAmount.toLocaleString()} withdrawal + ₦${PAYSTACK_FEE} fee), but you have ₦${currentBalance.toLocaleString()}`;
      console.log('❌ BALANCE CHECK FAILED:', errorMsg);
      return new Response(
        JSON.stringify({ 
          error: errorMsg,
          errorType: 'INSUFFICIENT_BALANCE',
          debug: {
            currentBalance,
            withdrawAmount,
            fee: PAYSTACK_FEE,
            totalRequired,
            shortfall: totalRequired - currentBalance,
          }
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    console.log('✅ Balance check passed! User has enough for withdrawal + fee');

    // Check KYC status
    const { data: kycData } = await supabaseClient
      .from('kyc_verifications')
      .select('status')
      .eq('user_id', user.id)
      .single();

    if (!kycData || kycData.status !== 'approved') {
      return new Response(
        JSON.stringify({ 
          error: 'KYC verification required. Please complete KYC verification first.',
          errorType: 'KYC_NOT_APPROVED'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    const paystackSecretKey = Deno.env.get('PAYSTACK_SECRET_KEY');
    if (!paystackSecretKey) {
      console.log('❌ Paystack secret key not configured');
      return new Response(
        JSON.stringify({ 
          error: 'Payment service not configured',
          errorType: 'CONFIG_ERROR'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      );
    }

    // ✅ V19: DEDUCT TOTAL AMOUNT (withdrawal + fee) FROM USER BALANCE FIRST
    const newBalance = currentBalance - totalRequired;
    console.log('💰 Deducting total amount from balance:', currentBalance, '->', newBalance);

    const { error: updateError } = await supabaseClient
      .from('profiles')
      .update({ total_winnings: newBalance })
      .eq('id', user.id);

    if (updateError) {
      console.log('❌ Balance update error:', updateError);
      return new Response(
        JSON.stringify({ 
          error: 'Failed to update balance',
          errorType: 'UPDATE_ERROR'
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      );
    }

    console.log('✅ Balance deducted successfully! New balance:', newBalance);

    // Create transfer recipient
    console.log('📤 Creating Paystack recipient...');
    const recipientResponse = await fetch('https://api.paystack.co/transferrecipient', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'nuban',
        name: accountName,
        account_number: accountNumber,
        bank_code: bankCode,
        currency: 'NGN',
      }),
    });

    const recipientData = await recipientResponse.json();
    console.log('📤 Recipient response:', recipientData);

    if (!recipientData.status) {
      console.log('❌ PAYSTACK RECIPIENT ERROR:', recipientData.message);
      
      // Refund user balance
      await supabaseClient
        .from('profiles')
        .update({ total_winnings: currentBalance })
        .eq('id', user.id);
      
      return new Response(
        JSON.stringify({ 
          error: recipientData.message || 'Failed to create recipient',
          errorType: 'PAYSTACK_RECIPIENT_ERROR',
          paystackError: recipientData
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    const recipientCode = recipientData.data.recipient_code;

    // ✅ V19: Transfer FULL withdrawal amount (user already paid the fee)
    console.log('💸 Initiating transfer...');
    console.log('💸 Transfer amount (kobo):', withdrawAmount * 100);
    console.log('💸 Note: User already paid ₦10 fee from balance');
    
    const transferResponse = await fetch('https://api.paystack.co/transfer', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source: 'balance',
        amount: withdrawAmount * 100, // Full amount - user already paid fee
        recipient: recipientCode,
        reason: `Withdrawal from QuizMaster (User paid ₦${PAYSTACK_FEE} fee)`,
      }),
    });

    const transferData = await transferResponse.json();
    console.log('💸 Transfer response:', transferData);

    if (!transferData.status) {
      console.log('❌ PAYSTACK TRANSFER ERROR:', transferData.message);
      
      // Check if it's a Paystack balance issue
      const isPaystackBalanceError = transferData.message?.toLowerCase().includes('balance') || 
                                      transferData.message?.toLowerCase().includes('insufficient');
      
      if (isPaystackBalanceError) {
        console.log('⚠️ PAYSTACK INSUFFICIENT BALANCE - QUEUING WITHDRAWAL');
        
        // Record transaction as PENDING (queued)
        const { error: transactionError } = await supabaseClient
          .from('transactions')
          .insert({
            user_id: user.id,
            type: 'withdrawal',
            amount: withdrawAmount,
            status: 'pending',
            reference: `QUEUED_${Date.now()}_${user.id.substring(0, 8)}`,
            description: `Withdrawal to ${accountName} - ${accountNumber} (Queued - Fee: ₦${PAYSTACK_FEE})`,
          });

        if (transactionError) {
          console.log('⚠️ Transaction record error:', transactionError);
        }

        // Send notification to user
        await supabaseClient.from('notifications').insert({
          user_id: user.id,
          title: 'Withdrawal Request Received',
          message: `Your withdrawal request of ₦${withdrawAmount.toLocaleString()} has been received and is being processed. ₦${totalRequired.toLocaleString()} (including ₦${PAYSTACK_FEE} fee) has been deducted from your balance.`,
          type: 'withdrawal',
        });

        console.log('✅ Withdrawal queued successfully!');

        return new Response(
          JSON.stringify({
            success: true,
            message: 'Withdrawal request received and is being processed',
            status: 'pending',
            newBalance,
            amountDeducted: totalRequired,
            withdrawalAmount: withdrawAmount,
            fee: PAYSTACK_FEE,
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
          }
        );
      }
      
      // Other Paystack errors - refund user
      await supabaseClient
        .from('profiles')
        .update({ total_winnings: currentBalance })
        .eq('id', user.id);
      
      return new Response(
        JSON.stringify({ 
          error: transferData.message || 'Transfer failed',
          errorType: 'PAYSTACK_TRANSFER_ERROR',
          paystackError: transferData
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    // ✅ V19: Record transaction as completed
    const { error: transactionError } = await supabaseClient
      .from('transactions')
      .insert({
        user_id: user.id,
        type: 'withdrawal',
        amount: withdrawAmount,
        status: 'completed',
        reference: transferData.data.reference,
        description: `Withdrawal to ${accountName} - ${accountNumber} (Fee: ₦${PAYSTACK_FEE})`,
      });

    if (transactionError) {
      console.log('⚠️ Transaction record error:', transactionError);
    }

    // Send notification
    await supabaseClient.from('notifications').insert({
      user_id: user.id,
      title: 'Withdrawal Successful',
      message: `Your withdrawal of ₦${withdrawAmount.toLocaleString()} has been processed successfully. Total deducted: ₦${totalRequired.toLocaleString()} (including ₦${PAYSTACK_FEE} fee).`,
      type: 'withdrawal',
    });

    console.log('✅ Withdrawal completed successfully!');
    console.log('💰 User received:', withdrawAmount);
    console.log('💰 Fee paid by user:', PAYSTACK_FEE);
    console.log('💰 Total deducted:', totalRequired);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Withdrawal processed successfully',
        reference: transferData.data.reference,
        newBalance,
        amountReceived: withdrawAmount,
        feePaid: PAYSTACK_FEE,
        totalDeducted: totalRequired,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('❌ Withdrawal error:', error);
    return new Response(
      JSON.stringify({ 
        error: error.message || 'Internal server error',
        errorType: 'SYSTEM_ERROR'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});