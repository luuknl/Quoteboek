export function topQuotes(quotes, likesFor) {
  return quotes.map(quote => ({ quote, likes: Number(likesFor(quote.id) ?? 0) }))
    .filter(entry => entry.likes > 0)
    .sort((a, b) => b.likes - a.likes)
    .slice(0, 5);
}
