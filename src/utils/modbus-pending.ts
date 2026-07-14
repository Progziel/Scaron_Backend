import { logger } from "./helpers";

export type PendingCommand = {
  goodsId: string;
  registers: string[];
  operate: "write" | "read";
  sentAt: number;
};

/** Solarman discards a command if callback fails for >600s (per API doc) */
export const DISCARD_MS = 10 * 60 * 1000;

const pending = new Map<string, PendingCommand>();

export const formatWait = (sec: number): string => {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m}m` : `${m}m ${s}s`;
};

/** Returns null if free, otherwise the blocking command + seconds remaining */
export const checkPending = (
  goodsId: string,
): { cmd: PendingCommand; waitSec: number } | null => {
  const cmd = pending.get(goodsId);
  if (!cmd) return null;

  const age = Date.now() - cmd.sentAt;

  // 600s window expired → Solarman has discarded it, release the lock
  if (age >= DISCARD_MS) {
    pending.delete(goodsId);
    logger(`⏱️  Pending command for ${goodsId} expired (>600s), lock released`);
    return null;
  }

  return { cmd, waitSec: Math.ceil((DISCARD_MS - age) / 1000) };
};

export const setPending = (
  goodsId: string,
  registers: string[],
  operate: "write" | "read" = "write",
): void => {
  pending.set(goodsId, { goodsId, registers, operate, sentAt: Date.now() });
  logger(`🔒 Lock acquired for ${goodsId} → [${registers.join(", ")}]`);
};

export const clearPending = (goodsId: string): PendingCommand | undefined => {
  const cmd = pending.get(goodsId);
  if (cmd) {
    pending.delete(goodsId);
    const elapsed = ((Date.now() - cmd.sentAt) / 1000).toFixed(1);
    logger(`🔓 Lock released for ${goodsId} after ${elapsed}s`);
  }
  return cmd;
};

/** For a status/debug endpoint */
export const getPendingStatus = (goodsId: string) => {
  const p = checkPending(goodsId);
  if (!p) return { pending: false };
  return {
    pending: true,
    registers: p.cmd.registers,
    operate: p.cmd.operate,
    sentAt: new Date(p.cmd.sentAt).toISOString(),
    elapsedSec: Math.floor((Date.now() - p.cmd.sentAt) / 1000),
    maxWaitSec: p.waitSec,
  };
};
