import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  AdminGetUserCommand,
  AdminSetUserPasswordCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import type { CloudFormationCustomResourceEvent } from 'aws-lambda';
import { z } from 'zod';
import { config } from '../lib/config';
import { plates, profiles } from './fixtures';
import { seedDemo } from './seed';

const s3 = new S3Client({});
const cognito = new CognitoIdentityProviderClient({});
const secrets = new SecretsManagerClient({});

async function uploadPhoto(assetKey: string, destinationKey: string) {
  const body = await readFile(join(__dirname, 'assets', basename(assetKey)));
  await s3.send(
    new PutObjectCommand({
      Bucket: config.imageBucket,
      Key: destinationKey,
      Body: body,
      ContentType: 'image/jpeg',
    }),
  );
}

async function prepareViewer(userPoolId: string, secretId: string) {
  const secret = await secrets.send(new GetSecretValueCommand({ SecretId: secretId }));
  const { email, password } = z
    .object({ email: z.email(), password: z.string().min(8) })
    .parse(JSON.parse(secret.SecretString ?? '{}'));

  const user = await cognito.send(
    new AdminGetUserCommand({ UserPoolId: userPoolId, Username: email }),
  );
  const userId = user.UserAttributes?.find((attribute) => attribute.Name === 'sub')?.Value;
  if (!userId) throw new Error('The demo Cognito user has no sub');
  await cognito.send(
    new AdminSetUserPasswordCommand({
      UserPoolId: userPoolId,
      Username: user.Username,
      Password: password,
      Permanent: true,
    }),
  );
  return userId;
}

export async function handler(event: CloudFormationCustomResourceEvent) {
  // CloudFormation deletes the user, secret, table, and bucket with the stack.
  if (event.RequestType === 'Delete') return;
  const { USER_POOL_ID, DEMO_SECRET_ARN } = process.env;
  if (!USER_POOL_ID || !DEMO_SECRET_ARN || !config.imageBucket) {
    throw new Error('Missing demo resource configuration');
  }

  const assetKeys = [
    ...profiles.map(({ avatarKey }) => avatarKey),
    ...plates.map(({ imageKey }) => imageKey),
  ];
  const [viewerId] = await Promise.all([
    prepareViewer(USER_POOL_ID, DEMO_SECRET_ARN),
    Promise.all(assetKeys.map((key) => uploadPhoto(key, key))),
  ]);
  await seedDemo(viewerId, uploadPhoto);
  return { PhysicalResourceId: 'bemeal-dev-demo-data' };
}
