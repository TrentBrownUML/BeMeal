import { DEFAULT_APP_TIMEZONE } from '@bemeal/shared';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';
import path from 'path';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';

export interface BeMealStackProps extends cdk.StackProps {
  envName: string;
  appTimezone?: string;
}

export class BeMealStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: BeMealStackProps) {
    super(scope, id, props);

    const appTimezone = props.appTimezone ?? DEFAULT_APP_TIMEZONE;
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

    // backend
    const apiFunction = new NodejsFunction(this, 'ApiFunction', {
      entry: path.join(backendSrc, 'api', 'index.ts'),
      handler: 'handler',
      runtime: cdk.aws_lambda.Runtime.NODEJS_22_X,
      architecture: cdk.aws_lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: cdk.Duration.seconds(10),
      description: 'BeMeal HTTP API',
      environment: {
        TABLE_NAME: table.tableName,
        APP_TIMEZONE: appTimezone,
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

    // Everything under /v1 requires a valid Cognito access token
    httpApi.addRoutes({
      path: '/v1/me',
      methods: [apigwv2.HttpMethod.GET],
      integration,
      authorizer: jwtAuthorizer,
    });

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
    };

    for (const [key, output] of Object.entries(outputs)) {
      new cdk.CfnOutput(this, key, output);
    }
  }
}
