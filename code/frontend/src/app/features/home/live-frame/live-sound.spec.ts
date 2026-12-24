import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVE_SOUND_KEY, LiveSound } from './live-sound';

const TONIGHT = '2026-12-23T12:00:00Z';
const TOMORROW = '2026-12-24T12:00:00Z';

describe('LiveSound', () => {
  let sound: LiveSound;
  const stored = () => JSON.parse(localStorage.getItem(LIVE_SOUND_KEY) ?? 'null');

  beforeEach(() => {
    localStorage.clear();
    sound = TestBed.inject(LiveSound);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('lets each session be heard once', () => {
    expect(sound.allows(TONIGHT)).toBe(true);
    sound.heard(TONIGHT);
    expect(stored()).toEqual({ heard: TONIGHT });
    expect(sound.allows(TONIGHT)).toBe(false);
    expect(sound.allows(TOMORROW)).toBe(true);
  });

  it('stays off in later sessions until the visitor turns it on', () => {
    sound.heard(TONIGHT);
    sound.choose(false);
    expect(stored()).toEqual({ sound: 'off', heard: TONIGHT });
    expect(sound.allows(TOMORROW)).toBe(false);
    sound.choose(true);
    expect(stored()).toEqual({ heard: TONIGHT });
    expect(sound.allows(TOMORROW)).toBe(true);
  });

  it('sees at once that the device data was cleared', () => {
    sound.heard(TONIGHT);
    sound.choose(false);
    localStorage.removeItem(LIVE_SOUND_KEY);
    expect(sound.allows(TONIGHT)).toBe(true);
  });

  it.each(['{', '[]', '"x"', 'null', '{"sound":1,"heard":{}}'])('reads %s as no choice', (raw) => {
    localStorage.setItem(LIVE_SOUND_KEY, raw);
    expect(sound.allows(TONIGHT)).toBe(true);
    sound.heard(TONIGHT);
    expect(stored()).toEqual({ heard: TONIGHT });
  });

  it('works while storage is refused', () => {
    const refuse = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(refuse);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
    expect(() => {
      sound.heard(TONIGHT);
      sound.choose(false);
    }).not.toThrow();
    expect(sound.allows(TONIGHT)).toBe(true);
  });
});
