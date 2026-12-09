import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import type * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import type * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Provider } from 'aws-cdk-lib/custom-resources';
import type { Construct } from 'constructs';
import path from 'node:path';

interface DevDemoProps {
  table: dynamodb.Table;
  imagesBucket: s3.Bucket;
  userPool: cognito.UserPool;
  appTimezone: string;
}

export function addDevDemo(
  scope: Construct,
  { table, imagesBucket, userPool, appTimezone }: DevDemoProps,
) {
  const email = 'table-demo@example.com';
  const credentials = new secretsmanager.Secret(scope, 'DemoCredentials', {
    description: 'Sign-in for the BeMeal dev demo account',
    generateSecretString: {
      secretStringTemplate: JSON.stringify({ email }),
      generateStringKey: 'password',
      passwordLength: 24,
      excludePunctuation: true,
    },
    removalPolicy: cdk.RemovalPolicy.DESTROY,
  });
  const viewer = new cognito.CfnUserPoolUser(scope, 'DemoViewer', {
    userPoolId: userPool.userPoolId,
    username: email,
    messageAction: 'SUPPRESS',
    userAttributes: [
      { name: 'email', value: email },
      { name: 'email_verified', value: 'true' },
    ],
  });
  const seeder = new NodejsFunction(scope, 'DemoSeeder', {
    entry: path.join(import.meta.dirname, '..', '..', 'backend', 'src', 'demo', 'index.ts'),
    handler: 'handler',
    runtime: lambda.Runtime.NODEJS_22_X,
    architecture: lambda.Architecture.ARM_64,
    memorySize: 512,
    timeout: cdk.Duration.minutes(3),
    environment: {
      TABLE_NAME: table.tableName,
      IMAGE_BUCKET: imagesBucket.bucketName,
      APP_TIMEZONE: appTimezone,
      USER_POOL_ID: userPool.userPoolId,
      DEMO_SECRET_ARN: credentials.secretArn,
    },
    bundling: {
      minify: true,
      sourceMap: true,
      target: 'node22',
      commandHooks: {
        beforeBundling: () => [],
        beforeInstall: () => [],
        afterBundling: (input, output) => [
          `cp -R "${input}/backend/src/demo/assets" "${output}/assets"`,
        ],
      },
    },
  });
  const grants = [
    table.grantReadWriteData(seeder),
    imagesBucket.grantPut(seeder, 'demo/fixtures/*'),
    imagesBucket.grantPut(seeder, 'meals/*/*/demo-host-*.jpg'),
    userPool.grant(seeder, 'cognito-idp:AdminGetUser', 'cognito-idp:AdminSetUserPassword'),
    credentials.grantRead(seeder),
  ];
  const provider = new Provider(scope, 'DemoSeedProvider', { onEventHandler: seeder });
  const seed = new cdk.CustomResource(scope, 'DemoData', {
    serviceToken: provider.serviceToken,
    properties: {
      // Re-run on a new day's deploy or when the fixture bundle changes.
      Date: new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: appTimezone }).format(
        new Date(),
      ),
      Version: seeder.currentVersion.version,
    },
  });
  seed.node.addDependency(viewer);
  for (const grant of grants) grant.applyBefore(seed);

  new cdk.CfnOutput(scope, 'DemoCredentialsSecretArn', {
    value: credentials.secretArn,
    description: 'Secrets Manager ARN for the dev demo login',
  });
}
