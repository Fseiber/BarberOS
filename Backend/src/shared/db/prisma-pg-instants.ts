import { PrismaPg } from "@prisma/adapter-pg";
import { Pool, types, type PoolClient, type PoolConfig, type QueryConfig } from "pg";

type Adapter = Awaited<ReturnType<PrismaPg["connect"]>>;
type Query = Parameters<Adapter["queryRaw"]>[0];
type Queryable = Pick<Adapter, "queryRaw" | "executeRaw">;

function instant(value: unknown): unknown {
  if (value === null) return null;
  if (Array.isArray(value)) return value.map(instant);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return new Date(value).toISOString();
  throw new TypeError("Un instante de Prisma debe incluir una zona horaria explícita.");
}

function instantArguments(query: Query): Query {
  const argTypes = query.argTypes.map(type => type.scalarType === "datetime" && (type.dbType == null || type.dbType === "TIMESTAMPTZ")
    ? { ...type, scalarType: "string" as const } : type);
  return { ...query, argTypes, args: query.args.map((value, i) => argTypes[i] !== query.argTypes[i] ? instant(value) : value) };
}

function protect<T extends Queryable>(queryable: T): T {
  const read = queryable.queryRaw.bind(queryable);
  const write = queryable.executeRaw.bind(queryable);
  queryable.queryRaw = query => read(instantArguments(query));
  queryable.executeRaw = query => write(instantArguments(query));
  return queryable;
}

function iso(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(iso);
  return value instanceof Date ? value.toISOString() : value;
}

const parseInstant = types.getTypeParser(1184, "text");
// pg soporta el OID de array, aunque @types/pg solo enumera los OID escalares.
const parseInstantArray = types.getTypeParser(1185 as Parameters<typeof types.getTypeParser>[0], "text");
const configuredPools = new WeakSet<Pool>();

function preserveOffsets(client: PoolClient) {
  const original = client.query;
  client.query = function (this: PoolClient, ...args: unknown[]) {
    const config = args[0] as QueryConfig | undefined;
    // Solo consultas tipadas por el adaptador en este pool; no modificar parsers globales.
    if (config && typeof config === "object" && config.types) {
      const previous = config.types;
      args[0] = { ...config, types: { getTypeParser(oid: number, format?: "text" | "binary") {
        if (format === "text" && oid === 1184) return (text: string) => iso(parseInstant(text));
        if (format === "text" && oid === 1185) return (text: string) => iso(parseInstantArray(text));
        return previous.getTypeParser(oid, format);
      } } };
    }
    return Reflect.apply(original, this, args);
  } as typeof client.query;
}

/**
 * Compatibilidad con PrismaPg 7.10.1: conserva Z al escribir TIMESTAMPTZ y
 * respeta el offset de sus resultados. DATE, TIME y TIMESTAMP sin zona siguen
 * el codec original. No cambia TimeZone, SQL, esquema ni instantes almacenados.
 */
export class PrismaPgInstants extends PrismaPg {
  constructor(config: PoolConfig) {
    super(new Pool(config), { disposeExternalPool: true });
  }

  override async connect(): ReturnType<PrismaPg["connect"]> {
    const adapter = await super.connect();
    // $disconnect seguido de una consulta puede hacer que PrismaPg cree otro pool.
    const pool = adapter.underlyingDriver();
    if (!configuredPools.has(pool)) {
      pool.on("connect", preserveOffsets);
      configuredPools.add(pool);
    }
    const startTransaction = adapter.startTransaction.bind(adapter);
    adapter.startTransaction = async isolation => protect(await startTransaction(isolation));
    return protect(adapter);
  }
}
