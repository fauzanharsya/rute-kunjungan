import {
  cancel,
  confirm,
  intro,
  isCancel,
  log,
  outro,
  select,
} from "@clack/prompts";
import { execFileSync, spawnSync } from "node:child_process";

const TARGETS = ["dev-1", "dev-2"] as const;
type Target = (typeof TARGETS)[number];

const PROTECTED_BRANCHES = new Set(["main", "master"]);

interface BranchInfo {
  exists: boolean;
  shortSha?: string;
  subject?: string;
  author?: string;
  ageLabel?: string;
}

interface GitResult {
  stdout: string;
  exitCode: number;
}

function runGit(args: string[]): GitResult {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return {
    stdout: (result.stdout ?? "").trim(),
    exitCode: result.status ?? 1,
  };
}

function getBranchInfo(ref: string): BranchInfo {
  const result = runGit([
    "show",
    "-s",
    "--format=%h%x1f%s%x1f%an%x1f%ct",
    ref,
  ]);
  if (result.exitCode !== 0) {
    return { exists: false };
  }
  const [shortSha, subject, author, ts] = result.stdout.split("\u001f");
  if (!shortSha) {
    return { exists: false };
  }
  return {
    exists: true,
    shortSha,
    subject,
    author,
    ageLabel: relativeAge(ts ? Number(ts) : 0),
  };
}

function relativeAge(unixSeconds: number): string {
  const diffMs = Date.now() - unixSeconds * 1000;
  const minutes = Math.round(diffMs / 60_000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  return `${days} hari lalu`;
}

function describeBranch(info: BranchInfo): string {
  if (!info.exists) return "(belum ada)";
  return `${info.shortSha} — ${info.subject ?? "(tanpa subjek)"} oleh ${
    info.author ?? "(tanpa author)"
  } (${info.ageLabel})`;
}

async function main(): Promise<void> {
  intro("Deploy branch dev (preview)");

  const currentBranch = runGit(["rev-parse", "--abbrev-ref", "HEAD"]).stdout;
  const sourceInfo = getBranchInfo("HEAD");

  log.step(
    `Sumber: ${currentBranch}${
      sourceInfo.exists
        ? ` (${sourceInfo.shortSha} — ${sourceInfo.subject ?? ""})`
        : ""
    }`,
  );

  const fetchResult = runGit(["fetch", "origin"]);
  if (fetchResult.exitCode !== 0) {
    log.error("Gagal menjalankan `git fetch origin`. Pastikan koneksi ke remote tersedia.");
    process.exit(1);
  }

  const target = await select({
    message: "Pilih target branch preview:",
    options: TARGETS.map((t) => {
      const info = getBranchInfo(`origin/${t}`);
      return {
        value: t,
        label: t,
        hint: describeBranch(info),
      };
    }),
  });

  if (isCancel(target)) {
    cancel("Dibatalkan.");
    process.exit(0);
  }

  const chosen: Target = target;

  if (PROTECTED_BRANCHES.has(chosen)) {
    log.error(`Refusing to deploy to protected branch: ${chosen}`);
    process.exit(1);
  }

  const remoteInfo = getBranchInfo(`origin/${chosen}`);

  log.info(`Target ${chosen}: ${describeBranch(remoteInfo)}`);

  if (
    remoteInfo.exists &&
    sourceInfo.exists &&
    remoteInfo.shortSha !== sourceInfo.shortSha
  ) {
    log.warn(
      `${chosen} saat ini berisi commit dari ${remoteInfo.author} (${
        remoteInfo.ageLabel
      }). Menimpa akan menghilangkan deployment itu.`,
    );
  }

  const statusResult = runGit(["status", "--porcelain"]);
  if (statusResult.exitCode === 0 && statusResult.stdout.length > 0) {
    log.warn(
      "Ada perubahan yang belum di-commit. Perubahan tersebut TIDAK akan ikut ter-deploy.",
    );
  }

  const proceed = await confirm({
    message: `Push ${currentBranch} ke ${chosen}?`,
    initialValue: true,
  });

  if (isCancel(proceed)) {
    cancel("Dibatalkan.");
    process.exit(0);
  }

  if (!proceed) {
    cancel("Dibatalkan.");
    process.exit(0);
  }

  const args = remoteInfo.exists
    ? ["push", "--force", "origin", `HEAD:${chosen}`]
    : ["push", "origin", `HEAD:${chosen}`];

  try {
    execFileSync("git", args, { stdio: "inherit" });
  } catch {
    log.error(`Push ke ${chosen} gagal.`);
    process.exit(1);
  }

  outro(`Berhasil men-deploy ${currentBranch} ke ${chosen}.`);
}

void main();
