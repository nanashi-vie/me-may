import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

export const LIVE_SOUND_KEY = 'memay.live.v1';

interface Saved {
  /** The visitor turned the speaker off. */
  sound?: 'off';
  /** `startsAt` of the last session that was heard. */
  heard?: string;
}

/**
 * What this browser remembers about the sound of the live clip. Read again each time, so clearing the device data
 * counts at once. Storage that is refused or unreadable counts as nothing saved.
 */
@Injectable({ providedIn: 'root' })
export class LiveSound {
  private readonly doc = inject(DOCUMENT);

  /**
   * Whether the clip may play with sound: once per session, and not after the speaker was turned off. `again` is for a
   * clip that has had its sound and goes on.
   */
  allows(session: string, again = false): boolean {
    const { sound, heard } = this.read();
    return sound !== 'off' && (again || heard !== session);
  }

  /** The visitor pressed the speaker. */
  choose(on: boolean): void {
    this.write({ ...this.read(), sound: on ? undefined : 'off' });
  }

  heard(session: string): void {
    this.write({ ...this.read(), heard: session });
  }

  private read(): Saved {
    try {
      const saved = JSON.parse(this.doc.defaultView?.localStorage?.getItem(LIVE_SOUND_KEY) ?? 'null');
      return {
        sound: saved?.sound === 'off' ? 'off' : undefined,
        heard: typeof saved?.heard === 'string' ? saved.heard : undefined,
      };
    } catch {
      return {};
    }
  }

  private write(saved: Saved): void {
    try {
      this.doc.defaultView?.localStorage?.setItem(LIVE_SOUND_KEY, JSON.stringify(saved));
    } catch {
      /* Storage may be denied; the speaker still works. */
    }
  }
}
