/**
 * Request interceptor for the API client: in React Native the session cookie is kept by the accounts client, so each
 * request has to carry it.
 */
export function withSession(getCookie: () => Promise<string>) {
  return async (request: Request): Promise<Request> => {
    const cookie = await getCookie();
    if (cookie) request.headers.set('cookie', cookie);
    return request;
  };
}
