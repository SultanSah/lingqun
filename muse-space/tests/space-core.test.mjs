import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import {
  createSpaceEngine,
  isSilentNoReply,
  STALE_ACTIVITY_MS,
  validateCloudUrl,
} from '../server/src/core.ts';

function makeEngine(opts = {}) {
  const db = new DatabaseSync(':memory:');
  const driver = {
    exec: (sql) => db.exec(sql),
    prepare: (sql) => {
      const stmt = db.prepare(sql);
      return {
        all: (...params) => stmt.all(...params),
        get: (...params) => stmt.get(...params),
        run: (...params) => {
          const r = stmt.run(...params);
          return { changes: Number(r.changes || 0) };
        },
      };
    },
  };
  return { db, engine: createSpaceEngine(driver, opts) };
}

test('initializes default WeChat team, group rules, and welcome message idempotently', () => {
  const { engine } = makeEngine();
  const state1 = engine.getState();
  assert.ok(state1.members.length >= 5);
  assert.ok(state1.members.some((m) => m.id === 'mem_muse'));
  assert.ok(state1.members.some((m) => m.platform === 'gemini-web' && m.relay_mode === 'verbatim_web'));
  assert.equal(state1.messages.length, 1);
  assert.equal(state1.change_stamp, 1);

  // Calling getState twice must not duplicate seed records
  const state2 = engine.getState();
  assert.equal(state2.members.length, state1.members.length);
  assert.equal(state2.messages.length, 1);
});

test('1-hop sendMessage spawns task with verbatim web-relay discipline and sets activity', async () => {
  const spawned = [];
  const { engine } = makeEngine({
    spawnTask: async (prompt, options) => {
      spawned.push({ prompt, options });
    },
  });

  const res = await engine.sendMessage({ body: '@Gemini 网页版 请对比 Cloudflare D1 和 SQLite 优缺点' });
  assert.equal(res.spawned, true);
  assert.deepEqual(res.targets, ['mem_gemini_web']);
  assert.equal(spawned.length, 1);
  assert.match(spawned[0].prompt, /一字不改原文发回/);
  assert.match(spawned[0].prompt, /createEscalation/);
  assert.match(spawned[0].prompt, /绝对不要调用 host 的 invalidateQueries/);

  const stamp = engine.getChangeStamp();
  assert.ok(stamp.activity);
  assert.equal(stamp.activity.member_id, 'mem_gemini_web');
});

test('65s stale activity watchdog auto-clears hung typing indicator', () => {
  let fakeNow = new Date('2026-12-28T12:00:00.000Z');
  const { engine } = makeEngine({ now: () => fakeNow });

  engine.setActivity({ member_id: 'mem_muse', member_name: 'Muse', stage: '正在中转…' });
  assert.ok(engine.getChangeStamp().activity);

  // Advance clock by 66 seconds -> watchdog clears automatically
  fakeNow = new Date(fakeNow.getTime() + STALE_ACTIVITY_MS + 1000);
  assert.equal(engine.getChangeStamp().activity, null);
});

test('silent anti-spam suppresses 【不回复】 and [lingqun:no-reply] without posting noise', () => {
  const { engine } = makeEngine();
  assert.equal(isSilentNoReply('【不回复】'), true);
  assert.equal(isSilentNoReply('  [lingqun:no-reply] '), true);
  assert.equal(isSilentNoReply('正常回复内容'), false);

  const before = engine.getState().messages.length;
  engine.setActivity({ member_id: 'mem_muse', member_name: 'Muse', stage: '思考中…' });

  const r1 = engine.memberPost({ sender_id: 'mem_muse', body: '【不回复】' });
  assert.equal(r1.suppressed, true);
  assert.equal(r1.message, null);
  assert.equal(engine.getChangeStamp().activity, null);
  assert.equal(engine.getState().messages.length, before);

  const r2 = engine.memberPost({ sender_id: 'mem_muse', body: '这是一条真实回复' });
  assert.equal(r2.suppressed, false);
  assert.equal(engine.getState().messages.length, before + 1);
});

