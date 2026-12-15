import { HttpError } from "./http";

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Rejects a path that cannot name anything here, before it reaches the database. */
export function routeIds<T extends Record<string, string>>(params: T): T {
  if (!Object.values(params).every((value) => ID.test(value))) {
    throw new HttpError(404, "not_found", "Not found");
  }
  return params;
}
