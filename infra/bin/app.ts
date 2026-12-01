import * as cdk from 'aws-cdk-lib';

const app = new cdk.App();

const envName = (app.node.tryGetContext('envName') as string | undefined) ?? 'dev';
const region = process.env.CDK_DEFAULT_REGION ?? 'us-east-1';
const account = process.env.CDK_DEFAULT_ACCOUNT;

console.log(`Deploying to environment: ${envName}, region: ${region}, account: ${account}`);
