import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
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
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ success: false, error: 'No authorization header' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token)

    if (userError || !user) {
      return new Response(
        JSON.stringify({ success: false, error: 'Unauthorized' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const { tournamentId, userId } = await req.json()
    const targetUserId = userId || user.id

    console.log('🎯 Join tournament request:', { userId: targetUserId, tournamentId })

    const { data: tournament, error: tournamentError } = await supabaseClient
      .from('tournaments')
      .select('*')
      .eq('id', tournamentId)
      .single()

    if (tournamentError || !tournament) {
      console.error('❌ Tournament not found:', tournamentError)
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament not found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const now = new Date().getTime()
    const endTime = new Date(tournament.end_time).getTime()
    
    if (now >= endTime) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament has ended. Registration is closed.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    if (!['active', 'scheduled', 'upcoming', 'in_progress'].includes(tournament.status)) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament is not available for registration' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    // ✅ CRITICAL FIX: Get REAL participant count from database
    console.log('📊 Checking current participant count...')
    const { count: actualParticipantCount, error: countError } = await supabaseClient
      .from('tournament_participants')
      .select('*', { count: 'exact', head: true })
      .eq('tournament_id', tournamentId)

    if (countError) {
      console.error('❌ Error counting participants:', countError)
    }

    const currentParticipants = actualParticipantCount || 0
    console.log(`✅ Current participants: ${currentParticipants}/${tournament.max_participants}`)

    if (currentParticipants >= tournament.max_participants) {
      return new Response(
        JSON.stringify({ success: false, error: 'Tournament is full' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const { data: existingParticipant } = await supabaseClient
      .from('tournament_participants')
      .select('id')
      .eq('tournament_id', tournamentId)
      .eq('user_id', targetUserId)
      .maybeSingle()

    if (existingParticipant) {
      console.log('⚠️ User already joined this tournament')
      return new Response(
        JSON.stringify({ success: false, error: 'You have already joined this tournament' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const { data: profile, error: profileError } = await supabaseClient
      .from('profiles')
      .select('total_winnings')
      .eq('id', targetUserId)
      .single()

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ success: false, error: 'User profile not found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    if (profile.total_winnings < tournament.entry_fee) {
      return new Response(
        JSON.stringify({ success: false, error: 'Insufficient balance' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const newBalance = profile.total_winnings - tournament.entry_fee
    const { error: updateError } = await supabaseClient
      .from('profiles')
      .update({ total_winnings: newBalance })
      .eq('id', targetUserId)

    if (updateError) {
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to deduct entry fee' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const { error: participantError } = await supabaseClient
      .from('tournament_participants')
      .insert({
        tournament_id: tournamentId,
        user_id: targetUserId,
        joined_at: new Date().toISOString()
      })

    if (participantError) {
      await supabaseClient
        .from('profiles')
        .update({ total_winnings: profile.total_winnings })
        .eq('id', targetUserId)
      
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to join tournament' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    // ✅ CRITICAL FIX: Update tournament participant count IMMEDIATELY after successful join
    const newParticipantCount = currentParticipants + 1
    console.log(`🔄 Updating tournament participant count to ${newParticipantCount}...`)
    
    const { error: tournamentUpdateError } = await supabaseClient
      .from('tournaments')
      .update({ 
        current_participants: newParticipantCount,
        updated_at: new Date().toISOString()
      })
      .eq('id', tournamentId)

    if (tournamentUpdateError) {
      console.error('❌ Failed to update tournament count:', tournamentUpdateError)
      // Don't fail the join, just log the error
    } else {
      console.log(`✅ Tournament participant count updated successfully: ${newParticipantCount}`)
    }

    await supabaseClient.from('transactions').insert({
      user_id: targetUserId,
      type: 'tournament_entry',
      amount: -tournament.entry_fee,
      status: 'completed',
      description: `Entry fee for ${tournament.title || tournament.name}`,
      reference: `TOURNAMENT_${tournamentId}_${targetUserId}_${Date.now()}`
    })

    console.log('✅ Successfully joined tournament!')
    
    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Successfully joined tournament',
        current_participants: newParticipantCount,
        max_participants: tournament.max_participants
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('❌ Join tournament error:', error)
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'An unexpected error occurred' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  }
})