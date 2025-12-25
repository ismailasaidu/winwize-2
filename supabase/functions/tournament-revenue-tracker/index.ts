import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { tournamentId } = await req.json()

    if (!tournamentId) {
      return new Response(
        JSON.stringify({ error: 'Tournament ID required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get tournament details
    const { data: tournament, error: tournamentError } = await supabaseClient
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single()

    if (tournamentError || !tournament) {
      return new Response(
        JSON.stringify({ error: 'Tournament not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Calculate participants and revenue
    const { data: participants, error: participantsError } = await supabaseClient
      .from('tournament_participants')
      .select('*')
      .eq('tournament_id', tournamentId)

    if (participantsError) {
      throw participantsError
    }

    const participantCount = participants?.length || 0
    const entryRevenue = participantCount * (tournament.entry_fee || 0)

    // Calculate lifeline purchases during tournament period
    const { data: lifelineTransactions, error: lifelineError } = await supabaseClient
      .from('transactions')
      .select('amount')
      .eq('type', 'lifeline_purchase')
      .gte('created_at', tournament.created_at)
      .lte('created_at', tournament.end_time || new Date().toISOString())

    if (lifelineError) {
      console.error('Error fetching lifeline transactions:', lifelineError)
    }

    const lifelineRevenue = lifelineTransactions?.reduce((sum, tx) => sum + Math.abs(tx.amount), 0) || 0

    // Calculate prize payout
    const { data: winners, error: winnersError } = await supabaseClient
      .from('tournament_winners')
      .select('prize_amount')
      .eq('tournament_id', tournamentId)

    if (winnersError) {
      console.error('Error fetching winners:', winnersError)
    }

    const prizePayout = winners?.reduce((sum, winner) => sum + (winner.prize_amount || 0), 0) || 0

    // Calculate totals
    const totalRevenue = entryRevenue + lifelineRevenue
    const profit = totalRevenue - prizePayout
    const revenueToPoolRatio = tournament.prize_pool > 0 ? (totalRevenue / tournament.prize_pool) : 0

    // Determine financial status
    let status = 'unknown'
    const now = new Date()
    const startTime = new Date(tournament.start_time)
    const timeUntilStart = (startTime.getTime() - now.getTime()) / (1000 * 60) // minutes

    if (tournament.status === 'ended') {
      status = totalRevenue >= tournament.prize_pool ? 'profitable' : 'loss'
    } else if (tournament.status === 'upcoming' && timeUntilStart <= 10) {
      status = totalRevenue >= tournament.prize_pool ? 'ready' : 'insufficient'
    } else {
      status = totalRevenue >= tournament.prize_pool ? 'on_track' : 'needs_participants'
    }

    // Store or update revenue log
    const revenueData = {
      tournament_id: tournamentId,
      participant_count: participantCount,
      entry_revenue: entryRevenue,
      lifeline_revenue: lifelineRevenue,
      total_revenue: totalRevenue,
      prize_payout: prizePayout,
      profit: profit,
      revenue_to_pool_ratio: revenueToPoolRatio,
      financial_status: status,
      updated_at: new Date().toISOString()
    }

    // Check if revenue log exists
    const { data: existingLog } = await supabaseClient
      .from('tournament_revenue')
      .select('id')
      .eq('tournament_id', tournamentId)
      .single()

    if (existingLog) {
      // Update existing log
      await supabaseClient
        .from('tournament_revenue')
        .update(revenueData)
        .eq('tournament_id', tournamentId)
    } else {
      // Create new log
      await supabaseClient
        .from('tournament_revenue')
        .insert(revenueData)
    }

    return new Response(
      JSON.stringify({
        success: true,
        tournament: {
          id: tournament.id,
          title: tournament.title || tournament.name,
          status: tournament.status,
          prize_pool: tournament.prize_pool
        },
        revenue: revenueData
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Tournament revenue tracker error:', error)
    return new Response(
      JSON.stringify({ 
        error: 'Failed to track tournament revenue',
        details: error.message 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})