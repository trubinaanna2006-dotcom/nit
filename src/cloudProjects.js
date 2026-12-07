const fields = {
  authorSample: 'author_sample',
  fiberComposition: 'fiber_composition',
  rowCount: 'row_count',
  rowGoal: 'row_goal',
}

export function projectPayload(project) {
  return Object.fromEntries(Object.entries(project).map(([key, value]) => [fields[key] ?? key, value]))
}

export function readProject(row) {
  const { author_sample, fiber_composition, row_count, row_goal, ...details } = row
  return {
    ...details, authorSample: author_sample, fiberComposition: fiber_composition,
    rowCount: row_count, rowGoal: row_goal,
  }
}

export async function result(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}
