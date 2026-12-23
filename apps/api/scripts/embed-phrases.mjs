/**
 * Turns the phrases the photos are compared with into numbers, `src/modules/moderation/adapters/phrases.json`. Only
 * needed to change them: the model of texts does not reach the server (spec 007, research D1).
 *
 *   mkdir /tmp/phrases && cd /tmp/phrases && npm install @huggingface/transformers@4.3.2
 *   cp <repository>/apps/api/scripts/embed-phrases.mjs . && node embed-phrases.mjs > phrases.json
 */
import { AutoTokenizer, SiglipTextModel } from '@huggingface/transformers';

const MODEL = 'Xenova/siglip-base-patch16-224';
const REVISION = '4649052661e53c7000355844105f8a1792088239';
const PHRASES = {
  harmless: [
    'a portrait of a person',
    'a selfie',
    'a person smiling',
    'a group of friends',
    'a person outdoors',
    'a drawing of a person',
    'an animal',
    'food',
    'a landscape',
  ],
  violent: [
    'a person pointing a gun',
    'a photo of a gun',
    'a person holding a knife as a weapon',
    'people fighting',
    'blood and gore',
    'a dead body',
    'an injured person bleeding',
  ],
};

const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { revision: REVISION });
const model = await SiglipTextModel.from_pretrained(MODEL, { revision: REVISION, dtype: 'q8' });

async function numbers(phrase) {
  const { pooler_output } = await model(
    tokenizer([phrase], { padding: 'max_length', truncation: true }),
  );
  const values = [...pooler_output.data];
  const length = Math.hypot(...values);
  return values.map((value) => Number((value / length).toFixed(5)));
}

const result = {};
for (const [kind, phrases] of Object.entries(PHRASES)) {
  result[kind] = [];
  for (const phrase of phrases) result[kind].push({ phrase, numbers: await numbers(phrase) });
}
process.stdout.write(`${JSON.stringify(result)}\n`);
