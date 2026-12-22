import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020';
import { parse } from 'yaml';

/** The approved contract of spec 001; the API's answers must fit it. */
export const CONTRACT_PATH = resolve(
  __dirname,
  '../../../specs/001-fundacion/contracts/health.openapi.yaml',
);

export const contract = parse(readFileSync(CONTRACT_PATH, 'utf8'));

/** Validates a body against a schema of the contract, `$ref`s included. */
export function fitsSchema(name: string, body: unknown): { ok: boolean; errors: string } {
  const ajv = new Ajv2020({ strict: false });
  ajv.addSchema({ $id: 'contract', components: contract.components });
  const validate = ajv.compile({ $ref: `contract#/components/schemas/${name}` });
  const ok = validate(body);
  return { ok, errors: ajv.errorsText(validate.errors) };
}
