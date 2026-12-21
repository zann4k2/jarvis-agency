import type pg from "pg";

export function pgConnectionConfig(connectionString: string): pg.ClientConfig;
