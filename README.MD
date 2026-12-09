# BeMeal

**Capture, analyze, and share your meals.** BeMeal is a mobile-first meal journal and social table. Photograph a plate, optionally add a caption, and see what your friends are eating today.

BeMeal is designed as an installable Progressive Web App (PWA). The app's day boundary is `America/New_York` regardless of the device timezone.

## What it does

- Create an account and sign in with email and password.
- Upload meal and profile photos directly to private S3 storage.
- Use Amazon Bedrock to identify a dish, cuisine, meal slot, and other descriptive details.
- Post breakfast, lunch, and dinner plates, with one plate allowed per slot each day.
- Unlock the Friends and Popular feeds by posting a meal that day.
- Follow people, manage requests for private accounts, and view profiles and plate details.
- Like and comment on plates, edit or delete your own plates, and block or report accounts.
- Install the PWA on a phone and use the home-screen experience.

Meal analysis is descriptive and non-medical. It is not health or dietary advice.

## Project layout

This repository is an npm workspace monorepo:

| Directory | Purpose |
| --- | --- |
| `frontend/` | React, TypeScript, and Vite PWA |
| `backend/` | TypeScript API and asynchronous meal-analysis worker |
| `shared/` | Shared types, schemas, and constants |
| `infra/` | AWS CDK application and infrastructure |
| `docs/` | Deployment instructions and supporting files |

## Requirements

- Node.js 22 or newer (the project pins major version 22 in `.nvmrc`)
- npm
- AWS CLI and credentials with permission to deploy the stack, for deployment

## Local development

Install dependencies from the repository root:

```bash
npm ci
```

The frontend needs a deployed BeMeal backend and Cognito user pool. Deploy the AWS stack first, then generate the frontend configuration:

```bash
npm run deploy
npm run env:frontend
```

This writes `frontend/.env.local` using the outputs in `infra/cdk-outputs.json`. Start the Vite development server:

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). Without the generated environment configuration, the app cannot connect to authentication or the API.

The frontend environment variables can also be configured manually. See [`frontend/.env.example`](frontend/.env.example). Values are build-time Vite settings; do not put secrets in `VITE_*` variables.

## Common commands

Run these from the repository root:

| Command | Description |
| --- | --- |
| `npm run dev` | Start the frontend development server |
| `npm run build` | Type-check and build the frontend into `frontend/dist/` |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type-check configured workspaces |
| `npm run test` | Run backend tests |
| `npm run format:check` | Check formatting with Prettier |
| `npm run synth` | Synthesize the AWS CDK template |
| `npm run deploy` | Deploy the AWS stack |

## AWS architecture

The CDK stack provisions the app's static hosting, API, authentication, data, image storage, and analysis pipeline:

- **CloudFront and S3** host the frontend.
- **API Gateway HTTP API and Lambda** provide the authenticated `/v1` API.
- **Amazon Cognito** handles email-based accounts and JWT authorization.
- **DynamoDB** stores profiles, meals, follows, likes, comments, and related records.
- **Private S3 storage** holds meal and avatar images. The API issues short-lived signed image URLs after checking visibility.
- **S3 events, SQS, Lambda, and Amazon Bedrock** analyze newly uploaded meal photos asynchronously.

The default deployment region is `us-east-1`. The stack uses the `dev` environment by default. Initial AWS account bootstrapping, optional demo credentials, GitHub Actions deployment, publishing, and teardown are covered in the [deployment guide](docs/deploy.md).

## Demo account

Deploying the `dev` stack seeds fictional profiles and meal examples and creates a demo login for `table-demo@example.com`. To retrieve its generated password using AWS credentials with Secrets Manager access:

```bash
node -e "const o=require('./infra/cdk-outputs.json');process.stdout.write(o['BeMeal-dev'].DemoCredentialsSecretArn)"
```

Use the printed secret ARN with `aws secretsmanager get-secret-value` to retrieve the login details. The demo data is only configured for the `dev` stack. See the [deployment guide](docs/deploy.md) for the exact command and lifecycle details.

## CI and deployment

GitHub Actions runs formatting, lint, type-check, test, build, and CDK synthesis checks for pushes to `main` and pull requests. A separate workflow deploys the `dev` stack and publishes the frontend on pushes to `main` or when manually triggered. It requires the AWS credentials and optional region variable described in [`docs/deploy.md`](docs/deploy.md).

## License

This project is licensed under the MIT License. See [`package.json`](package.json) for the declared license.
