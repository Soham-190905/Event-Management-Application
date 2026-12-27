/**
 * The names of the cached data (SPEC §10.3). A change invalidates every key it affects.
 * Lists add their filters at the end: `[...queryKeys.events, filters]`.
 */
export const queryKeys = {
  events: ['events'],
  event: (id: string) => ['event', id] as const,
  dashboard: ['dashboard'],
  registrations: (eventId: string) => ['registrations', eventId] as const,
  myRegistrations: ['myRegistrations'],
} as const;
