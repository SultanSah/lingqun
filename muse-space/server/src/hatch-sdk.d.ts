// Ambient TypeScript declarations for Muse Spaces' runtime-provided `@hatch/space-sdk`.
// Allows local & CI typechecking without bundling proprietary host runtime binaries.
declare module '@hatch/space-sdk' {
  export interface SpawnTaskOptions {
    title?: string;
    timeoutSeconds?: number;
    metadata?: Record<string, unknown>;
  }

  export interface HatchSqlStatement {
    all<T = Record<string, unknown>>(...params: unknown[]): T[];
    get<T = Record<string, unknown>>(...params: unknown[]): T | undefined;
    run(...params: unknown[]): { changes: number; lastInsertRowid?: number | bigint };
  }

  export interface HatchDatabase {
    exec(sql: string): void;
    prepare(sql: string): HatchSqlStatement;
    query?<T = Record<string, unknown>>(sql: string): HatchSqlStatement;
  }

  export interface ActionContext {
    db: HatchDatabase;
    env?: Record<string, string | undefined>;
    space?: {
      slug: string;
      dataDir?: string;
    };
    agent?: {
      spawnTask(prompt: string, options?: SpawnTaskOptions): Promise<{ taskId?: string } | void>;
    };
    log?: {
      info(message: string, meta?: Record<string, unknown>): void;
      warn(message: string, meta?: Record<string, unknown>): void;
      error(message: string, meta?: Record<string, unknown>): void;
    };
  }

  export interface ActionDefinition<TInput = unknown, TOutput = unknown> {
    name?: string;
    description?: string;
    handler: (input: TInput, ctx: ActionContext) => Promise<TOutput> | TOutput;
  }

  export function defineAction<TInput = unknown, TOutput = unknown>(
    handlerOrDef:
      | ((input: TInput, ctx: ActionContext) => Promise<TOutput> | TOutput)
      | ActionDefinition<TInput, TOutput>
  ): ActionDefinition<TInput, TOutput>;
}
