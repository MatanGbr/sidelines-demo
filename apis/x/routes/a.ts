import { query } from "@sidelines/shared/mysql";

console.log(await query(`select * from users`));