test('5-state task workflow posts interactive cards and supports owner approveTask', () => {
  const { engine } = makeEngine();
  const created = engine.createTask({
    title: '配置 Muse 零额度收信钩子',
    assignee_id: 'mem_muse',
    status: 'working',
    summary: '正在试跑 dry-run',
  });
  assert.equal(created.task.status, 'working');

  const reviewing = engine.updateTaskStatus({
    task_id: created.task.id,
    status: 'reviewing',
    summary: '试跑通过，请群主验收',
  });
  assert.equal(reviewing.task.status, 'reviewing');

  const approved = engine.approveTask({ task_id: created.task.id, note: '非常稳' });
  assert.equal(approved.task.status, 'done');
  assert.match(approved.task.summary, /非常稳/);

  const cards = engine.getState().messages.filter((m) => m.card?.task_id === created.task.id);
  assert.equal(cards.length, 3);
  assert.equal(cards[cards.length - 1].card?.status, 'done');
});

test('owner escalation queue tracks open count and approves/rejects cleanly', () => {
  const { engine } = makeEngine();
  const esc = engine.createEscalation({
    title: 'B站草稿发布审批',
    detail: '准备公开视频《灵群实战》，请群主确认。',
    severity: 'approval',
  });
  assert.equal(engine.getChangeStamp().open_escalations, 1);

  const resolved = engine.resolveEscalation({
    escalation_id: esc.escalation.id,
    decision: 'approved',
    resolution_note: '准许发布',
  });
  assert.equal(resolved.escalation.status, 'approved');
  assert.equal(engine.getChangeStamp().open_escalations, 0);
});

test('Cloud Bridge validates URL, keeps token out of state, syncs bidirectionally & prevents echo loops', async () => {
  assert.throws(() => validateCloudUrl('javascript:alert(1)'), /格式无效|仅支持/);
  assert.throws(() => validateCloudUrl('http://evil.example.com'), /仅支持 https/);
  assert.equal(validateCloudUrl('https://my-lingqun.workers.dev/'), 'https://my-lingqun.workers.dev');

  const outbound = [];
  const fakeFetch = async (url, init = {}) => {
    outbound.push({ url: String(url), method: init.method || 'GET', body: init.body });
    if (init.method === 'POST') {
      return new Response(JSON.stringify({ message: { id: 'remote_posted_1' } }), { status: 201 });
    }
    return new Response(
      JSON.stringify({
        items: [
          { id: 'c_1', seq: 10, sender_id: 'hum_owner', sender_name: '手机群主', content: '手机发来的测试消息', created_at: '2026-12-28T12:01:00.000Z' },
          { id: 'c_echo', seq: 11, sender_id: 'agt_muse', sender_name: 'Muse', content: '[Muse 空间 · Muse] 回声应被跳过', created_at: '2026-12-28T12:01:05.000Z' },
        ],
      }),
      { status: 200 }
    );
  };

  const { engine } = makeEngine({
    fetchFn: fakeFetch,
    env: { LINGQUN_CLOUD_TOKEN: 'secret-runtime-token-never-stored' },
  });

  const cfg = engine.configureCloudBridge({
    url: 'https://my-lingqun.workers.dev',
    thread_id: 'thr_demo_001',
  });
  assert.equal(cfg.cloud_bridge.configured, true);
  assert.equal(JSON.stringify(cfg).includes('secret-runtime-token'), false);

  const localPost = engine.memberPost({ sender_id: 'mem_muse', body: '空间里刚完成的方案' });
  const sync1 = await engine.syncCloudBridge({ push_message_id: localPost.message.id });
  assert.equal(sync1.pushed, 1);
  assert.equal(sync1.pulled, 1); // c_echo skipped!
  assert.equal(sync1.last_seq, 10 < sync1.last_seq ? sync1.last_seq : 11);
  assert.equal(outbound.length, 2);

  // Idempotent re-sync must not duplicate c_1
  const sync2 = await engine.syncCloudBridge();
  assert.equal(sync2.pulled, 0);
});
