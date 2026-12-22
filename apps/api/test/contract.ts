import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020';
import { parse } from 'yaml';

/** The approved contracts, one per spec; the API's operations and answers must fit them. */
const CONTRACTS = [
  '001-fundacion/contracts/health.openapi.yaml',
  '002-identidad-perfil/contracts/me.openapi.yaml',
  '003-visibilidad-cercania/contracts/nearby.openapi.yaml',
];

/**
 * Approved but still to be built: spec 003 comes in three pull requests (its tasks.md). The test that compares the API
 * with the contracts fails if one of them is served while it is still here.
 */
const TO_BE_BUILT = new Set([
  '/v1/nearby',
  '/v1/nearby/{id}/photo',
  '/v1/nearby/{id}/dismissal',
  '/v1/blocks',
  '/v1/reports',
]);

const documents = CONTRACTS.map((path) =>
  parse(readFileSync(resolve(__dirname, '../../../specs', path), 'utf8')),
);

const merged = (
  part: 'schemas' | 'responses' | 'requestBodies' | 'securitySchemes' | 'parameters',
) => Object.assign({}, ...documents.map((document) => document.components?.[part]));

export const contract = {
  paths: Object.fromEntries(
    documents
      .flatMap((document) => Object.entries(document.paths))
      .filter(([path]) => !TO_BE_BUILT.has(path)),
  ),
  components: {
    schemas: merged('schemas'),
    responses: merged('responses'),
    requestBodies: merged('requestBodies'),
    securitySchemes: merged('securitySchemes'),
    parameters: merged('parameters'),
  },
};

/** Validates a body against a schema of the contract, `$ref`s included. */
export function fitsSchema(name: string, body: unknown): { ok: boolean; errors: string } {
  const ajv = new Ajv2020({ strict: false });
  ajv.addSchema({ $id: 'contract', components: contract.components });
  const validate = ajv.compile({ $ref: `contract#/components/schemas/${name}` });
  const ok = validate(body);
  return { ok, errors: ajv.errorsText(validate.errors) };
}
