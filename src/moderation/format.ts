// Shared helpers for moderation warnings and music notices (notifications,
// the warnings screens, the dashboard and the watch screen). Strings are the
// English source; t() translates them (src/i18n/moderation.ts).

import type { ModerationAction, ModerationCategory, ModerationState, NotificationItem } from '@/types/api';

const moderationTypes = ['moderation_warning', 'moderation_review', 'moderation_update', 'music_notice'];

export function isModerationNotification(type: string) {
  return moderationTypes.includes(type);
}

const updateEvents: Record<string, string> = {
  channel_banned: 'Your channel was banned after reaching the warning limit',
  channel_restored: 'Your channel is active again',
  warning_reversed: 'A warning on your video was reversed',
  appeal_approved: 'Your appeal was approved',
  appeal_denied: 'Your appeal was denied',
  review_cleared: 'Your video passed review and is public again',
  account_suspended: 'Your account was suspended by a moderator',
  account_banned: 'Your account was banned by a moderator',
  account_restored: 'Your account is active again',
  channel_suspended: 'Your channel was suspended by a moderator',
  channel_banned_by_moderator: 'Your channel was banned by a moderator',
  channel_reactivated: 'Your channel is active again',
};

/** One-line summary of a moderation notification, or '' for other types. */
export function moderationNotificationSummary(item: Pick<NotificationItem, 'type' | 'metadata'>, t: (source: string) => string) {
  switch (item.type) {
    case 'moderation_warning': return t('Your video received a community guidelines warning');
    case 'moderation_review': return t('Your video is being reviewed by a moderator');
    case 'music_notice': return t('Music from GilTube Music was found in your video');
    case 'moderation_update': {
      const event = typeof item.metadata?.event === 'string' ? item.metadata.event : '';
      return t(updateEvents[event] || 'Update about a warning on your channel');
    }
    default: return '';
  }
}

export const categoryLabels: Record<ModerationCategory, string> = {
  sexual: 'Sexual content',
  gore: 'Graphic gore',
  violence: 'Heavy violence',
};

export const stateLabels: Record<ModerationState, string> = {
  under_review: 'Under review',
  active: 'Active',
  expired: 'Expired',
  dismissed: 'Cleared',
  reversed: 'Reversed',
};

export const actionLabels: Record<ModerationAction, string> = {
  none: 'Video left up',
  held: 'Hidden during review',
  removed: 'Removed from public',
  deleted: 'Video deleted',
  age_restricted: 'Age-restricted (18+)',
};

export const originLabels: Record<string, string> = {
  automatic: 'Detected automatically',
  review: 'Confirmed by a moderator',
  admin: 'Issued by a moderator',
};

/** "1:05" / "1:02:03" */
export function formatTimestamp(seconds: number) {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
