
/**
 * Fetches the Environment variable, or throws error is not defined
 * @param name The name of the env variable.
 * @returns The value of the env variable, or error.
 */

export function assertEnvVariable(name: string) {
    const envVar = process.env[name]
    if (!envVar) throw new Error(`Environment variable: "${name}" not defined`);
    return envVar;
}