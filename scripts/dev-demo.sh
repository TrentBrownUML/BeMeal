#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo
echo "▶ 1/5  Deploying infrastructure with CDK…"
npm run deploy

echo
echo "▶ 2/5  Generating frontend config from the stack outputs…"
npm run env:frontend -- --out frontend/.env.production

echo
echo "▶ 3/5  Building the SPA…"
npm run build

BUCKET=$(node -e "const o=require('./infra/cdk-outputs.json');process.stdout.write(Object.values(o)[0].SiteBucketName)")
DIST=$(node -e "const o=require('./infra/cdk-outputs.json');process.stdout.write(Object.values(o)[0].DistributionId)")
URL=$(node -e "const o=require('./infra/cdk-outputs.json');process.stdout.write(Object.values(o)[0].SiteUrl)")

echo
echo "▶ 4/5  Publishing the SPA to s3://$BUCKET and invalidating CloudFront…"
aws s3 sync frontend/dist "s3://$BUCKET" --delete
aws cloudfront create-invalidation --distribution-id "$DIST" --paths "/*" >/dev/null

echo
echo "▶ 5/5  Demo login:"
SECRET=$(node -p "require('./infra/cdk-outputs.json')['BeMeal-dev'].DemoCredentialsSecretArn")
aws secretsmanager get-secret-value --secret-id "$SECRET" --query SecretString --output text

echo
echo "✅  LIVE: $URL"
