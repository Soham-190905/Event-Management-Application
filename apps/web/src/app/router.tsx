import type { ReactNode } from 'react';
import { Navigate, type RouteObject } from 'react-router';
import { LoginPage } from '../features/auth/LoginPage';
import { SignupPage } from '../features/auth/SignupPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { CreateEventPage } from '../features/events/CreateEventPage';
import { EditEventPage } from '../features/events/EditEventPage';
import { EventDetailsPage } from '../features/events/EventDetailsPage';
import { EventListPage } from '../features/events/EventListPage';
import { MyEventsPage } from '../features/events/MyEventsPage';
import { ManageRegistrationsPage } from '../features/registrations/ManageRegistrationsPage';
import { MyRegistrationsPage } from '../features/registrations/MyRegistrationsPage';
import { RegistrationWizard } from '../features/registrations/RegistrationWizard/RegistrationWizard';
import { ErrorFallback } from './ErrorBoundary';
import { ForbiddenPage } from './ForbiddenPage';
import { NotFoundPage } from './NotFoundPage';

/** Every page has its own fallback, so an error in one page doesn't take down the whole app. */
function page(path: string, element: ReactNode): RouteObject {
  return { path, element, errorElement: <ErrorFallback /> };
}

/** All addresses from SPEC §5. To build a page, change its own file, not this one. */
export const routes: RouteObject[] = [
  page('/login', <LoginPage />),
  page('/signup', <SignupPage />),
  page('/', <Navigate to="/dashboard" replace />),
  page('/dashboard', <DashboardPage />),
  page('/events', <EventListPage />),
  page('/events/:id', <EventDetailsPage />),
  page('/events/:id/register', <RegistrationWizard />),
  page('/my-registrations', <MyRegistrationsPage />),
  page('/organizer/events', <MyEventsPage />),
  page('/organizer/events/new', <CreateEventPage />),
  page('/organizer/events/:id/edit', <EditEventPage />),
  page('/organizer/events/:id/registrations', <ManageRegistrationsPage />),
  page('/403', <ForbiddenPage />),
  page('*', <NotFoundPage />),
];
