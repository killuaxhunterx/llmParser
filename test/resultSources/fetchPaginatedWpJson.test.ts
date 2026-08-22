import { fetchPaginatedWpJson } from '../../src/resultSources/fetchPaginatedWpJson';

function jsonResponse(body: unknown, headers: Record<string, string> = {}): Response {
  return { ok: true, json: async () => body, headers: new Headers(headers) } as Response;
}

describe('fetchPaginatedWpJson', () => {
  it('returns a single page as-is when X-WP-TotalPages is 1 (or absent)', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([{ id: 1 }], { 'X-WP-TotalPages': '1' }));

    const items = await fetchPaginatedWpJson<{ id: number }>((page) => new URL(`https://example.com/wp-json/wp/v2/posts?page=${page}`), 'posts');

    expect(items).toEqual([{ id: 1 }]);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    fetchSpy.mockRestore();
  });

  it('fetches every page and concatenates the results in order (issue #8/#9)', async () => {
    const pages: Record<string, unknown[]> = {
      '1': [{ id: 1 }, { id: 2 }],
      '2': [{ id: 3 }],
      '3': [{ id: 4 }],
    };

    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const page = new URL(input.toString()).searchParams.get('page') ?? '1';
      return jsonResponse(pages[page], { 'X-WP-TotalPages': '3' });
    });

    const items = await fetchPaginatedWpJson<{ id: number }>((page) => {
      const url = new URL('https://example.com/wp-json/wp/v2/posts');
      url.searchParams.set('page', String(page));
      return url;
    }, 'posts');

    expect(items).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    fetchSpy.mockRestore();
  });

  it('throws, naming the label and URL, when a page request fails', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 500 } as Response);

    await expect(fetchPaginatedWpJson<unknown>(() => new URL('https://example.com/wp-json/wp/v2/posts'), 'Quaest posts')).rejects.toThrow(
      /HTTP 500 fetching Quaest posts https:\/\/example\.com/,
    );

    fetchSpy.mockRestore();
  });
});
