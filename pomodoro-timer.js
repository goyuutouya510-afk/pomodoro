#!/usr/bin/env node

// Simple Pomodoro timer CLI with configurable durations.
const DEFAULT_CONFIG = {
  focusMs: minutesToMs(50),
  shortBreakMs: minutesToMs(5),
  longBreakMs: minutesToMs(15),
  rounds: 4,
};

function minutesToMs(minutes) {
  return minutes * 60 * 1000;
}

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function showHelp() {
  console.log(`使い方: node pomodoro-timer.js [オプション]

オプション:
  --focus <50m|3000s>        集中時間 (デフォルト: 50m)
  --short-break <5m>         短い休憩時間 (デフォルト: 5m)
  --long-break <15m>         長い休憩時間 (デフォルト: 15m)
  --rounds <4>               集中→休憩のセット数 (デフォルト: 4)
  --help                     このヘルプを表示

単位は m(分) または s(秒)。単位なしの場合は分として扱います。`);
}

function parseArgs(argv) {
  if (argv.includes("--help")) {
    showHelp();
    process.exit(0);
  }

  const config = { ...DEFAULT_CONFIG };

  for (let i = 0; i < argv.length; i += 1) {
    let arg = argv[i];
    if (!arg.startsWith("--")) {
      continue;
    }

    let value;
    if (arg.includes("=")) {
      const parts = arg.split("=");
      arg = parts[0];
      value = parts[1];
    } else {
      value = argv[i + 1];
      i += 1;
    }

    if (!value && arg !== "--help") {
      console.error(`オプション ${arg} の値が不足しています。`);
      process.exit(1);
    }

    switch (arg) {
      case "--focus":
        config.focusMs = parseDuration(value, "focus");
        break;
      case "--short-break":
        config.shortBreakMs = parseDuration(value, "short-break");
        break;
      case "--long-break":
        config.longBreakMs = parseDuration(value, "long-break");
        break;
      case "--rounds":
        config.rounds = parseRounds(value);
        break;
      case "--help":
        showHelp();
        process.exit(0);
        break;
      default:
        console.error(`未知のオプション: ${arg}`);
        process.exit(1);
    }
  }

  return config;
}

function parseDuration(value, label) {
  const match = /^(\d+)([smSM]?)$/.exec(String(value).trim());
  if (!match) {
    console.error(`${label} の値 "${value}" を解釈できません。例: 50m, 3000s, 15`);
    process.exit(1);
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  let ms;
  if (unit === "s") {
    ms = amount * 1000;
  } else {
    ms = minutesToMs(amount);
  }

  if (ms <= 0) {
    console.error(`${label} は正の値で指定してください。`);
    process.exit(1);
  }

  return ms;
}

function parseRounds(value) {
  const rounds = Number(value);
  if (!Number.isInteger(rounds) || rounds <= 0) {
    console.error("rounds は 1 以上の整数で指定してください。");
    process.exit(1);
  }
  return rounds;
}

function buildPhases(config) {
  const phases = [];
  for (let round = 1; round <= config.rounds; round += 1) {
    phases.push({
      label: `集中 ${round}/${config.rounds}`,
      durationMs: config.focusMs,
      emoji: "🔥",
    });

    const isLastRound = round === config.rounds;
    const breakMs = isLastRound ? config.longBreakMs : config.shortBreakMs;
    if (breakMs > 0) {
      phases.push({
        label: isLastRound ? "長い休憩" : `小休憩 ${round}/${config.rounds - 1 || 1}`,
        durationMs: breakMs,
        emoji: isLastRound ? "🌙" : "🌱",
      });
    }
  }
  return phases;
}

function beep() {
  process.stdout.write("\u0007");
}

function runPhase(phase) {
  console.log(`\n=== ${phase.emoji} ${phase.label} (${formatDuration(phase.durationMs)}) ===`);
  const startedAt = Date.now();
  const finishAt = startedAt + phase.durationMs;

  return new Promise((resolve) => {
    const tick = () => {
      const remaining = Math.max(0, finishAt - Date.now());
      const formatted = formatDuration(remaining);
      process.stdout.write(`\r残り ${formatted}  `);
      if (remaining <= 0) {
        clearInterval(intervalId);
        process.stdout.write("\r完了！          \n");
        beep();
        resolve();
      }
    };

    tick();
    const intervalId = setInterval(tick, 1000);
  });
}

async function runTimer(config) {
  console.log("ポモドーロタイマーを開始します。Ctrl+C で中断できます。");
  const phases = buildPhases(config);
  for (const phase of phases) {
    await runPhase(phase);
  }
  console.log("\nすべてのラウンドが終了しました。おつかれさまでした！");
}

process.on("SIGINT", () => {
  console.log("\nタイマーを終了します。またね！");
  process.exit(0);
});

const config = parseArgs(process.argv.slice(2));
runTimer(config);