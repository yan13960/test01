#!/usr/bin/env bash
# 服务器整机自测（Git Bash / Windows）
#   1) 环境健康检查：系统信息、CPU/内存/磁盘、关键服务、端口、Docker、网络
#   2) 硬件压力测试：限时、可控的 CPU / 内存 / 磁盘 / 网络负载
#   3) 业务端到端：健康检查接口 + npm test
#   4) 输出 Markdown 报告
#
# 用法：
#   bash scripts/server_selftest.sh                 # 全量（压力测试默认 10 秒）
#   bash scripts/server_selftest.sh --duration 5    # 缩短压力测试时长
#   bash scripts/server_selftest.sh --quick         # 跳过压力测试，只做检查
#   bash scripts/server_selftest.sh --no-e2e        # 跳过 npm test
#   bash scripts/server_selftest.sh --out DIR       # 指定报告目录
#   bash scripts/server_selftest.sh --gpus 4        # 指定预期显卡数量（非交互）
#
# 注意：压力测试为限时、非破坏性负载；不会停止服务、不会写业务数据。

set -uo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
# 项目里位于 scripts/ 下；拷到 U 盘根目录时直接用 U 盘根目录
if [ -d "$SCRIPT_DIR/backend" ] || [ -f "$SCRIPT_DIR/pom.xml" ]; then
  PROJECT_DIR="$SCRIPT_DIR"
elif [ -d "$SCRIPT_DIR/../backend" ] || [ -f "$SCRIPT_DIR/../pom.xml" ]; then
  PROJECT_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
else
  PROJECT_DIR="$SCRIPT_DIR"
fi
REPORT_DIR="$PROJECT_DIR/reports"
DURATION=10
DO_STRESS=1
DO_E2E=1
EXPECTED_GPUS="${EXPECTED_GPUS:-}"

usage() {
  sed -n '2,18p' "${BASH_SOURCE[0]}"
}

while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help)        usage; exit 0 ;;
    -q|--quick)       DO_STRESS=0; shift ;;
    --no-e2e)         DO_E2E=0; shift ;;
    -d|--duration)    DURATION="${2:-}"; shift 2 ;;
    -o|--out)         REPORT_DIR="${2:-}"; shift 2 ;;
    --gpus)           EXPECTED_GPUS="${2:-}"; shift 2 ;;
    *) printf '未知参数: %s\n' "$1" >&2; usage >&2; exit 2 ;;
  esac
done

case "$DURATION" in
  ''|*[!0-9]*) echo "--duration 必须是整数秒" >&2; exit 2 ;;
esac
if [ "$DURATION" -lt 3 ] || [ "$DURATION" -gt 120 ]; then
  echo "--duration 允许范围 3~120 秒" >&2; exit 2
fi

TS="$(date +'%Y%m%d-%H%M%S')"
mkdir -p "$REPORT_DIR"
LOG="$REPORT_DIR/selftest-$TS.log"
REPORT="$REPORT_DIR/selftest-$TS.md"
exec > >(tee "$LOG") 2>&1

if [ -t 1 ]; then
  C_OK='\033[32m'; C_WARN='\033[33m'; C_BAD='\033[31m'; C_INFO='\033[36m'; C_RST='\033[0m'
else
  C_OK=''; C_WARN=''; C_BAD=''; C_INFO=''; C_RST=''
fi

RESULTS=()
add_result() {
  local level="$1" name="$2" detail="${3:-}" color
  RESULTS+=("$level|$name|$detail")
  case "$level" in
    OK)   color="$C_OK" ;;
    WARN) color="$C_WARN" ;;
    FAIL) color="$C_BAD" ;;
    *)    color="$C_INFO" ;;
  esac
  printf '%b[%s]%b %-24s %s\n' "$color" "$level" "$C_RST" "$name" "$detail"
}

section() { printf '\n===== %s =====\n' "$1"; }

ps_cmd() {
  # 强制 UTF-8 输出，避免中文被 Git Bash 按 GBK 解析成乱码
  powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "[Console]::OutputEncoding=[System.Text.Encoding]::UTF8; \$OutputEncoding=[System.Text.Encoding]::UTF8; $1" 2>/dev/null | tr -d '\r'
}

printf '服务器整机自测 | 项目: %s | 时间: %s | 压力时长: %ss\n' "$PROJECT_DIR" "$(date '+%F %T')" "$DURATION"

# 显卡数量：可用 --gpus N / EXPECTED_GPUS 传入；U 盘交互启动时在此提示输入
if [ -z "$EXPECTED_GPUS" ]; then
  if [ -t 0 ]; then
    printf '请输入服务器应有的显卡数量（直接回车 = 只检测不校验）: '
    read -r EXPECTED_GPUS
  else
    EXPECTED_GPUS=0
  fi
