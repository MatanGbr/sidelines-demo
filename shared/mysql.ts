import { createPool } from "mysql2/promise";

const db = createPool({ host: `m.local`, password: `1492`, user: `root`, database: `x` });

export const query = async (statement: string, ...params: any[]) =>
    (await db.execute(statement, params))[0];

