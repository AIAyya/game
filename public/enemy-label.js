// Prefer a single line. Otherwise minimise the wider of the two measured lines.
// Keep short prepositions with the following word if a similar break fits.
export function labelLines(text, measure, limit) {
  if (measure(text) <= limit) return [text]
  let best = [text], score = Infinity
  for (const {index} of text.matchAll(/ /g)) {
    const left = text.slice(0,index), right = text.slice(index+1)
    if (!left || !right) continue
    const width = Math.max(measure(left),measure(right))
    const orphan = /(?:^| )(?:в|к|с|у|и|на|из|по|от|до|за|о)$/iu.test(left)
    const cost = width + (orphan && width <= limit ? Math.min(20,limit-width) : 0)
    if (cost < score) {
      score = cost
      best = [left,right]
    }
  }
  return best
}
