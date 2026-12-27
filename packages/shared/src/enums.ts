// The database repeats the stored values as CHECK lists (database design §3.4). Change both together.
type ValueOf<T> = T[keyof T];

export const Role = {
  ORGANIZER: 'ORGANIZER',
  PARTICIPANT: 'PARTICIPANT',
} as const;
export type Role = ValueOf<typeof Role>;

export const EventCategory = {
  CONFERENCE: 'CONFERENCE',
  WORKSHOP: 'WORKSHOP',
  MEETUP: 'MEETUP',
  WEBINAR: 'WEBINAR',
  HACKATHON: 'HACKATHON',
  SEMINAR: 'SEMINAR',
  SOCIAL: 'SOCIAL',
  OTHER: 'OTHER',
} as const;
export type EventCategory = ValueOf<typeof EventCategory>;

/** Derived from the dates, never stored. */
export const EventStatus = {
  UPCOMING: 'UPCOMING',
  ONGOING: 'ONGOING',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type EventStatus = ValueOf<typeof EventStatus>;

export const RegistrationStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
} as const;
export type RegistrationStatus = ValueOf<typeof RegistrationStatus>;

/** What users see. EXPIRED is derived, never stored. */
export const EffectiveRegistrationStatus = {
  ...RegistrationStatus,
  EXPIRED: 'EXPIRED',
} as const;
export type EffectiveRegistrationStatus = ValueOf<typeof EffectiveRegistrationStatus>;

export const CancelReason = {
  BY_PARTICIPANT: 'BY_PARTICIPANT',
  BY_ORGANIZER: 'BY_ORGANIZER',
  EVENT_CANCELLED: 'EVENT_CANCELLED',
} as const;
export type CancelReason = ValueOf<typeof CancelReason>;

export const ReferralSource = {
  SOCIAL_MEDIA: 'SOCIAL_MEDIA',
  FRIEND_COLLEAGUE: 'FRIEND_COLLEAGUE',
  EMAIL: 'EMAIL',
  WEBSITE: 'WEBSITE',
  COLLEGE_COMPANY: 'COLLEGE_COMPANY',
  OTHER: 'OTHER',
} as const;
export type ReferralSource = ValueOf<typeof ReferralSource>;

export const EmailType = {
  REGISTRATION_RECEIVED: 'REGISTRATION_RECEIVED',
  NEW_REGISTRATION_REQUEST: 'NEW_REGISTRATION_REQUEST',
  REGISTRATION_CONFIRMED: 'REGISTRATION_CONFIRMED',
  REGISTRATION_APPROVED: 'REGISTRATION_APPROVED',
  REGISTRATION_REJECTED: 'REGISTRATION_REJECTED',
  REGISTRATION_CANCELLED: 'REGISTRATION_CANCELLED',
  EVENT_CANCELLED: 'EVENT_CANCELLED',
  EVENT_UPDATED: 'EVENT_UPDATED',
  EVENT_REMINDER: 'EVENT_REMINDER',
} as const;
export type EmailType = ValueOf<typeof EmailType>;

export const OutboxStatus = {
  PENDING: 'PENDING',
  SENDING: 'SENDING',
  SENT: 'SENT',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;
export type OutboxStatus = ValueOf<typeof OutboxStatus>;
