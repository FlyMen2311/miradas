// The real services of the compose stack, one container each (principle V). Same images as compose.yaml.
import { HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { GenericContainer, Wait } from 'testcontainers';
import { POSTGRES_IMAGE } from './postgres';

export async function startPostgres() {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE).start();
  return { url: container.getConnectionUri(), stop: () => container.stop() };
}

export async function startValkey() {
  const container = await new GenericContainer('valkey/valkey:9.2.2-alpine3.25')
    .withCommand(['valkey-server', '--save', '', '--appendonly', 'no'])
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage('Ready to accept connections'))
    .start();
  return {
    url: `redis://${container.getHost()}:${container.getMappedPort(6379)}`,
    stop: () => container.stop(),
  };
}

export async function startPhotoStore() {
  const container = await new GenericContainer('rustfs/rustfs:1.1.0')
    .withEnvironment({ RUSTFS_ACCESS_KEY: 'test', RUSTFS_SECRET_KEY: 'test-only-password' })
    .withExposedPorts(9000)
    .withWaitStrategy(Wait.forHttp('/health/ready', 9000))
    .start();
  const endpoint = `http://${container.getHost()}:${container.getMappedPort(9000)}`;
  const client = new S3Client({
    endpoint,
    region: 'us-east-1',
    forcePathStyle: true,
    credentials: { accessKeyId: 'test', secretAccessKey: 'test-only-password' },
  });
  return {
    endpoint,
    /** Whether the bucket of the tests holds that object. */
    has: (key: string) =>
      client.send(new HeadObjectCommand({ Bucket: 'miradas-photos', Key: key })).then(
        () => true,
        () => false,
      ),
    stop: () => container.stop(),
  };
}

export async function startMailbox() {
  const container = await new GenericContainer('axllent/mailpit:v1.35.1')
    .withExposedPorts(1025, 8025)
    .withWaitStrategy(Wait.forHttp('/readyz', 8025))
    .start();
  const host = container.getHost();
  const api = `http://${host}:${container.getMappedPort(8025)}/api/v1`;
  return {
    smtpUrl: `smtp://${host}:${container.getMappedPort(1025)}`,
    /** Every message received, newest first, with its text. */
    async messages(): Promise<{ to: string; subject: string; text: string }[]> {
      const list = (await (await fetch(`${api}/messages`)).json()) as {
        messages: { ID: string }[];
      };
      return Promise.all(
        list.messages.map(async ({ ID }) => {
          const mail = (await (await fetch(`${api}/message/${ID}`)).json()) as {
            To: { Address: string }[];
            Subject: string;
            Text: string;
          };
          return { to: mail.To[0]?.Address ?? '', subject: mail.Subject, text: mail.Text };
        }),
      );
    },
    stop: () => container.stop(),
  };
}
