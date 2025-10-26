import jwt from "jsonwebtoken";
import { assertEnvVariable } from "..";

const SUPABASE_JWT_SECRET = assertEnvVariable("SUPABASE_JWT_SECRET");

/**
 * Verifies and decodes a Supabase JWT.
 * @param token The JWT access token (from client).
 * @returns The decoded payload if valid, otherwise null.
 */
export function verifySupabaseJWT(token: string) {
    try {
        // Verify the token using the Supabase project's secret
        const decoded = jwt.verify(token, SUPABASE_JWT_SECRET);
        return decoded; // contains user data like sub (user id), email, role, etc.
    } catch (error) {
        console.error("JWT verification failed:", (error as Error).message);
        return null;
    }
}
