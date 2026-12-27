import { EventStatus } from '../enums';

export interface EventTimes {
  startAt: Date;
  endAt: Date;
  cancelledAt: Date | null;
}

export function deriveEventStatus(event: EventTimes, now: Date): EventStatus {
  if (event.cancelledAt !== null) return EventStatus.CANCELLED;
  if (now < event.startAt) return EventStatus.UPCOMING;
  if (now <= event.endAt) return EventStatus.ONGOING;
  return EventStatus.COMPLETED;
}
