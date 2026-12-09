import { DEFAULT_APP_TIMEZONE, IMAGE_PREFIX } from '@bemeal/shared';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';
import path from 'path';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { addDevDemo } from './dev-demo';

export interface BeMealStackProps extends cdk.StackProps {
  envName: string;
  appTimezone?: string;
  bedrockModelId?: string;
}

export class BeMealStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: BeMealStackProps) {
    super(scope, id, props);

    const appTimezone = props.appTimezone ?? DEFAULT_APP_TIMEZONE;
    const bedrockModelId = props.bedrockModelId ?? 'amazon.nova-lite-v1:0';
    const backendSrc = path.join(import.meta.dirname, '..', '..', 'backend', 'src');

    // Storage
    const siteBucket = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // Make `cdk destroy` clean up instead of failing
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Meal and avatar photos live here. The API signs short-lived GET URLs after
    // its visibility check, so the bucket itself stays private.
    const imagesBucket = new s3.Bucket(this, 'ImagesBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      lifecycleRules: [
        {
          id: 'abort-incomplete-uploads',
          abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
        },
      ],
      // Presigned PUTs carry their own auth, so a wildcard origin is acceptable for the
      // class project. Tighten to the CloudFront domain once you own a custom domain.
      cors: [
        {
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET, s3.HttpMethods.HEAD],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
    });

    // data
    const table = new dynamodb.Table(this, 'Table', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // GSI1 = today's feed, partitioned by date + slot.
    table.addGlobalSecondaryIndex({
      indexName: 'gsi1',
      partitionKey: { name: 'gsi1pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'gsi1sk', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // GSI2 = one user's meals for one day.
    table.addGlobalSecondaryIndex({
      indexName: 'gsi2',
      partitionKey: { name: 'gsi2pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'gsi2sk', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // GSI3 = the plates one user liked on a date (sparse; only Like items use it).
    table.addGlobalSecondaryIndex({
      indexName: 'gsi3',
      partitionKey: { name: 'gsi3pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'gsi3sk', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // GSI6 = one user's plates across days, for profile grids.
    table.addGlobalSecondaryIndex({
      indexName: 'gsi6',
      partitionKey: { name: 'gsi6pk', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'gsi6sk', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // frontend
    const siteOrigin = origins.S3BucketOrigin.withOriginAccessControl(siteBucket);

    const securityHeaders = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeaders', {
      securityHeadersBehavior: {
        strictTransportSecurity: {
          accessControlMaxAge: cdk.Duration.days(365),
          override: true,
        },
        contentTypeOptions: { override: true },
        frameOptions: { frameOption: cloudfront.HeadersFrameOption.DENY, override: true },
        referrerPolicy: {
          referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN,
          override: true,
        },
      },
    });

    const distribution = new cloudfront.Distribution(this, 'SiteDistribution', {
      defaultRootObject: 'index.html',
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin: siteOrigin,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy: securityHeaders,
      },
      // Unknown paths need to render the app to avoid SPA issues
      errorResponses: [
        {
          httpStatus: 403,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.seconds(0),
        },
        {
          httpStatus: 404,
          responseHttpStatus: 200,
          responsePagePath: '/index.html',
          ttl: cdk.Duration.seconds(0),
        },
      ],
    });

    // auth
    const userPool = new cognito.UserPool(this, 'UserPool', {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      standardAttributes: { email: { required: true, mutable: true } },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: false,
        requireDigits: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Public SPA client
    const userPoolClient = userPool.addClient('WebClient', {
      generateSecret: false,
      authFlows: { userSrp: true, userPassword: true },
      accessTokenValidity: cdk.Duration.hours(1),
      idTokenValidity: cdk.Duration.hours(1),
      refreshTokenValidity: cdk.Duration.days(30),
      preventUserExistenceErrors: true,
    });

    if (props.envName === 'dev') {
      addDevDemo(this, { table, imagesBucket, userPool, appTimezone });
    }

    // analysis pipeline
    const analysisDlq = new sqs.Queue(this, 'AnalysisDlq', {
      retentionPeriod: cdk.Duration.days(14),
    });

    const analysisQueue = new sqs.Queue(this, 'AnalysisQueue', {
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      // >= 6x the worker timeout.
      visibilityTimeout: cdk.Duration.minutes(6),
      deadLetterQueue: { queue: analysisDlq, maxReceiveCount: 3 },
    });

    imagesBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3n.SqsDestination(analysisQueue),
      { prefix: 'meals/' },
    );

    const analysisWorker = new NodejsFunction(this, 'AnalysisWorker', {
      entry: path.join(backendSrc, 'worker', 'index.ts'),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: cdk.Duration.seconds(60),
      description: 'Consumes meal image events and writes analysis back to DynamoDB',
      environment: {
        TABLE_NAME: table.tableName,
        BEDROCK_MODEL_ID: bedrockModelId,
      },
      bundling: { minify: true, sourceMap: true, target: 'node22' },
    });

    table.grantReadWriteData(analysisWorker);
    imagesBucket.grantRead(analysisWorker);
    analysisQueue.grantConsumeMessages(analysisWorker);
    analysisWorker.addEventSource(
      new SqsEventSource(analysisQueue, { batchSize: 5, reportBatchItemFailures: true }),
    );

    // Foundation-model ARNs are account-less. If you switch to a cross-region
    // inference profile, grant on the profile ARN instead.
    analysisWorker.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: [
          `arn:${this.partition}:bedrock:${this.region}::foundation-model/${bedrockModelId}`,
        ],
      }),
    );

    // backend
    const apiFunction = new NodejsFunction(this, 'ApiFunction', {
      entry: path.join(backendSrc, 'api', 'index.ts'),
      handler: 'handler',
      runtime: cdk.aws_lambda.Runtime.NODEJS_22_X,
      architecture: cdk.aws_lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: cdk.Duration.seconds(20),
      description: 'BeMeal HTTP API',
      environment: {
        TABLE_NAME: table.tableName,
        IMAGE_BUCKET: imagesBucket.bucketName,
        APP_TIMEZONE: appTimezone,
        MAX_MEALS_PER_DAY: '3',
        ALLOWED_ORIGINS: [
          `https://${distribution.distributionDomainName}`,
          'http://localhost:5173',
          'http://localhost:4173',
        ].join(','),
      },
      bundling: {
        minify: true,
        sourceMap: true,
        target: 'node22',
      },
    });

    const httpApi = new apigwv2.HttpApi(this, 'HttpApi', {
      apiName: 'BeMealApi',
      description: 'BeMeal API',
      corsPreflight: {
        allowOrigins: [
          `https://${distribution.distributionDomainName}`,
          'http://localhost:5173',
          'http://localhost:4173',
        ],
        allowMethods: [apigwv2.CorsHttpMethod.ANY],
        allowHeaders: ['authorization', 'content-type'],
        // TODO: Reduce once development slows
        maxAge: cdk.Duration.hours(1),
      },
    });

    const integration = new HttpLambdaIntegration('ApiIntegration', apiFunction);

    table.grantReadWriteData(apiFunction);
    imagesBucket.grantPut(apiFunction);
    imagesBucket.grantRead(apiFunction);
    imagesBucket.grantDelete(apiFunction, `${IMAGE_PREFIX}/*`);

    const jwtAuthorizer = new HttpJwtAuthorizer(
      'CognitoAuthorizer',
      `https://cognito-idp.${this.region}.amazonaws.com/${userPool.userPoolId}`,
      { jwtAudience: [userPoolClient.userPoolClientId] },
    );

    // Public
    httpApi.addRoutes({
      path: '/health',
      methods: [apigwv2.HttpMethod.GET],
      integration: integration,
    });

    // Everything under /v1 requires a valid Cognito access token. Paths mirror
    // backend/src/api/routes/index.ts.
    const protectedRoutes: Array<{ path: string; methods: apigwv2.HttpMethod[] }> = [
      { path: '/v1/me', methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PATCH] },
      { path: '/v1/me/avatar', methods: [apigwv2.HttpMethod.POST] },
      { path: '/v1/me/avatar/complete', methods: [apigwv2.HttpMethod.POST] },
      { path: '/v1/me/follow-requests', methods: [apigwv2.HttpMethod.GET] },
      {
        path: '/v1/me/follow-requests/{handle}/accept',
        methods: [apigwv2.HttpMethod.POST],
      },
      {
        path: '/v1/me/follow-requests/{handle}/decline',
        methods: [apigwv2.HttpMethod.POST],
      },
      { path: '/v1/me/blocks', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/notifications', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/notifications/unread-count', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/notifications/read', methods: [apigwv2.HttpMethod.POST] },
      { path: '/v1/feed/friends', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/feed/popular', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/users/{handle}', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/users/{handle}/meals', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/users/{handle}/followers', methods: [apigwv2.HttpMethod.GET] },
      { path: '/v1/users/{handle}/following', methods: [apigwv2.HttpMethod.GET] },
      {
        path: '/v1/users/{handle}/follow',
        methods: [apigwv2.HttpMethod.POST, apigwv2.HttpMethod.DELETE],
      },
      {
        path: '/v1/users/{handle}/block',
        methods: [apigwv2.HttpMethod.POST, apigwv2.HttpMethod.DELETE],
      },
      { path: '/v1/reports', methods: [apigwv2.HttpMethod.POST] },
      { path: '/v1/meals', methods: [apigwv2.HttpMethod.POST] },
      {
        path: '/v1/meals/{mealId}',
        methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PATCH, apigwv2.HttpMethod.DELETE],
      },
      { path: '/v1/meals/{mealId}/complete', methods: [apigwv2.HttpMethod.POST] },
      {
        path: '/v1/meals/{mealId}/like',
        methods: [apigwv2.HttpMethod.POST, apigwv2.HttpMethod.DELETE],
      },
      {
        path: '/v1/meals/{mealId}/comments',
        methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.POST],
      },
      {
        path: '/v1/meals/{mealId}/comments/{commentId}',
        methods: [apigwv2.HttpMethod.PATCH, apigwv2.HttpMethod.DELETE],
      },
      {
        path: '/v1/meals/{mealId}/comments/{commentId}/report',
        methods: [apigwv2.HttpMethod.POST],
      },
    ];

    for (const route of protectedRoutes) {
      httpApi.addRoutes({
        path: route.path,
        methods: route.methods,
        integration,
        authorizer: jwtAuthorizer,
      });
    }

    // outputs
    const outputs: Record<string, { value: string; description?: string }> = {
      ApiUrl: {
        value: httpApi.apiEndpoint,
        description: 'BeMeal HTTP API base URL',
      },
      UserPoolId: {
        value: userPool.userPoolId,
        description: 'Cognito user pool id',
      },
      UserPoolClientId: {
        value: userPoolClient.userPoolClientId,
        description: 'Cognito SPA client id',
      },
      TableName: {
        value: table.tableName,
        description: 'DynamoDB single table',
      },
      SiteBucketName: {
        value: siteBucket.bucketName,
        description: 'BeMeal SPA S3 bucket name',
      },
      DistributionId: {
        value: distribution.distributionId,
        description: 'BeMeal SPA CloudFront distribution ID',
      },
      SiteUrl: {
        value: `https://${distribution.distributionDomainName}`,
        description: 'BeMeal CloudFront URL',
      },
      AppTimezone: {
        value: appTimezone,
        description: 'Timezone used internally throughout BeMeal',
      },
      AnalysisQueueUrl: {
        value: analysisQueue.queueUrl,
        description: 'SQS analysis queue',
      },
    };

    for (const [key, output] of Object.entries(outputs)) {
      new cdk.CfnOutput(this, key, output);
    }
  }
}