fi
case "$EXPECTED_GPUS" in
  ''|*[!0-9]*) printf '显卡数量必须是非负整数\n' >&2; exit 2 ;;
esac

DISK_TMP="$(mktemp -p "${TMPDIR:-/tmp}" wb-selftest-XXXXXX.bin)"
trap 'rm -f "$DISK_TMP" 2>/dev/null || true' EXIT

# ---------------------------------------------------------------- 1. 系统信息
section "1. 系统信息"
SYS_INFO="$(ps_cmd '$os=Get-CimInstance Win32_OperatingSystem; $cs=Get-CimInstance Win32_ComputerSystem; $cpu=Get-CimInstance Win32_Processor; "OS|{0} {1}" -f $os.Caption,$os.Version; "CPU|{0}" -f $cpu.Name.Trim(); "CORES|{0}" -f $cs.NumberOfLogicalProcessors; "RAM_MB|{0}" -f [math]::Round($os.TotalVisibleMemorySize/1024); "FREE_MB|{0}" -f [math]::Round($os.FreePhysicalMemory/1024); "BOOT|{0}" -f $os.LastBootUpTime.ToString("yyyy-MM-dd HH:mm:ss")')"
printf '%s\n' "$SYS_INFO"
CORES="$(printf '%s\n' "$SYS_INFO" | sed -n 's/^CORES|//p')"
FREE_MB="$(printf '%s\n' "$SYS_INFO" | sed -n 's/^FREE_MB|//p')"
[ -n "$CORES" ] || CORES=4
[ -n "$FREE_MB" ] || FREE_MB=2048

CPU_LOAD="$(ps_cmd '[math]::Round((Get-Counter "\Processor(_Total)\% Processor Time" -ErrorAction SilentlyContinue).CounterSamples[0].CookedValue,1)')"
if [ -n "$CPU_LOAD" ]; then
  add_result INFO "cpu:load" "当前 ${CPU_LOAD}%"
else
  add_result WARN "cpu:load" "性能计数器不可用"
fi

if command -v nvidia-smi >/dev/null 2>&1; then
  GPU_INFO="$(nvidia-smi --query-gpu=name,memory.total --format=csv,noheader 2>/dev/null)"
else
  GPU_INFO="$(ps_cmd 'Get-CimInstance Win32_VideoController | Where-Object { $_.Name -notmatch "Basic Display|Microsoft Remote|Virtual|Hyper-V" } | ForEach-Object { "{0}|{1} MB" -f $_.Name,[math]::Round($_.AdapterRAM/1MB) }')"
fi
GPU_COUNT="$(printf '%s\n' "$GPU_INFO" | grep -c '[^[:space:]]' || true)"
if [ "$EXPECTED_GPUS" -gt 0 ]; then
  if [ "$GPU_COUNT" -eq "$EXPECTED_GPUS" ]; then
    add_result OK "gpu:count" "检测 ${GPU_COUNT} 张 / 预期 ${EXPECTED_GPUS} 张"
  else
    add_result FAIL "gpu:count" "检测 ${GPU_COUNT} 张 / 预期 ${EXPECTED_GPUS} 张（不匹配）"
  fi
else
  add_result INFO "gpu:count" "检测 ${GPU_COUNT} 张（未指定预期数量）"
fi
[ -n "$GPU_INFO" ] && printf '%s\n' "$GPU_INFO"

DISKS="$(ps_cmd 'Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" | ForEach-Object { "{0}|{1}|{2}" -f $_.DeviceID,[math]::Round($_.FreeSpace/1GB,1),[math]::Round($_.Size/1GB,1) }')"
while IFS='|' read -r drive free_gb total_gb; do
  [ -z "$drive" ] && continue
  free_gb="${free_gb/,/.}"
  total_gb="${total_gb/,/.}"
  case "$free_gb" in ''|*[!0-9.]*) continue ;; esac
  if awk -v g="$free_gb" 'BEGIN{exit !(g<5)}'; then
    add_result WARN "disk:$drive" "空闲 ${free_gb}/${total_gb} GB（不足 5 GB）"
  else
    add_result OK "disk:$drive" "空闲 ${free_gb}/${total_gb} GB"
  fi
done <<< "$DISKS"

# ---------------------------------------------------------------- 2. 关键服务
section "2. 关键服务"
for svc in postgresql-x64-17 Redis clamd; do
  st="$(ps_cmd "(Get-Service -Name '$svc' -ErrorAction SilentlyContinue).Status")"
  if [ "$st" = "Running" ]; then
    add_result OK "service:$svc" "Running"
  else
    add_result FAIL "service:$svc" "${st:-未安装}"
  fi
