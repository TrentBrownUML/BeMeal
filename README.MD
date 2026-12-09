# BeMeal

BeMeal is an installable web app for sharing meal photos with friends. Post a photo of what you're eating to unlock both feeds for the day: **Friends** shows what the people you follow are eating, and **Popular** ranks the day's public posts by likes.

You can post once each for breakfast, lunch, and dinner. A caption is optional, and BeMeal uses Amazon Bedrock to suggest a dish name and cuisine from the photo. The day resets at midnight Eastern time.

## Run it locally

Use Node.js 22 (`nvm use` if you use nvm) and run `npm ci` from the repo root. The frontend runs locally, but sign-in and the API need a deployed AWS stack. If you're setting up a new stack, [bootstrap CDK](docs/deploy.md#1-initial-account-bootstrapping), then run `npm run deploy` from the repo root.

```sh
npm run env:frontend
npm run dev
```

Open the URL Vite prints, usually <http://localhost:5173>. `npm run env:frontend` writes `frontend/.env.local` from `infra/cdk-outputs.json`. If you're connecting to an existing stack and don't have that file, create `frontend/.env.local` using [the example](frontend/.env.example) and the stack's API and Cognito settings.

## Deploy the demo stack

After running `npm ci`, configure the AWS CLI and [bootstrap CDK](docs/deploy.md#1-initial-account-bootstrapping). Then run [`scripts/dev-demo.sh`](scripts/dev-demo.sh) from the repo root:

```sh
./scripts/dev-demo.sh
```

The script deploys `BeMeal-dev`, builds and publishes the frontend, and prints the CloudFront URL and demo credentials from Secrets Manager. Sign in as `table-demo@example.com` to browse both feeds with seeded meal posts without posting first. Run the script again on a new day to refresh the demo feeds.

## How it's built

- [`frontend/`](frontend/) — React and Vite app, served from S3 through CloudFront.
- [`backend/`](backend/) — API Gateway and Lambda API, with Cognito for sign-in and DynamoDB for app data. The browser uploads photos directly to a private S3 bucket. S3 sends meal upload events to SQS, and a Lambda worker analyzes the photos with Bedrock.
- [`shared/`](shared/) — TypeScript types and schemas used by the frontend and backend.
- [`infra/`](infra/) — AWS CDK stack.

Run `npm test` for the backend tests, `npm run lint` and `npm run typecheck` for code checks, or `npm run build` to build the frontend into `frontend/dist/`.
