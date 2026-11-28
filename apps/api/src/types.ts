export interface Env {
  DB: D1Database;
  ENCRYPTION_KEY: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  DEV_AUTH_EMAIL?: string;
  ALLOWED_ORIGINS?: string;
}

export interface AuthUser {
  email: string;
  name?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: {
    user: AuthUser;
  };
};
