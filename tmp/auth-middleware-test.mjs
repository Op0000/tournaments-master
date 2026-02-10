import { requireAuth } from '../src/dashboard/auth.js';

function makeRes() {
  let statusCode = null;
  let jsonBody = null;
  let redirectedTo = null;
  return {
    status(code) { statusCode = code; return this; },
    json(obj) { jsonBody = obj; return this; },
    redirect(url) { redirectedTo = url; return this; },
    _debug() { return { statusCode, jsonBody, redirectedTo }; }
  };
}

(async function run() {
  // Case 1: API path without session
  const req1 = { path: '/api/auth/me', headers: { accept: 'application/json' } };
  const res1 = makeRes();
  let nextCalled1 = false;
  requireAuth(req1, res1, () => { nextCalled1 = true; });
  console.log('Case 1 (API, no session):', res1._debug(), 'nextCalled:', nextCalled1);

  // Case 2: Non-API path and Accept JSON
  const req2 = { path: '/some', headers: { accept: 'application/json' } };
  const res2 = makeRes();
  let nextCalled2 = false;
  requireAuth(req2, res2, () => { nextCalled2 = true; });
  console.log('Case 2 (Non-API, Accept JSON, no session):', res2._debug(), 'nextCalled:', nextCalled2);

  // Case 3: Non-API path and no Accept
  const req3 = { path: '/some', headers: {} };
  const res3 = makeRes();
  let nextCalled3 = false;
  requireAuth(req3, res3, () => { nextCalled3 = true; });
  console.log('Case 3 (Non-API, no Accept, no session):', res3._debug(), 'nextCalled:', nextCalled3);

  // Case 4: Has session
  const req4 = { path: '/api/auth/me', session: { accessToken: 'abc' }, headers: {} };
  const res4 = makeRes();
  let nextCalled4 = false;
  requireAuth(req4, res4, () => { nextCalled4 = true; });
  console.log('Case 4 (API with session):', res4._debug(), 'nextCalled:', nextCalled4);
})();