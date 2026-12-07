import { Redis } from "@upstash/redis";

let redis: Redis | undefined;

/** Return the shared Upstash Redis client for server-side storefront code. */
export function getRedis(): Redis {
  if (!redis) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;

    if (!url || !token) {
      throw new Error(
        "Missing UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN environment variable.",
      );
    }

    redis = new Redis({ url, token });
  }

  return redis;
}
