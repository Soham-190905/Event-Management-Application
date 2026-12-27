// Scopes from SPEC §13.2. A commit may also have no scope.
const scopes = [
  'web',
  'api',
  'shared',
  'events',
  'registrations',
  'approvals',
  'conflicts',
  'notifications',
  'dashboard',
  'auth',
  'ci',
  'deps',
];

export default {
  extends: ['@commitlint/config-conventional'],
  rules: { 'scope-enum': [2, 'always', scopes] },
};
