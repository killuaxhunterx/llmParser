// Shared by every adapter that polls a WordPress REST API: a single
// collection page can't be assumed to cover a whole window (issue #8 for
// Quaest's own relatorios/posts; issue #9 for Poder360's poder-pesquisas,
// which silently truncated to the oldest 50 posts in exactly the same way).
// Pages through every endpoint via X-WP-TotalPages instead of trusting the
// first page alone.
export async function fetchPaginatedWpJson<T>(buildUrl: (page: number) => URL, label: string): Promise<T[]> {
  const items: T[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const url = buildUrl(page);
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} fetching ${label} ${url.toString()}`);
    }
    items.push(...((await response.json()) as T[]));

    totalPages = Number(response.headers.get('X-WP-TotalPages') ?? '1');
    page += 1;
  } while (page <= totalPages);

  return items;
}
