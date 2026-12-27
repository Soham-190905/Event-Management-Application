import type {
  CancelReason,
  EffectiveRegistrationStatus,
  EventCategory,
  EventStatus,
  ReferralSource,
  RegistrationStatus,
  Role,
} from './enums';

/** Shapes of the API responses (SPEC §8.3). Every date is an ISO-8601 UTC string. */

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  organization: string | null;
  designation: string | null;
  timeZone: string;
}

/** Response of login and signup. */
export interface AuthSessionDto {
  token: string;
  expiresAt: string;
  user: UserDto;
}

export interface EventDto {
  id: string;
  name: string;
  description: string;
  category: EventCategory;
  venue: string;
  startAt: string;
  endAt: string;
  capacity: number;
  requiresApproval: boolean;
  status: EventStatus;
  approvedRegistrations: number;
  /** Unexpired pending requests only. */
  pendingRegistrations: number;
  availableSeats: number;
  isFull: boolean;
  cancelledAt: string | null;
  cancellationReason: string | null;
  organizer: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface ConflictDto {
  eventId: string;
  name: string;
  startAt: string;
  endAt: string;
}

export interface MyRegistrationDto {
  id: string;
  status: RegistrationStatus;
  effectiveStatus: EffectiveRegistrationStatus;
}

/** Response of GET /events/:id. The extra fields are only sent to participants. */
export interface EventDetailsDto extends EventDto {
  myRegistration?: MyRegistrationDto | null;
  conflicts?: ConflictDto[];
}

export interface AffectedParticipantsDto {
  affectedParticipants: number;
}

export interface RegistrationEventDto {
  id: string;
  name: string;
  startAt: string;
  endAt: string;
  venue: string;
  status: EventStatus;
}

export interface RegistrationDto {
  id: string;
  eventId: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  designation: string;
  dietaryRequirements: string | null;
  accessibilityNeeds: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  referralSource: ReferralSource | null;
  notes: string | null;
  status: RegistrationStatus;
  effectiveStatus: EffectiveRegistrationStatus;
  registeredAt: string;
  decidedAt: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  cancelReason: CancelReason | null;
}

/** A participant's own registration, with its event. */
export interface RegistrationWithEventDto extends RegistrationDto {
  event: RegistrationEventDto;
}

export interface OrganizerDashboardDto {
  stats: {
    totalEvents: number;
    upcoming: number;
    ongoing: number;
    completed: number;
    cancelled: number;
    totalRegistrations: number;
    approvedRegistrations: number;
    pendingRequests: number;
  };
  registrationsPerEvent: {
    eventId: string;
    name: string;
    approved: number;
    pending: number;
    capacity: number;
  }[];
  registrationsOverTime: { date: string; count: number }[];
  eventsByStatus: { status: EventStatus; count: number }[];
  upcomingEvents: EventDto[];
  eventsWithPending: { eventId: string; name: string; pending: number }[];
}

export interface ParticipantDashboardDto {
  stats: { upcoming: number; pending: number; attended: number; closed: number };
  upcomingRegistrations: RegistrationWithEventDto[];
}

export type DashboardDto = OrganizerDashboardDto | ParticipantDashboardDto;
