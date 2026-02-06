export class MissingEnvError extends Error {
  constructor(envName: string) {
    super(`Missing required environment variable: ${envName}`);
    this.name = "MissingEnvError";
  }
}

export const getRequiredEnv = (envName: string): string => {
  const value = process.env[envName];
  if (!value) throw new MissingEnvError(envName);
  return value;
};