done
docker_svc="$(ps_cmd '(Get-Service -Name com.docker.service -ErrorAction SilentlyContinue).Status')"
add_result INFO "service:com.docker.service" "${docker_svc:-未安装}（按需启动，Stopped 也属正常）"

# ---------------------------------------------------------------- 3. 端口监听
section "3. 端口监听"
for port in 5432 6379 3310 3000; do
  st="$(ps_cmd "if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {'LISTEN'} else {'CLOSED'}")"
  if [ "$st" = "LISTEN" ]; then
    add_result OK "port:$port" "LISTEN"
  else
    add_result FAIL "port:$port" "CLOSED"
  fi
done
for port in 5433 3311; do
  st="$(ps_cmd "if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {'LISTEN'} else {'CLOSED'}")"
  add_result INFO "port:$port(compose)" "$st"
done

# ---------------------------------------------------------------- 4. Docker
section "4. Docker"
if command -v docker >/dev/null 2>&1; then
  srv="$(docker info --format '{{.ServerVersion}}' 2>/dev/null)"
  if [ -n "$srv" ]; then
    add_result OK "docker:engine" "Server $srv"
    while IFS='|' read -r name status; do
      [ -z "$name" ] && continue
      case "$status" in
        *healthy*) add_result OK "container:$name" "$status" ;;
        *starting*) add_result WARN "container:$name" "$status" ;;
        *) add_result WARN "container:$name" "$status" ;;
      esac
    done < <(docker ps --format '{{.Names}}|{{.Status}}' 2>/dev/null)
  else
    add_result FAIL "docker:engine" "引擎不可达"
  fi
else
  add_result WARN "docker:engine" "未安装 docker CLI"
fi

# ---------------------------------------------------------------- 5. 网络
section "5. 网络连通性"
net_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 https://www.baidu.com 2>/dev/null || true)"
if [ -n "$net_code" ] && [ "$net_code" != "000" ]; then
  add_result OK "network:internet" "HTTP $net_code"
else
  add_result WARN "network:internet" "外网不可达（可能是代理/防火墙限制）"
fi

# ------------------------------------------------------------ 6. 业务端到端
section "6. 业务端到端"
http_expect() {
  local name="$1" url="$2" keyword="$3" soft="${4:-0}" body level
  if [ "$soft" -eq 1 ]; then level=INFO; else level=FAIL; fi
  body="$(curl -fsS --max-time 8 "$url" 2>/dev/null)" || { add_result "$level" "$name" "HTTP 错误或无法连接（旧镜像可能未提供该端点）"; return; }
  body="${body:0:120}"
  case "$body" in
    *"$keyword"*) add_result OK "$name" "$body" ;;
    *) add_result "$level" "$name" "响应异常: $body" ;;
  esac
}
# 主健康端点必须可用；actuator 在旧版本镜像里可能是 404，仅作参考
http_expect "api:v1/health" "http://127.0.0.1:3000/api/v1/health" 'ok'
http_expect "api:actuator" "http://127.0.0.1:3000/actuator/health" '"status":"UP"' 1

if [ "$DO_E2E" -eq 1 ] && [ -f "$PROJECT_DIR/package.json" ]; then
  test_out="$(cd "$PROJECT_DIR" && npm test 2>&1)"
  test_rc=$?
  printf '%s\n' "$test_out" > "$REPORT_DIR/npm-test-$TS.log"
  pass="$(printf '%s\n' "$test_out" | sed -n 's/^# pass \([0-9]*\).*/\1/p' | tail -1)"
  fail="$(printf '%s\n' "$test_out" | sed -n 's/^# fail \([0-9]*\).*/\1/p' | tail -1)"
  if [ "$test_rc" -eq 0 ]; then
    add_result OK "e2e:npm test" "pass=${pass:-?} fail=${fail:-0}"
  else
    add_result FAIL "e2e:npm test" "exit=$test_rc pass=${pass:-?} fail=${fail:-0}，详见日志"
  fi
else
  add_result INFO "e2e:npm test" "已跳过"
fi

# ------------------------------------------------------------ 7. 硬件压力测试
section "7. 硬件压力测试（限时 ${DURATION}s）"
if [ "$DO_STRESS" -eq 0 ]; then
  add_result INFO "stress" "已跳过（--quick）"
