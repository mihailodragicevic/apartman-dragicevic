import { api } from "../../server/api";
import type { Env } from "../../server/osnova";

export const onRequest: PagesFunction<Env, "put"> = ({ request, env, params, waitUntil }) => api([params.put ?? []].flat().join("/"), request, env, { waitUntil });
