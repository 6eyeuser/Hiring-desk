const GENERIC = 'Something went wrong on our side. Try again.';

function looksTechnical(detail: string) {
  return /method "|not allowed|traceback|exception|error at|invalid token|field required/i.test(detail);
}

export function friendlyErrorMessage(status: number, detail?: string): string {
  const message = (detail ?? '').trim();
  if (status === 401) return 'Your session expired. Please sign in again.';
  if (status === 403) return 'You do not have access to this.';
  if (status === 404) return 'We could not find that.';
  if (status === 405 || status >= 500) return GENERIC;
  if (status === 429) return 'Too many requests. Wait a moment and try again.';
  if (status === 0) return 'Could not reach the server. Check that it is running and try again.';
  if (status === 400 && message && !looksTechnical(message)) return message;
  return 'Check the details and try again.';
}
