import { afterEach, describe, expect, it } from 'vitest';
import { openValkey } from '../src/valkey/valkey.module';
import { startValkey } from './services';

describe('the position store', () => {
  let close: (() => unknown) | undefined;
  afterEach(() => close?.());

  it('writes nothing to disk', async () => {
    const server = await startValkey();
    const valkey = openValkey(server.url);
    close = async () => {
      valkey.disconnect();
      await server.stop();
    };
    await valkey.set('key', 'value');
    expect(await valkey.get('key')).toBe('value');
    expect(await valkey.config('GET', 'save')).toEqual(['save', '']);
    expect(await valkey.config('GET', 'appendonly')).toEqual(['appendonly', 'no']);
  });

  it('fails at once when it is down, instead of leaving requests waiting', async () => {
    const valkey = openValkey('redis://127.0.0.1:1');
    close = () => valkey.disconnect();
    const from = Date.now();
    await expect(valkey.get('key')).rejects.toThrow();
    await expect(valkey.get('key')).rejects.toThrow();
    expect(Date.now() - from).toBeLessThan(3_000);
  });
});
