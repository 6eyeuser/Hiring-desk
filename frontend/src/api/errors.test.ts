import { friendlyErrorMessage } from './errors';

describe('friendlyErrorMessage', () => {
  it('never leaks a raw method-not-allowed response', () => {
    const message = friendlyErrorMessage(405, 'Method "GET" not allowed.');
    expect(message).toBe('Something went wrong on our side. Try again.');
    expect(message).not.toMatch(/GET|method/i);
  });

  it('explains access and missing records plainly', () => {
    expect(friendlyErrorMessage(403, 'Forbidden')).toBe('You do not have access to this.');
    expect(friendlyErrorMessage(404, 'Not found')).toBe('We could not find that.');
  });

  it('keeps human validation messages for 400 responses', () => {
    expect(friendlyErrorMessage(400, 'Enter a valid email address.')).toBe(
      'Enter a valid email address.',
    );
    expect(friendlyErrorMessage(400, 'Method "PATCH" not allowed.')).toBe(
      'Check the details and try again.',
    );
  });

  it('covers rate limits, outages and network failures', () => {
    expect(friendlyErrorMessage(429)).toMatch(/too many requests/i);
    expect(friendlyErrorMessage(503, 'upstream unavailable')).toMatch(/our side/i);
    expect(friendlyErrorMessage(0)).toMatch(/could not reach the server/i);
  });
});
