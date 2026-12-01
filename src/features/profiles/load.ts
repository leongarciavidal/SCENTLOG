import "server-only";

import { cache } from "react";

import { USERNAME_PATTERN } from "@/features/auth/constants";

import { getProfileByUsername } from "./queries";

/** Profile for a [username] route; null for values that can never be usernames. */
export const loadProfile = cache(async (username: string) => {
  if (!USERNAME_PATTERN.test(username.toLowerCase())) return null;
  return getProfileByUsername(username);
});
