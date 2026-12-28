// Muse Spaces (@hatch/space-sdk) Action Definitions — 100% Original MIT.
// Intentionally avoids host `invalidateQueries` to prevent iframe full-page remounts;
// frontend syncs smoothly via lightweight 1.5s `getChangeStamp` polling.
import { defineAction, type ActionContext } from '@hatch/space-sdk';
import {
  createSpaceEngine,
  type EscalationSeverity,
  type MemberKind,
  type RelayMode,
  type TaskCardPayload,
  type TaskStatus,
} from './core.ts';

function engineFrom(ctx: ActionContext) {
  const procEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  return createSpaceEngine(ctx.db, {
    spawnTask: ctx.agent
      ? (prompt, options) => ctx.agent!.spawnTask(prompt, options)
      : undefined,
    env: ctx.env ?? procEnv,
  });
}

export const getChangeStamp = defineAction(async (_input: Record<string, never>, ctx) => {
  return engineFrom(ctx).getChangeStamp();
});

export const getState = defineAction(async (input: { channel_id?: string; limit?: number } = {}, ctx) => {
  return engineFrom(ctx).getState(input);
});

export const sendMessage = defineAction(
  async (
    input: { body: string; channel_id?: string; reply_to_id?: string | null; mentions?: string[]; skip_wake?: boolean },
    ctx
  ) => {
    return engineFrom(ctx).sendMessage(input);
  }
);

export const memberPost = defineAction(
  async (
    input: { sender_id: string; body: string; channel_id?: string; reply_to_id?: string | null; card?: TaskCardPayload | null },
    ctx
  ) => {
    return engineFrom(ctx).memberPost(input);
  }
);

export const setActivity = defineAction(
  async (input: { member_id?: string; member_name?: string; stage?: string | null }, ctx) => {
    return engineFrom(ctx).setActivity(input);
  }
);

export const upsertMember = defineAction(
  async (
    input: {
      id?: string;
      name: string;
      role?: string;
      kind?: MemberKind;
      platform?: string;
      relay_mode?: RelayMode;
      avatar_color?: string;
      system_note?: string;
      active?: boolean;
    },
    ctx
  ) => {
    return engineFrom(ctx).upsertMember(input);
  }
);

export const createTask = defineAction(
  async (
    input: {
      title: string;
      assignee_id?: string | null;
      status?: TaskStatus;
      summary?: string;
      requires_owner_approval?: boolean;
      created_by?: string;
      post_card?: boolean;
    },
    ctx
  ) => {
    return engineFrom(ctx).createTask(input);
  }
);

export const updateTaskStatus = defineAction(
  async (
    input: { task_id: string; status: TaskStatus; summary?: string; actor_id?: string; post_card?: boolean },
    ctx
  ) => {
    return engineFrom(ctx).updateTaskStatus(input);
  }
);

export const approveTask = defineAction(
  async (input: { task_id: string; note?: string }, ctx) => {
    return engineFrom(ctx).approveTask(input);
  }
);

export const createEscalation = defineAction(
  async (
    input: { title: string; detail?: string; severity?: EscalationSeverity; task_id?: string | null },
    ctx
  ) => {
    return engineFrom(ctx).createEscalation(input);
  }
);

export const resolveEscalation = defineAction(
  async (
    input: { escalation_id: string; decision: 'approved' | 'rejected' | 'resolved'; resolution_note?: string },
    ctx
  ) => {
    return engineFrom(ctx).resolveEscalation(input);
  }
);

export const configureCloudBridge = defineAction(
  async (input: { url: string; thread_id: string }, ctx) => {
    return engineFrom(ctx).configureCloudBridge(input);
  }
);

export const syncCloudBridge = defineAction(
  async (input: { push_message_id?: string } = {}, ctx) => {
    return engineFrom(ctx).syncCloudBridge(input);
  }
);
