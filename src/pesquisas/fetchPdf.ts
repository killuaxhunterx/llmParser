/** Thin I/O wrapper: downloads a result PDF's raw bytes. */
export async function fetchPdf(url: string): Promise<Buffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download PDF at ${url}: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}
