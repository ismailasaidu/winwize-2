import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    console.log('🔄 ========== PROCESSING PENDING WITHDRAWALS ==========');

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const paystackSecretKey = Deno.env.get('PAYSTACK_SECRET_KEY');

    if (!paystackSecretKey) {
      console.log('❌ Paystack secret key not configured');
      return new Response(
        JSON.stringify({ error: 'Payment service not configured' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    // 1️⃣ Get Paystack balance
    console.log('💰 Fetching Paystack balance...');
    const balanceResponse = await fetch('https://api.paystack.co/balance', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
    });

    const balanceData = await balanceResponse.json();
    if (!balanceData.status) {
      console.log('❌ Failed to fetch Paystack balance');
      return new Response(
        JSON.stringify({ error: 'Failed to fetch Paystack balance' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    const ngnBalance = balanceData.data?.find((b: any) => b.currency === 'NGN');
    const availableBalance = (ngnBalance?.balance || 0) / 100; // Convert kobo to Naira

    console.log('💰 Available Paystack Balance: ₦' + availableBalance.toLocaleString());

    if (availableBalance < 500) {
      console.log('⚠️ Insufficient Paystack balance to process withdrawals');
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Insufficient Paystack balance',
          processed: 0 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    // 2️⃣ Get all pending withdrawals (oldest first)
    console.log('📋 Fetching pending withdrawals...');
    const { data: pendingWithdrawals, error: fetchError } = await supabaseClient
      .from('transactions')
      .select('*')
      .eq('type', 'withdrawal')
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (fetchError) {
      console.log('❌ Error fetching pending withdrawals:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch pending withdrawals' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
      );
    }

    if (!pendingWithdrawals || pendingWithdrawals.length === 0) {
      console.log('✅ No pending withdrawals to process');
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'No pending withdrawals',
          processed: 0 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      );
    }

    console.log(`📋 Found ${pendingWithdrawals.length} pending withdrawal(s)`);

    let processedCount = 0;
    let remainingBalance = availableBalance;

    // 3️⃣ Process each pending withdrawal
    for (const withdrawal of pendingWithdrawals) {
      console.log(`\n🔄 Processing withdrawal ID: ${withdrawal.id}`);
      console.log(`💰 Amount: ₦${withdrawal.amount}`);
      console.log(`💰 Remaining Paystack Balance: ₦${remainingBalance.toLocaleString()}`);

      // Check if we have enough balance
      if (remainingBalance < withdrawal.amount) {
        console.log(`⚠️ Insufficient balance for this withdrawal. Skipping...`);
        continue;
      }

      try {
        // Get user profile for bank details
        const { data: profile } = await supabaseClient
          .from('profiles')
          .select('*')
          .eq('id', withdrawal.user_id)
          .single();

        if (!profile) {
          console.log(`❌ User profile not found for withdrawal ${withdrawal.id}`);
          continue;
        }

        // Get KYC details for bank account info
        const { data: kycData } = await supabaseClient
          .from('kyc_verifications')
          .select('*')
          .eq('user_id', withdrawal.user_id)
          .eq('status', 'approved')
          .single();

        if (!kycData) {
          console.log(`❌ KYC data not found for withdrawal ${withdrawal.id}`);
          continue;
        }

        // Create Paystack recipient
        console.log('📤 Creating Paystack recipient...');
        const recipientResponse = await fetch('https://api.paystack.co/transferrecipient', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: 'nuban',
            name: kycData.account_name,
            account_number: kycData.account_number,
            bank_code: kycData.bank_code,
            currency: 'NGN',
          }),
        });

        const recipientData = await recipientResponse.json();
        if (!recipientData.status) {
          console.log(`❌ Failed to create recipient: ${recipientData.message}`);
          continue;
        }

        const recipientCode = recipientData.data.recipient_code;

        // Initiate transfer
        console.log('💸 Initiating Paystack transfer...');
        const transferResponse = await fetch('https://api.paystack.co/transfer', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            source: 'balance',
            amount: withdrawal.amount * 100, // Convert to kobo
            recipient: recipientCode,
            reason: `QuizMaster Withdrawal - ${withdrawal.id}`,
          }),
        });

        const transferData = await transferResponse.json();
        if (!transferData.status) {
          console.log(`❌ Transfer failed: ${transferData.message}`);
          continue;
        }

        // Update transaction status to completed
        const { error: updateError } = await supabaseClient
          .from('transactions')
          .update({
            status: 'completed',
            reference: transferData.data.reference,
            description: `Withdrawal to ${kycData.account_name} - ${kycData.account_number} (Processed)`,
          })
          .eq('id', withdrawal.id);

        if (updateError) {
          console.log(`⚠️ Failed to update transaction status:`, updateError);
        }

        // Send notification to user
        await supabaseClient.from('notifications').insert({
          user_id: withdrawal.user_id,
          title: 'Withdrawal Completed',
          message: `Your withdrawal of ₦${withdrawal.amount.toLocaleString()} has been processed successfully and sent to your bank account.`,
          type: 'withdrawal',
        });

        remainingBalance -= withdrawal.amount;
        processedCount++;

        console.log(`✅ Withdrawal ${withdrawal.id} processed successfully!`);
        console.log(`💰 New remaining balance: ₦${remainingBalance.toLocaleString()}`);

      } catch (error) {
        console.log(`❌ Error processing withdrawal ${withdrawal.id}:`, error);
        continue;
      }
    }

    console.log(`\n✅ ========== PROCESSING COMPLETE ==========`);
    console.log(`✅ Processed ${processedCount} withdrawal(s)`);
    console.log(`💰 Remaining Paystack Balance: ₦${remainingBalance.toLocaleString()}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${processedCount} pending withdrawal(s)`,
        processed: processedCount,
        remainingBalance: remainingBalance,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('❌ Error processing pending withdrawals:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});