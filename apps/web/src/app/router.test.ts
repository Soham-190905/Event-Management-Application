import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './router';

describe('routes', () => {
  it.each([
    ['/login', '/login'],
    ['/signup', '/signup'],
    ['/', '/'],
    ['/dashboard', '/dashboard'],
    ['/events', '/events'],
    ['/events/42', '/events/:id'],
    ['/events/42/register', '/events/:id/register'],
    ['/my-registrations', '/my-registrations'],
    ['/organizer/events', '/organizer/events'],
    ['/organizer/events/new', '/organizer/events/new'],
    ['/organizer/events/42/edit', '/organizer/events/:id/edit'],
    ['/organizer/events/42/registrations?tab=pending', '/organizer/events/:id/registrations'],
    ['/403', '/403'],
    ['/unknown/page', '*'],
  ])('%s opens the page for %s', (address, path) => {
    const route = matchRoutes(routes, address)?.at(-1)?.route;
    expect(route?.path).toBe(path);
    expect(route?.errorElement).toBeDefined();
  });
});
