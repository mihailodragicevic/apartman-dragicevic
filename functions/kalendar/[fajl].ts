import { kalendar } from "../../server/api";
import type { Env } from "../../server/osnova";

export const onRequestGet: PagesFunction<Env, "fajl"> = ({ env, params }) => kalendar(String(params.fajl), env);
