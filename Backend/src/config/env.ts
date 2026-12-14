import "dotenv/config";
import { envSchema, errorConfiguracion } from "./env.schema";

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error(errorConfiguracion(parsed.error));
  process.exit(1);
}
export const env = parsed.data;
