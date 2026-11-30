import { describe, expect, it } from 'vitest';
import { audioExt, beatFileProblem, cleanTitle, localBeatPath, pluginBeatKey } from './beats';

const U = '40000000-0000-4000-8000-0000000000a1';
const N = 'abcdefghijklmnopqrstuvwx';

describe('plugin beats', () => {
  it('keys are minted from the owner and the nonce, never from the client', () => {
    expect(pluginBeatKey(U, N, 'wav')).toBe(`tracks/plugin/${U}/${N}.wav`);
    expect(() => pluginBeatKey(U, '../../x', 'wav')).toThrow();
    expect(() => pluginBeatKey(U, N, 'exe')).toThrow();
    expect(() => pluginBeatKey('../other', N, 'wav')).toThrow();
  });
  it('local copies live under /uploads/plugin', () => {
    expect(localBeatPath(pluginBeatKey(U, N, 'mp3'))).toBe(`/uploads/plugin/${U}/${N}.mp3`);
  });
  it('accepts the store audio formats only', () => {
    expect(audioExt('Night Shift 140 Fm.WAV')).toBe('wav');
    expect(audioExt('beat.flp')).toBeNull();
    expect(audioExt('wav')).toBeNull();
    expect(beatFileProblem('a.wav', 10)).toBeNull();
    expect(beatFileProblem('a.flp', 10)?.status).toBe(415);
    expect(beatFileProblem('a.wav', 0)?.status).toBe(400);
    expect(beatFileProblem('a.wav', 600 * 1024 * 1024)?.status).toBe(413);
  });
  it('cleans titles', () => {
    expect(cleanTitle('  Night\tShift ')).toBe('Night Shift');
    expect(cleanTitle('')).toBeNull();
    expect(cleanTitle(null)).toBeNull();
  });
});
