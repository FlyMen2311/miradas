/**
 * Request interceptor for the API client: in React Native the session cookie is kept by the accounts client, so each
 * request has to carry it. One that brings its own is left as it is: with the phone locked the store cannot be read.
 */
export function withSession(getCookie: () => Promise<string>) {
  return async (request: Request): Promise<Request> => {
    if (request.headers.has('cookie')) return request;
    const cookie = await getCookie();
    if (cookie) request.headers.set('cookie', cookie);
    return request;
  };
}
