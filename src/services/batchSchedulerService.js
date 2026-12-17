import cron from "node-cron";
import { getBatchSchedules, runBatch } from "./batchService.js";
import { appLog } from "./appLogService.js";

const timezone = "Asia/Kolkata";
const scheduledTasks = new Map();

export async function startBatchSchedulers() {
  const schedules = await getBatchSchedules();
  for (const id of schedules.keys()) await rescheduleBatch(id, schedules);

  for (const id of ["task-rollover"]) {
    if (schedules.get(id)?.enabled) void executeScheduledBatch(id);
  }
}

export async function rescheduleBatch(id, providedSchedules = null) {
  const existing = scheduledTasks.get(id);
  if (existing) {
    existing.stop();
    existing.destroy?.();
    scheduledTasks.delete(id);
  }

  const schedules = providedSchedules || await getBatchSchedules();
  const schedule = schedules.get(id);
  if (!schedule?.enabled) {
    await appLog.info("batch.scheduler_disabled", { batchId: id, message: `Scheduler disabled for ${id}` });
    return;
  }
  if (!cron.validate(schedule.cronExpression)) throw new Error("Invalid cron schedule");

  scheduledTasks.set(id, cron.schedule(schedule.cronExpression, () => executeScheduledBatch(id), { timezone }));
  await appLog.info("batch.scheduler_scheduled", { batchId: id, cronExpression: schedule.cronExpression, timezone,
    message: `Scheduled ${id} with cron ${schedule.cronExpression} (${timezone})` });
}

export function validateCronExpression(value) {
  return cron.validate(String(value || "").trim());
}

async function executeScheduledBatch(id) {
  try {
    const outcome = await runBatch(id, { source: "scheduled" });
    if (!outcome.accepted) await appLog.warn("batch.scheduler_skipped", { batchId: id, message: `Scheduled ${id} skipped because it is already running` });
  } catch (error) {
    await appLog.error("batch.scheduler_failed", { batchId: id, message: error.message, stack: error.stack });
  }
}
