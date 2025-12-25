import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ✅ PAYSTACK FEE: ₦10 per transaction (users pay this from their balance)
const PAYSTACK_FEE = 10;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const paystackSecretKey = Deno.env.get('PAYSTACK_SECRET_KEY')!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log('🔄 ========== AUTO-PROCESSING WITHDRAWALS V2 ==========');

    // Get Paystack balance
    const balanceResponse = await fetch('https://api.paystack.co/balance', {
      headers: {
        'Authorization': `Bearer ${paystackSecretKey}`,
      },
    });

    if (!balanceResponse.ok) {
      throw new Error('Failed to fetch Paystack balance');
    }

    const balanceData = await balanceResponse.json();
    const availableBalance = balanceData.data[0].balance / 100;

    console.log(`💰 Available Paystack Balance: ₦${availableBalance.toLocaleString()}`);

    // Get pending withdrawals from transactions table
    const { data: pendingWithdrawals, error: fetchError } = await supabase
      .from('transactions')
      .select('*')
      .eq('type', 'withdrawal')
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (fetchError) {
      throw fetchError;
    }

    if (!pendingWithdrawals || pendingWithdrawals.length === 0) {
      console.log('✅ No pending withdrawals to process');
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'No pending withdrawals',
          balance: availableBalance 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`📋 Found ${pendingWithdrawals.length} pending withdrawal(s)`);

    // ✅ Calculate total amount needed (withdrawals only - users already paid fees)
    const totalWithdrawalAmount = pendingWithdrawals.reduce((sum, w) => sum + Math.abs(w.amount), 0);
    const totalFeesAlreadyPaid = pendingWithdrawals.length * PAYSTACK_FEE;

    console.log('💰 ========== FINANCIAL SUMMARY ==========');
    console.log(`💰 Total Withdrawal Amount: ₦${totalWithdrawalAmount.toLocaleString()}`);
    console.log(`💰 Total Fees (already paid by users): ₦${totalFeesAlreadyPaid.toLocaleString()}`);
    console.log(`💰 Paystack Balance Available: ₦${availableBalance.toLocaleString()}`);
    console.log(`💰 Can Process All? ${availableBalance >= totalWithdrawalAmount ? 'YES ✅' : 'NO ❌'}`);

    if (availableBalance < totalWithdrawalAmount) {
      console.log('⚠️ Insufficient Paystack balance to process all withdrawals');
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: 'Insufficient Paystack balance',
          required: totalWithdrawalAmount,
          available: availableBalance,
          shortfall: totalWithdrawalAmount - availableBalance,
          pendingCount: pendingWithdrawals.length,
          note: `Users already paid ₦${totalFeesAlreadyPaid.toLocaleString()} in fees`
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let processedCount = 0;
    let skippedCount = 0;
    const results = [];

    for (const withdrawal of pendingWithdrawals) {
      const withdrawalAmount = Math.abs(withdrawal.amount);

      console.log(`\n🔄 ========== Processing Withdrawal ==========`);
      console.log(`🆔 Transaction ID: ${withdrawal.id}`);
      console.log(`👤 User ID: ${withdrawal.user_id}`);
      console.log(`💰 Amount to Send: ₦${withdrawalAmount.toLocaleString()}`);
      console.log(`📝 Note: User already paid ₦${PAYSTACK_FEE} fee from balance`);

      try {
        // Get user's bank details from KYC
        const { data: kycData, error: kycError } = await supabase
          .from('kyc_verifications')
          .select('bank_name, bank_code, account_number, account_name')
          .eq('user_id', withdrawal.user_id)
          .eq('status', 'approved')
          .single();

        if (kycError || !kycData) {
          console.log(`❌ No approved KYC found for user ${withdrawal.user_id}`);
          skippedCount++;
          results.push({
            id: withdrawal.id,
            success: false,
            error: 'No approved KYC found'
          });
          continue;
        }

        if (!kycData.bank_code) {
          console.log(`❌ Bank code missing for user ${withdrawal.user_id}`);
          skippedCount++;
          results.push({
            id: withdrawal.id,
            success: false,
            error: 'Bank code missing'
          });
          continue;
        }

        console.log(`📤 Creating recipient: ${kycData.account_name}`);
        console.log(`🏦 Bank: ${kycData.bank_name} (${kycData.bank_code})`);
        console.log(`🔢 Account: ${kycData.account_number}`);

        // Create Paystack recipient
        const recipientResponse = await fetch('https://api.paystack.co/transferrecipient', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${paystackSecretKey}`,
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
          skippedCount++;
          results.push({
            id: withdrawal.id,
            success: false,
            error: recipientData.message
          });
          continue;
        }

        const recipientCode = recipientData.data.recipient_code;
        console.log(`✅ Recipient created: ${recipientCode}`);

        // ✅ Initiate transfer with FULL withdrawal amount (user already paid fee)
        console.log(`💸 Initiating transfer of ₦${withdrawalAmount.toLocaleString()} (full amount)...`);
        const transferResponse = await fetch('https://api.paystack.co/transfer', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${paystackSecretKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            source: 'balance',
            amount: withdrawalAmount * 100, // Full amount in kobo
            recipient: recipientCode,
            reason: `Withdrawal ${withdrawal.id} (User paid ₦${PAYSTACK_FEE} fee)`,
          }),
        });

        const transferData = await transferResponse.json();

        if (!transferData.status) {
          console.log(`❌ Transfer failed: ${transferData.message}`);
          skippedCount++;
          results.push({
            id: withdrawal.id,
            success: false,
            error: transferData.message
          });
          continue;
        }

        console.log(`✅ Transfer initiated: ${transferData.data.transfer_code}`);

        // Update transaction to completed
        const { error: updateError } = await supabase
          .from('transactions')
          .update({
            status: 'completed',
            reference: transferData.data.reference || transferData.data.transfer_code,
            updated_at: new Date().toISOString(),
          })
          .eq('id', withdrawal.id);

        if (updateError) {
          console.log(`❌ Failed to update transaction status:`, updateError);
        } else {
          console.log(`✅ Transaction marked as completed`);
        }

        // Send success notification
        await supabase.from('notifications').insert({
          user_id: withdrawal.user_id,
          title: 'Withdrawal Completed',
          message: `Your withdrawal of ₦${withdrawalAmount.toLocaleString()} has been processed successfully and sent to your bank account.`,
          type: 'withdrawal',
          created_at: new Date().toISOString(),
        });

        processedCount++;
        results.push({
          id: withdrawal.id,
          success: true,
          amount: withdrawalAmount,
          reference: transferData.data.transfer_code
        });

        console.log(`✅ ========== Withdrawal Completed ==========`);
        console.log(`💰 User Received: ₦${withdrawalAmount.toLocaleString()}`);
        console.log(`💵 Fee (paid by user): ₦${PAYSTACK_FEE}`);

      } catch (error) {
        console.error(`❌ Error processing withdrawal ${withdrawal.id}:`, error);
        skippedCount++;
        results.push({
          id: withdrawal.id,
          success: false,
          error: error.message
        });
      }
    }

    const totalProcessed = results.filter(r => r.success).reduce((sum, r) => sum + (r.amount || 0), 0);

    const summary = {
      success: true,
      message: `Processed ${processedCount} withdrawal(s), skipped ${skippedCount}`,
      initialBalance: availableBalance,
      processed: processedCount,
      skipped: skippedCount,
      totalAmountSent: totalProcessed,
      totalFeesCollectedFromUsers: processedCount * PAYSTACK_FEE,
      results: results,
      timestamp: new Date().toISOString(),
    };

    console.log('\n📊 ========== PROCESSING SUMMARY ==========');
    console.log(`✅ Successfully Processed: ${processedCount}`);
    console.log(`⚠️ Skipped: ${skippedCount}`);
    console.log(`💰 Total Amount Sent: ₦${totalProcessed.toLocaleString()}`);
    console.log(`💵 Total Fees (collected from users): ₦${(processedCount * PAYSTACK_FEE).toLocaleString()}`);
    console.log(`📝 Note: Users paid fees upfront, admin funded withdrawal amounts only`);

    return new Response(
      JSON.stringify(summary),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Auto-process error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message 
      }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});