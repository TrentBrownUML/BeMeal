import {
  AuthenticationDetails,
  CognitoUser,
  CognitoUserAttribute,
  CognitoUserPool,
  type CognitoUserSession,
} from 'amazon-cognito-identity-js';
import { env, isConfigured } from './env';

export interface SessionUser {
  userId: string;
  email: string | null;
  idToken: string;
}

let pool: CognitoUserPool | null = null;

function getPool(): CognitoUserPool {
  if (!isConfigured) {
    throw new Error(
      'Auth is not configured yet. Deploy the stack, then run `npm run env:frontend`.',
    );
  }
  pool ??= new CognitoUserPool({ UserPoolId: env.userPoolId, ClientId: env.clientId });
  return pool;
}

function toSessionUser(session: CognitoUserSession): SessionUser {
  const claims = session.getIdToken().decodePayload() as Record<string, unknown>;
  return {
    userId: typeof claims.sub === 'string' ? claims.sub : '',
    email: typeof claims.email === 'string' ? claims.email : null,
    idToken: session.getIdToken().getJwtToken(),
  };
}

function readSession(user: CognitoUser): Promise<CognitoUserSession> {
  return new Promise((resolve, reject) => {
    // amazon-cognito-identity-js refreshes with the refresh token when needed.
    user.getSession((error: Error | null, session: CognitoUserSession | null) => {
      if (error || !session) reject(error ?? new Error('No active session.'));
      else resolve(session);
    });
  });
}

export async function restoreSession(): Promise<SessionUser | null> {
  if (!isConfigured) return null;
  const user = getPool().getCurrentUser();
  if (!user) return null;
  try {
    return toSessionUser(await readSession(user));
  } catch {
    return null;
  }
}

export async function getFreshIdToken(): Promise<string | null> {
  if (!isConfigured) return null;
  const user = getPool().getCurrentUser();
  if (!user) return null;
  try {
    const session = await readSession(user);
    return session.getIdToken().getJwtToken();
  } catch {
    return null;
  }
}

export async function signIn(email: string, password: string): Promise<SessionUser> {
  const user = new CognitoUser({ Username: email, Pool: getPool() });
  const details = new AuthenticationDetails({ Username: email, Password: password });
  const session = await new Promise<CognitoUserSession>((resolve, reject) => {
    user.authenticateUser(details, { onSuccess: resolve, onFailure: reject });
  });
  return toSessionUser(session);
}

export async function signUp(
  email: string,
  password: string,
): Promise<{ needsConfirmation: boolean }> {
  const result = await new Promise<{ userConfirmed: boolean }>((resolve, reject) => {
    getPool().signUp(
      email,
      password,
      [new CognitoUserAttribute({ Name: 'email', Value: email })],
      [],
      (error, data) => {
        if (error || !data) reject(error ?? new Error('Sign up failed.'));
        else resolve(data);
      },
    );
  });
  return { needsConfirmation: !result.userConfirmed };
}

export async function confirmSignUp(email: string, code: string): Promise<void> {
  const user = new CognitoUser({ Username: email, Pool: getPool() });
  await new Promise<void>((resolve, reject) => {
    user.confirmRegistration(code, true, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

export function signOut(): void {
  if (!isConfigured) return;
  getPool().getCurrentUser()?.signOut();
}

export function authErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Something went wrong. Please try again.';

  switch (error.name) {
    case 'NotAuthorizedException':
    case 'UserNotFoundException':
      return 'That email and password do not match.';
    case 'UsernameExistsException':
      return 'An account with that email already exists. Try signing in.';
    case 'CodeMismatchException':
      return 'That code did not work. Check the email and try again.';
    case 'ExpiredCodeException':
      return 'That code expired. Request a new one and try again.';
    case 'InvalidPasswordException':
      return 'Use at least 8 characters with a lowercase letter and a number.';
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return 'Too many attempts. Give it a minute and try again.';
    case 'NetworkError':
      return 'Could not reach the server. Check your connection.';
    default:
      return error.message || 'Something went wrong. Please try again.';
  }
}
