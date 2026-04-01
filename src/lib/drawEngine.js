import { supabase } from './supabase'

const PLAN_PRICES = {
  monthly: 9.99,
  yearly: 99.99,
}

export function generateWinningNumbers() {
  const numbers = new Set()
  while (numbers.size < 5) {
    numbers.add(Math.floor(Math.random() * 45) + 1)
  }
  return Array.from(numbers).sort((a, b) => a - b)
}

export function calculatePrizePool(subscriberCount, plan) {
  const fee = PLAN_PRICES[plan] ?? 0
  const totalPool = subscriberCount * fee
  return {
    jackpot: Number((totalPool * 0.4).toFixed(2)),
    fourMatch: Number((totalPool * 0.35).toFixed(2)),
    threeMatch: Number((totalPool * 0.25).toFixed(2)),
  }
}

export function checkUserMatch(userScores = [], winningNumbers = []) {
  const winningSet = new Set(winningNumbers)
  return userScores.reduce((acc, score) => acc + (winningSet.has(Number(score)) ? 1 : 0), 0)
}

export async function runDraw(drawId) {
  if (!drawId) {
    throw new Error('runDraw requires a drawId')
  }

  const { data: subscribers, error: subscribersError } = await supabase
    .from('profiles')
    .select('id, subscription_plan')
    .eq('subscription_status', 'active')

  if (subscribersError) {
    return { error: subscribersError }
  }

  if (!subscribers?.length) {
    await supabase.from('draws').update({ status: 'simulated', winning_numbers: [] }).eq('id', drawId)
    return { winningNumbers: [], entriesInserted: 0, prizesInserted: 0 }
  }

  const userIds = subscribers.map((subscriber) => subscriber.id)

  const { data: scores, error: scoresError } = await supabase
    .from('scores')
    .select('user_id, score, played_at, created_at')
    .in('user_id', userIds)

  if (scoresError) {
    return { error: scoresError }
  }

  const scoresByUser = scores.reduce((acc, row) => {
    acc[row.user_id] ??= []
    acc[row.user_id].push(row)
    return acc
  }, {})

  Object.values(scoresByUser).forEach((entries) => {
    entries.sort((a, b) => new Date(b.played_at || b.created_at) - new Date(a.played_at || a.created_at))
  })

  const planCounts = { monthly: 0, yearly: 0 }
  const winningNumbers = generateWinningNumbers()

  const userResults = subscribers.map((subscriber) => {
    const plan = subscriber.subscription_plan === 'yearly' ? 'yearly' : 'monthly'
    planCounts[plan] += 1
    const recentScores = (scoresByUser[subscriber.id] || []).slice(0, 5).map((entry) => Number(entry.score))
    const matches = checkUserMatch(recentScores, winningNumbers)
    return { userId: subscriber.id, matches }
  })

  const aggregatedPool = { jackpot: 0, fourMatch: 0, threeMatch: 0 }
  Object.entries(planCounts).forEach(([plan, count]) => {
    if (count <= 0) return
    const poolShare = calculatePrizePool(count, plan)
    aggregatedPool.jackpot += poolShare.jackpot
    aggregatedPool.fourMatch += poolShare.fourMatch
    aggregatedPool.threeMatch += poolShare.threeMatch
  })

  const entriesToInsert = []
  const winnersByTier = { 3: [], 4: [], 5: [] }

  userResults.forEach((result) => {
    if (result.matches >= 3) {
      entriesToInsert.push({ draw_id: drawId, user_id: result.userId, matched: result.matches })
      winnersByTier[result.matches].push(result.userId)
    }
  })

  if (entriesToInsert.length) {
    const { error: entryError } = await supabase.from('draw_entries').insert(entriesToInsert)
    if (entryError) {
      return { error: entryError }
    }
  }

  const prizeRows = []
  const tierMapping = {
    5: { poolKey: 'jackpot' },
    4: { poolKey: 'fourMatch' },
    3: { poolKey: 'threeMatch' },
  }

  Object.entries(winnersByTier).forEach(([tier, winners]) => {
    if (!winners.length) return
    const poolKey = tierMapping[tier].poolKey
    const poolAmount = aggregatedPool[poolKey]
    if (!poolAmount) return
    const perWinner = Number((poolAmount / winners.length).toFixed(2))
    winners.forEach((userId) => {
      prizeRows.push({ draw_id: drawId, user_id: userId, tier: Number(tier), amount: perWinner })
    })
  })

  if (prizeRows.length) {
    const { error: prizeError } = await supabase.from('prizes').insert(prizeRows)
    if (prizeError) {
      return { error: prizeError }
    }
  }

  const { error: drawUpdateError } = await supabase
    .from('draws')
    .update({ status: 'simulated', winning_numbers: winningNumbers })
    .eq('id', drawId)

  if (drawUpdateError) {
    return { error: drawUpdateError }
  }

  return {
    winningNumbers,
    entriesInserted: entriesToInsert.length,
    prizesInserted: prizeRows.length,
  }
}
