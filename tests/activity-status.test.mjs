import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { askOf, monitorHealth, priorityTasks } from '../src/lib/activity-status.ts';

const now = 1_800_000_000_000;
const base = { id: 'a', title: 'Task', ready: true, due: now + 10_800_000, rec: now - 60_000, dueAsk: now + 3_600_000, last: now + 7_200_000 };
test('deadline transitions keep overdue tasks visible, including unsolved tasks', () => {
  assert.equal(askOf(base, now), 'rec');
  assert.equal(askOf(base, base.dueAsk), 'due');
  assert.equal(askOf(base, base.last), 'last');
  assert.equal(askOf(base, base.due), 'overdue');
  assert.equal(askOf({ ...base, ready: false }, base.due), 'overdue');
  assert.equal(askOf({ ...base, ready: false }, now), '');
  assert.equal(askOf({ ...base, snooze: now + 1 }, now), '');
  assert.equal(askOf({ ...base, snooze: now }, now), 'rec');
});
// O QML mora no repositório vizinho; onde ele não foi clonado não há com o que comparar
const QML = new URL('../../supaco-cli/island/SupacoBackend.qml', import.meta.url);
test('QML and React use identical reminder phases', { skip: !existsSync(QML) && 'supaco-cli não está ao lado' }, () => {
  const source = readFileSync(QML, 'utf8');
  const body = source.match(/function askOf\(t\) \{([\s\S]*?)\n    \}/)[1];
  for (const ready of [true, false]) for (const time of [now, base.dueAsk, base.last, base.due, base.due + 60_000]) {
    // Com os horários vindos do monitor e com os que cada lado calcula quando eles faltam
    for (const task of [{ ...base, ready }, { ...base, ready, dueAsk: undefined, last: undefined }]) {
      const actual = vm.runInNewContext(`(function(t) {${body}})(task)`, { task, sup: { now: time } });
      assert.equal(actual, askOf(task, time), `ready=${ready} time=${time}`);
    }
  }
});
test('a stale snapshot never says the PC is online', () => {
  const d = { monitor: { daemon: true, auth: 'ok', heartbeat: now, lastSync: now, nextCheck: now + 300_000 } };
  assert.equal(monitorHealth(d, now).ok, true);
  assert.equal(monitorHealth(d, now + 120_001).ok, false);
  assert.equal(monitorHealth({ monitor: { ...d.monitor, auth: 'expired' } }, now).ok, false);
  assert.equal(monitorHealth({ monitor: { ...d.monitor, heartbeat: undefined } }, now).ok, false);
});
test('priority includes unsolved overdue work ahead of future ready work', () => {
  const tasks = [base, { ...base, id: 'late', ready: false, due: now - 1 }];
  assert.equal(priorityTasks(tasks, now)[0].id, 'late');
  assert.equal(tasks[0].id, 'a');
});
