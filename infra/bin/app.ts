import * as cdk from 'aws-cdk-lib';
import { BeMealStack } from '../lib/bemeal-stack';

const app = new cdk.App();

const envName = (app.node.tryGetContext('envName') as string | undefined) ?? 'dev';
const region = process.env.CDK_DEFAULT_REGION ?? 'us-east-1';
const account = process.env.CDK_DEFAULT_ACCOUNT;

new BeMealStack(app, `BeMeal-${envName}`, {
  env: account ? { account, region } : { region },
  envName,
  description: `BeMeal ${envName}: Capture, Analyze, and Share Your Meals with Ease`,
});