else
  workers=4
  [ "$CORES" -lt 4 ] && workers="$CORES"

  pids=()
  for ((i=0; i<workers; i++)); do
    STRESS_SECONDS="$DURATION" ps_cmd '$end=(Get-Date).AddSeconds([int]$env:STRESS_SECONDS); while((Get-Date) -lt $end){ 1..200 | ForEach-Object { [Math]::Sqrt($_ * 1.7) } | Out-Null }' &
    pids+=("$!")
  done
  sleep 2
  peak="$(ps_cmd '[math]::Round((Get-Counter "\Processor(_Total)\% Processor Time" -ErrorAction SilentlyContinue).CounterSamples[0].CookedValue,1)')"
  stress_rc=0
  for p in "${pids[@]}"; do wait "$p" || stress_rc=1; done
  if [ "$stress_rc" -eq 0 ]; then
    add_result OK "stress:cpu" "${workers} 进程 × ${DURATION}s，采样峰值 ${peak:-N/A}%"
  else
    add_result WARN "stress:cpu" "有进程异常退出（rc=$stress_rc）"
  fi

  mem_mb=$((FREE_MB / 4))
  [ "$mem_mb" -gt 1024 ] && mem_mb=1024
  [ "$mem_mb" -lt 128 ] && mem_mb=128
  mem_out="$(MEM_MB="$mem_mb" STRESS_SECONDS="$DURATION" ps_cmd '$b=New-Object byte[] ([int]$env:MEM_MB * 1MB); for($i=0;$i -lt $b.Length;$i+=8192){$b[$i]=1}; Start-Sleep -Seconds ([int]$env:STRESS_SECONDS); "touched=$env:MEM_MB MB"')"
  if [ -n "$mem_out" ]; then
    add_result OK "stress:memory" "$mem_out，保持 ${DURATION}s 后已释放"
  else
    add_result WARN "stress:memory" "内存分配失败或被系统拒绝"
  fi

  size_mb=256
  t0="$(date +%s)"
  if dd if=/dev/zero of="$DISK_TMP" bs=1M count="$size_mb" conv=fsync >/dev/null 2>&1; then
    t1="$(date +%s)"
    dd if="$DISK_TMP" of=/dev/null bs=1M >/dev/null 2>&1
    t2="$(date +%s)"
    w=$((size_mb / (t1 - t0 + 1)))
    r=$((size_mb / (t2 - t1 + 1)))
    add_result OK "stress:disk" "${size_mb} MB 写 ${w} MB/s、读 ${r} MB/s（临时文件已清理）"
  else
    add_result WARN "stress:disk" "临时文件写入失败"
  fi
  rm -f "$DISK_TMP" 2>/dev/null || true

  net_time="$(curl -s -o /dev/null -w '%{time_total}' --max-time 10 https://www.baidu.com 2>/dev/null || true)"
  if [ -n "$net_time" ]; then
    add_result INFO "stress:network" "单次 HTTPS 请求耗时 ${net_time}s"
  else
    add_result WARN "stress:network" "外网请求超时"
  fi
fi

# ---------------------------------------------------------------- 8. 报告
ok_n=0; warn_n=0; fail_n=0; info_n=0
for r in "${RESULTS[@]}"; do
  case "${r%%|*}" in
    OK) ok_n=$((ok_n+1)) ;;
    WARN) warn_n=$((warn_n+1)) ;;
    FAIL) fail_n=$((fail_n+1)) ;;
    *) info_n=$((info_n+1)) ;;
  esac
done

{
  echo "# 服务器整机自测报告"
  echo
  echo "- 时间：$(date '+%Y-%m-%d %H:%M:%S')"
  echo "- 项目目录：\`$PROJECT_DIR\`"
  echo "- 压力测试时长：${DURATION}s$([ "$DO_STRESS" -eq 0 ] && echo '（quick 模式已跳过）')"
  echo "- 预期显卡数量：${EXPECTED_GPUS:-0}${EXPECTED_GPUS:+ 张}（0 = 只检测不校验）"
  echo "- 汇总：OK $ok_n / WARN $warn_n / FAIL $fail_n / INFO $info_n"
  echo
  echo "## 系统信息"
  echo
  echo '```text'
  printf '%s\n' "$SYS_INFO"
  echo "显卡检测："
  printf '%s\n' "${GPU_INFO:-未检测到独立显卡信息}"
  echo '```'
  echo
  echo "## 检查结果"
  echo
  echo "| 状态 | 项目 | 详情 |"
  echo "|---|---|---|"
  for r in "${RESULTS[@]}"; do
    IFS='|' read -r lvl name detail <<< "$r"
    echo "| $lvl | $name | ${detail//|/\\|} |"
  done
  echo
  echo "## 产物"
  echo
  echo "- 运行日志：\`$LOG\`"
  echo "- 前端测试日志：\`$REPORT_DIR/npm-test-$TS.log\`"
} > "$REPORT"

section "完成"
printf 'OK=%d WARN=%d FAIL=%d INFO=%d\n' "$ok_n" "$warn_n" "$fail_n" "$info_n"
printf '报告: %s\n日志: %s\n' "$REPORT" "$LOG"
[ "$fail_n" -eq 0 ]
