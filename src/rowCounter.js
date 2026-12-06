export function parseRowGoal(raw) {
  const value = raw.trim()
  if (value === '') return null
  const goal = Number(value)
  if (/^\d+$/.test(value) && Number.isSafeInteger(goal) && goal > 0) return goal
}

export function canIncreaseRows(count, goal) {
  return !(goal != null && count >= goal)
}

export function changeRows(count, delta) {
  return Math.max(0, count + delta)
}

export function rowProgress(count, goal) {
  if (goal == null) return null
  return Math.min(100, count / goal * 100)
}
