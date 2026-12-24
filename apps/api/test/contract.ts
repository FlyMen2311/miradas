import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Ajv2020 } from 'ajv/dist/2020';
import { parse } from 'yaml';

/** The approved contracts, one per spec; the API's operations and answers must fit them. */
const CONTRACTS = [
  '001-fundacion/contracts/health.openapi.yaml',
  '002-identidad-perfil/contracts/me.openapi.yaml',
  '003-visibilidad-cercania/contracts/nearby.openapi.yaml',
  '004-miradas/contracts/looks.openapi.yaml',
  '005-chat-contactos/contracts/chat.openapi.yaml',
  '006-segunda-oportunidad/contracts/marks.openapi.yaml',
  '007-seguridad-moderacion/contracts/safety.openapi.yaml',
  '008-avisos/contracts/notices.openapi.yaml',
];

/** Approved and still to be written; empty when spec 007 is finished. */
const NOT_YET: string[] = [];

const documents = CONTRACTS.map((path) =>
  parse(readFileSync(resolve(__dirname, '../../../specs', path), 'utf8')),
);

const merged = (
  part: 'schemas' | 'responses' | 'requestBodies' | 'securitySchemes' | 'parameters',
) => Object.assign({}, ...documents.map((document) => document.components?.[part]));

const schemas = merged('schemas');
// What the contract of spec 007 adds to those of 002 and 005.
schemas.Me.properties.newPhoto = { $ref: '#/components/schemas/PhotoStatus' };
schemas.Message.properties.covered = schemas.ChatMessage.properties.covered;

export const contract = {
  // A later spec may change one operation of a path and leave the others as they were.
  paths: documents.reduce((all, { paths }) => {
    for (const [path, methods] of Object.entries(paths)) {
      if (NOT_YET.includes(path)) continue;
      all[path] = { ...all[path], ...(methods as object) };
    }
    return all;
  }, {}),
  components: {
    schemas,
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
