import crypto from 'crypto';

/**
 * Generates a cryptographically secure 6-digit OTP code.
 * Yields numbers in range [100000, 999999].
 */
export const generateOTP = (): string => {
  return crypto.randomInt(100000, 1000000).toString();
};
