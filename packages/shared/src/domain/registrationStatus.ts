import { EffectiveRegistrationStatus, RegistrationStatus } from '../enums';

export function effectiveRegistrationStatus(
  status: RegistrationStatus,
  eventStartAt: Date,
  now: Date,
): EffectiveRegistrationStatus {
  const isExpired = status === RegistrationStatus.PENDING && now >= eventStartAt;
  return isExpired ? EffectiveRegistrationStatus.EXPIRED : status;
}

export function holdsSeat(status: RegistrationStatus, eventStartAt: Date, now: Date): boolean {
  const effectiveStatus = effectiveRegistrationStatus(status, eventStartAt, now);
  return (
    effectiveStatus === EffectiveRegistrationStatus.APPROVED ||
    effectiveStatus === EffectiveRegistrationStatus.PENDING
  );
}
