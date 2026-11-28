import { describe, expect, it } from 'vitest';
import {
  BRIDGE_MESSAGE, audioFileName, checkSendable, classifyDownload, parseBridgeParams, parseCueSheet, readBridgeMessage, trackAudioSrc, trackCoverSrc,
} from './core';

const T = '0b2a3c4d-1111-4222-8333-444455556666';

describe('parseBridgeParams', () => {
  it('reads a track uuid and nothing else', () => {
    expect(parseBridgeParams(`?track=${T}`).trackId).toBe(T);
    expect(parseBridgeParams(`?track=${T.toUpperCase()}`).trackId).toBe(T);
    expect(parseBridgeParams('?track=../etc').trackId).toBeNull();
    expect(parseBridgeParams('?api=https://evil.example').trackId).toBeNull();
    expect(parseBridgeParams('').trackId).toBeNull();
  });
});

describe('classifyDownload / parseCueSheet', () => {
  it('knows a video from a cue sheet from anything else', () => {
    expect(classifyDownload('Night Shift-9x16.mp4')).toBe('video');
    expect(classifyDownload('night-shift.cues.json')).toBe('cues');
    expect(classifyDownload('night-shift.u2cproj')).toBe('other');
    expect(classifyDownload('notes.json')).toBe('other');
  });
  it('accepts only a u2c-cues sheet within the size cap', () => {
    expect(parseCueSheet('{"format":"u2c-cues","version":1}')).toEqual({ format: 'u2c-cues', version: 1 });
    expect(parseCueSheet('{"format":"other"}')).toBeNull();
    expect(parseCueSheet('[1]')).toBeNull();
    expect(parseCueSheet('not json')).toBeNull();
    expect(parseCueSheet(JSON.stringify({ format: 'u2c-cues', pad: 'x'.repeat(600_000) }))).toBeNull();
  });
});

describe('track sources', () => {
  it('audio goes through the owner-gated route, WAV first, and never exposes the reference', () => {
    expect(trackAudioSrc({ wav_url: 'r2://p/a.wav', audio_url: 'r2://p/a.mp3' })).toBe(`/api/audio?src=${encodeURIComponent('r2://p/a.wav')}`);
    expect(trackAudioSrc({ audio_url: 'r2://p/a.mp3' })).toContain('a.mp3');
    expect(trackAudioSrc({})).toBeNull();
  });
  it('the cover is an https URL or a store path only', () => {
    expect(trackCoverSrc({ cover_url: 'https://cdn.example.com/c.jpg' })).toBe('https://cdn.example.com/c.jpg');
    expect(trackCoverSrc({ cover_url: '/uploads/c.jpg' })).toBe('/uploads/c.jpg');
    expect(trackCoverSrc({ cover_url: 'r2://p/c.jpg' })).toBeNull();
    expect(trackCoverSrc({ cover_url: null })).toBeNull();
  });
  it('names the audio file from the title and type', () => {
    expect(audioFileName('Night/Shift', 'audio/wav')).toBe('Night Shift.wav');
    expect(audioFileName('', 'audio/mpeg')).toBe('beat.mp3');
  });
});

describe('checkSendable', () => {
  it('refuses nothing, empty and oversized exports', () => {
    expect(checkSendable(null).ok).toBe(false);
    expect(checkSendable({ size: 0 }).ok).toBe(false);
    expect(checkSendable({ size: 400 * 1024 * 1024 }).ok).toBe(false);
    expect(checkSendable({ size: 30 * 1024 * 1024 }).ok).toBe(true);
  });
});

describe('readBridgeMessage', () => {
  const ok = { type: BRIDGE_MESSAGE, trackId: T, visualizerId: '50000000-0000-4000-8000-000000000001' };
  it('takes only the bridge message from our own origin', () => {
    expect(readBridgeMessage({ origin: 'https://s.example', data: ok }, 'https://s.example')).toEqual(ok);
    expect(readBridgeMessage({ origin: 'https://evil.example', data: ok }, 'https://s.example')).toBeNull();
    expect(readBridgeMessage({ origin: 'https://s.example', data: { ...ok, trackId: 'x' } }, 'https://s.example')).toBeNull();
    expect(readBridgeMessage({ origin: 'https://s.example', data: { type: 'other' } }, 'https://s.example')).toBeNull();
    expect(readBridgeMessage({ origin: 'https://s.example', data: null }, 'https://s.example')).toBeNull();
  });
});
