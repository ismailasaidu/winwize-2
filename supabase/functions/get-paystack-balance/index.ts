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
    console.log('🏦 ========== FETCHING PAYSTACK BALANCE ==========');

    // Get Paystack secret key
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

    // Fetch Paystack balance
    console.log('📡 Calling Paystack API to get balance...');
    const balanceResponse = await fetch('https://api.paystack.co/balance', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        'Content-Type': 'application/json',
      },
    });

    const balanceData = await balanceResponse.json();
    console.log('📡 Paystack API response:', balanceData);

    if (!balanceData.status) {
      console.log('❌ PAYSTACK API ERROR:', balanceData.message);
      return new Response(
        JSON.stringify({ 
          error: balanceData.message || 'Failed to fetch Paystack balance',
          errorType: 'PAYSTACK_API_ERROR',
          paystackError: balanceData
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      );
    }

    // Extract balance data
    const balances = balanceData.data || [];
    console.log('💰 Paystack balances:', balances);

    // Find NGN balance
    const ngnBalance = balances.find((b: any) => b.currency === 'NGN');
    
    if (!ngnBalance) {
      console.log('⚠️ No NGN balance found');
      return new Response(
        JSON.stringify({
          success: true,
          balance: 0,
          currency: 'NGN',
          balanceInNaira: 0,
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      );
    }

    // Balance is in kobo, convert to Naira
    const balanceInKobo = ngnBalance.balance || 0;
    const balanceInNaira = balanceInKobo / 100;

    console.log('✅ Paystack balance fetched successfully!');
    console.log('💰 Balance (kobo):', balanceInKobo);
    console.log('💰 Balance (Naira):', balanceInNaira);

    return new Response(
      JSON.stringify({
        success: true,
        balance: balanceInKobo,
        currency: ngnBalance.currency,
        balanceInNaira: balanceInNaira,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );
  } catch (error) {
    console.error('❌ Error fetching Paystack balance:', error);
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