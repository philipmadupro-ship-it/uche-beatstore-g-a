import { describe, expect, it } from 'vitest';
import { sendVisualizer, VisualizerUploadError } from './client-upload';

const TRACK = '0b2a3c4d-1111-4222-8333-444455556666';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const file = new Blob([new Uint8Array(10)], { type: 'video/mp4' });

function fakeFetch(handlers: Array<(url: string, init: RequestInit) => Response>) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handlers[calls.length - 1](url, init);
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe('sendVisualizer', () => {
  it('presigns, PUTs the bytes to the bucket without our credentials, then registers', async () => {
    const { f, calls } = fakeFetch([
      () => json({ uploadId: 'n'.repeat(24), uploadUrl: 'https://bucket.example/obj?sig=1', method: 'PUT', headers: { 'content-type': 'video/mp4' } }),
      () => new Response(null, { status: 200 }),
      () => json({ visualizer: { id: 'v1' } }, 201),
    ]);
    const out = await sendVisualizer({ trackId: TRACK, file, aspect: '9:16', lengthSeconds: 30, headers: { authorization: 'Bearer u2c_x' }, fetchImpl: f });
    expect(out).toEqual({ id: 'v1' });
    expect(calls[0].url).toBe(`/api/tracks/${TRACK}/visualizer/presign`);
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ size_bytes: 10 });
    expect((calls[1].init.headers as Record<string, string>).authorization).toBeUndefined();
    expect(calls[1].init.body).toBe(file);
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe('Bearer u2c_x');
    expect(JSON.parse(String(calls[2].init.body))).toMatchObject({ upload_id: 'n'.repeat(24), aspect: '9:16', length_s: 30, source: 'studio-web' });
  });

  it('sends our credentials to the same-origin local upload route', async () => {
    const { f, calls } = fakeFetch([
      () => json({ uploadId: 'n'.repeat(24), uploadUrl: `/api/tracks/${TRACK}/visualizer/upload/x`, method: 'PUT', headers: {} }),
      () => new Response(null, { status: 200 }),
      () => json({ visualizer: {} }, 201),
    ]);
    await sendVisualizer({ trackId: TRACK, file, aspect: '16:9', lengthSeconds: 5, baseUrl: 'https://s.example', headers: { authorization: 'Bearer u2c_x' }, fetchImpl: f });
    expect(calls[1].url).toBe(`https://s.example/api/tracks/${TRACK}/visualizer/upload/x`);
    expect((calls[1].init.headers as Record<string, string>).authorization).toBe('Bearer u2c_x');
  });

  it('names the failing step and the server message', async () => {
    const { f } = fakeFetch([() => json({ error: 'The video is over 300 MB.' }, 413)]);
    await expect(sendVisualizer({ trackId: TRACK, file, aspect: '9:16', lengthSeconds: 1, fetchImpl: f }))
      .rejects.toMatchObject({ step: 'presign', status: 413, message: 'The video is over 300 MB.' });
    const { f: f2 } = fakeFetch([
      () => json({ uploadId: 'n'.repeat(24), uploadUrl: 'https://b/x', method: 'PUT', headers: {} }),
      () => new Response('nope', { status: 403 }),
    ]);
    await expect(sendVisualizer({ trackId: TRACK, file, aspect: '9:16', lengthSeconds: 1, fetchImpl: f2 })).rejects.toBeInstanceOf(VisualizerUploadError);
  });
});
