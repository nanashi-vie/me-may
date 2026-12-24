export interface AdminLiveClip {
  id: string;
  status: 'PROCESSING' | 'READY' | 'FAILED';
  /** Only for FAILED. */
  errorCode: string | null;
  /** Preview paths, only for READY. */
  video: string | null;
  poster: string | null;
  /** False for a clip without sound, and until it is READY. */
  sound: boolean;
}
/** Every call under /admin/live answers with all of it. */
export interface AdminLive {
  live: boolean;
  serverNow: string;
  /** Both null when not live. */
  startsAt: string | null;
  endsAt: string | null;
  canExtend: boolean;
  /** The clip visitors see now. */
  clipId: string | null;
  clips: AdminLiveClip[];
  /** What TikTok says about the running live. */
  tiktok: 'LIVE' | 'NOT_SEEN' | 'UNKNOWN';
  /** When the server ended the live because of TikTok; null once that is not worth telling. */
  autoStoppedAt: string | null;
}
