import { createHash } from 'node:crypto';
import type { FastifyReply } from 'fastify';

// What can be tapped is 44 points high or more: the padding of a link does not move the lines around it.
const STYLE = `:root{color-scheme:light dark;--ink:#0b2420;--paper:#eef6f3;--action:#0b5c4c;--on:#fff;--bad:#a3182b}
@media(prefers-color-scheme:dark){:root{--ink:#e8f5f1;--paper:#0b1b18;--action:#8ff0d2;--on:#06231d;--bad:#ffb3bd}}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:1.0625rem/1.6 system-ui,sans-serif}
main{max-width:34rem;margin:0 auto;padding:2.5rem 1.25rem}h1{font-size:1.9rem;line-height:1.2}
label{display:block;font-weight:600;margin-top:1.25rem}.sure{display:flex;gap:.75rem;align-items:flex-start;font-weight:400}
.sure input{width:1.5rem;height:1.5rem;flex:none}
.field{width:100%;min-height:3rem;margin-top:.35rem;padding:.6rem .9rem;font:inherit;color:inherit;background:transparent;border:2px solid currentColor;border-radius:.75rem}
button{min-height:3rem;width:100%;margin-top:1.5rem;border:0;border-radius:1.5rem;background:var(--action);color:var(--on);font:inherit;font-weight:700;cursor:pointer}
img{display:block;max-width:100%;border-radius:1rem}blockquote{margin:.5rem 0;padding:.6rem .9rem;border-left:4px solid var(--action);overflow-wrap:anywhere}li{margin-bottom:.75rem}.late{color:var(--bad);font-weight:600}
:focus-visible{outline:3px solid var(--action);outline-offset:3px}.error{color:var(--bad);font-weight:600}a{color:inherit;padding:.8rem 0}summary,.sure{padding:.55rem 0}`;

const POLICY = [
  "default-src 'none'",
  `style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'`,
  "form-action 'self'",
  "img-src 'self'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
export const asText = (text: string) => text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? '');

export function page(title: string, content: string, error?: string): string {
  const alert = error ? `<p class="error" role="alert">${error}</p>` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Miradas</title><style>${STYLE}</style></head><body><main><h1>${title}</h1>${alert}${content}</main></body></html>`;
}

export async function send(reply: FastifyReply, status: number, html: string): Promise<void> {
  await reply
    .status(status)
    .header('content-type', 'text/html; charset=utf-8')
    .header('cache-control', 'no-store')
    .header('referrer-policy', 'no-referrer')
    .header('x-content-type-options', 'nosniff')
    .header('content-security-policy', POLICY)
    .send(html);
}

/** One field of a form, if it is text. */
export const field = (body: unknown, name: string): string => {
  const value = (body as Record<string, unknown> | undefined)?.[name];
  return typeof value === 'string' ? value.trim() : '';
};
