# Deploying

## 1. Initial account bootstrapping

Bootstrap creates the required CDK toolkit stack (an S3 bucket + IAM roles) once per account/region. Everything lives in `us-east-1` except CloudFront which is global.

```bash
export AWS_REGION=us-east-1
export CDK_DEFAULT_REGION=us-east-1
export CDK_DEFAULT_ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

cd infra
npx cdk bootstrap "aws://$CDK_DEFAULT_ACCOUNT/$AWS_REGION"
```

## 2. Deploy the dev stack

For a hosted dev demo, run [`./scripts/dev-demo.sh`](../scripts/dev-demo.sh) from the repo root after bootstrapping and installing dependencies (`npm ci`). It deploys `BeMeal-dev`, publishes the frontend, and prints the site URL and demo login.

To deploy and build manually:

```bash
npm run deploy          # from the repo root
npm run env:frontend
npm run build
```

`npm run deploy` writes the stack outputs to `infra/cdk-outputs.json`. `npm run env:frontend` then creates `frontend/.env.local`. To put the frontend online, follow the [manual publishing steps](#4-manual-publish-of-the-spa).

### Dev demo data

CDK seeds the `dev` stack automatically, including fictional profiles, recent meal photos with
real analysis results, likes, and follows. Sign in as `table-demo@example.com` to see the Friends
and Popular feeds without having to post first. Retrieve the generated password from Secrets
Manager with AWS credentials that have access to the demo secret:

```bash
SECRET=$(node -p "require('./infra/cdk-outputs.json')['BeMeal-dev'].DemoCredentialsSecretArn")
aws secretsmanager get-secret-value --secret-id "$SECRET" --query SecretString --output text
```

Deploy again on a new day to refresh the demo feeds. After `cdk destroy`, the next dev deploy
recreates the data and generates a new password. Other environments do not get demo data.

## 3. GitHub Actions (IAM access key)

### 3a. Create the deploy user

`docs/github-deploy-user.yml` creates an IAM user named `bemeal-github-deploy` that the deploy workflow uses.

```bash
aws cloudformation deploy \
  --template-file docs/github-deploy-user.yml \
  --stack-name bemeal-github-deploy \
  --capabilities CAPABILITY_NAMED_IAM
```

Then create the access key:

```bash
aws iam create-access-key --user-name bemeal-github-deploy
```

Copy the `AccessKeyId` and `SecretAccessKey` from the output; this will be used in 3b.

S3 policy scoping follows the `bemeal-<EnvName>-sitebucket*` prefix.

```bash
cd infra
npx cdk bootstrap "aws://$CDK_DEFAULT_ACCOUNT/$AWS_REGION" \
  --cloudformation-execution-policies arn:aws:iam::<account>:policy/BeMealCfnExec
```

### 3b. Repository settings

Settings -> Secrets and variables -> Actions -> **Secrets**:

| Secret                  | Value                          |
| ----------------------- | ------------------------------ |
| `AWS_ACCESS_KEY_ID`     | `AccessKeyId` from step 3a     |
| `AWS_SECRET_ACCESS_KEY` | `SecretAccessKey` from step 3a |

Settings -> Secrets and variables -> Actions -> **Variables**:

| Variable     | Value                             |
| ------------ | --------------------------------- |
| `AWS_REGION` | optional, defaults to `us-east-1` |

Then create an Environment named `dev` (Settings -> Environments).

## 4. Manual publish of the SPA

```bash
npm run env:frontend -- --out frontend/.env.production
npm run build
BUCKET=$(node -e "const o=require('./infra/cdk-outputs.json');process.stdout.write(Object.values(o)[0].SiteBucketName)")
DISTRIBUTION=$(node -e "const o=require('./infra/cdk-outputs.json');process.stdout.write(Object.values(o)[0].DistributionId)")
aws s3 sync frontend/dist "s3://$BUCKET" --delete
aws cloudfront create-invalidation --distribution-id "$DISTRIBUTION" --paths "/*"
```

## 5. Tear down

```bash
cd infra && npx cdk destroy
```

Dev buckets are `RemovalPolicy.DESTROY` with `autoDeleteObjects`, so this succeeds even when they contain images. The deploy-user stack is separate and stays until you delete it. Delete the user's access keys first, otherwise CloudFormation cannot delete the user:

```bash
aws iam list-access-keys --user-name bemeal-github-deploy
aws iam delete-access-key --user-name bemeal-github-deploy --access-key-id <key-id>
aws cloudformation delete-stack --stack-name bemeal-github-deploy
```
