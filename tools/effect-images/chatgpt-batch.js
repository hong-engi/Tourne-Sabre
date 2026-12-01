#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { execFileSync } = require('node:child_process');
const { originalPath } = require('./originals');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const PLAN_DIR = path.join(REPO_ROOT, 'frontend', 'art-source', 'effect-image-plan');
const MANIFEST_PATH = path.join(PLAN_DIR, 'manifest.json');
const SOURCES_DIR = path.join(PLAN_DIR, 'sources');
const DEFAULT_PROFILE_DIR = path.join(__dirname, '.chatgpt-profile');
const DEFAULT_URL = 'https://chatgpt.com/';

const COMPOSER_SELECTORS = [
  '#prompt-textarea',
  'div.ProseMirror[contenteditable="true"]',
  'textarea[name="prompt-textarea"]',
  'div[contenteditable="true"][data-virtualkeyboard]',
];

const SEND_BUTTON_SELECTORS = [
  'button[data-testid="send-button"]',
  'button[aria-label="Send prompt"]',
  'button[aria-label*="Send"]',
  'button[aria-label*="보내기"]',
  'button[aria-label*="전송"]',
];

const STOP_BUTTON_SELECTORS = [
  'button[data-testid="stop-button"]',
  'form button[aria-label*="Stop"]',
  'form button[aria-label*="중지"]',
];

const ATTACH_BUTTON_SELECTORS = [
  'button[data-testid="composer-plus-btn"]',
  'button[aria-label*="Attach"]',
  'button[aria-label*="Upload"]',
  'button[aria-label*="Add files"]',
  'button[aria-label*="첨부"]',
  'button[aria-label*="파일"]',
];

const RATE_LIMIT_PATTERNS = [
  /reached your .*limit/i,
  /usage cap/i,
  /too many requests/i,
  /try again later/i,
  /something went wrong/i,
  /한도에 도달/,
  /요청이 너무 많/,
  /문제가 발생했습니다/,
  /다시 시도해 주세요/,
];

function printHelp() {
  console.log(`
Tourne-Sabre Effect Image Plan → ChatGPT 웹 자동화 스크립트

사용법:
  node tools/effect-images/chatgpt-batch.js [옵션]

옵션:
  --dry-run                실행하지 않고 처리 대상 목록만 출력
  --only <id1,id2,...>     지정한 ID만 처리 (콤마 구분, 여러 번 지정 가능)
  --priority <A,B,C>       우선순위 필터 (예: --priority A)
  --status <상태>          manifest 상태 필터 (기본값: 미제작)
  --all                    상태 필터 무시
  --limit <N>              최대 N개 항목만 처리
  --overwrite              sources/<ID>.png가 이미 있어도 다시 생성
  --delay <초>             항목 간 대기 시간 (기본값: 10)
  --timeout <초>           이미지 생성 완료 대기 최대 시간 (기본값: 240)
  --no-new-chat            항목마다 새 채팅을 열지 않고 현재 채팅에서 계속 진행
  --max-restarts <N>       생성 대기 시간 초과 시 새로고침 후 새 채팅에서 다시 시도할 횟수 (기본값: 2, 0이면 바로 확인 요청)
  --send-only              프롬프트 전송만 하고 결과 이미지 자동 저장은 생략
  --update-manifest        저장 성공 시 manifest.json의 status를 '원본 수령'으로 갱신
  --url <URL>              열 ChatGPT 주소 (기본값: ${DEFAULT_URL}, 프로젝트 URL 지정 가능)
  --profile <경로>         Chrome 프로필 저장 폴더 (기본값: tools/effect-images/.chatgpt-profile)
  --cdp <URL>              이미 실행 중인 Chrome CDP 주소에 연결 (예: http://127.0.0.1:9222)
  --executable-path <경로> Chrome 실행 파일 직접 지정
  -h, --help               도움말 출력

예시:
  node tools/effect-images/chatgpt-batch.js --dry-run
  node tools/effect-images/chatgpt-batch.js --priority A --limit 3
  node tools/effect-images/chatgpt-batch.js --only 23-elite-bladedancer,24-elite-smith
  node tools/effect-images/chatgpt-batch.js --cdp http://127.0.0.1:9222 --priority A
`.trim());
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    only: [],
    priorities: [],
    status: '미제작',
    statusExplicit: false,
    all: false,
    limit: Infinity,
    overwrite: false,
    delaySec: 10,
    timeoutSec: 240,
    newChat: true,
    maxRestarts: 2,
    sendOnly: false,
    updateManifest: false,
    url: DEFAULT_URL,
    urlExplicit: false,
    profileDir: DEFAULT_PROFILE_DIR,
    cdpUrl: '',
    executablePath: '',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        throw new Error(`${arg} 옵션에 값이 필요합니다.`);
      }
      i += 1;
      return argv[i];
    };

    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--only':
        opts.only.push(...next().split(',').map((s) => s.trim()).filter(Boolean));
        break;
      case '--priority':
        opts.priorities.push(...next().split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
        break;
      case '--status':
        opts.status = next();
        opts.statusExplicit = true;
        break;
      case '--all':
        opts.all = true;
        break;
      case '--limit': {
        const n = Number.parseInt(next(), 10);
        if (!Number.isFinite(n) || n <= 0) {
          throw new Error('--limit 값은 1 이상의 정수여야 합니다.');
        }
        opts.limit = n;
        break;
      }
      case '--overwrite':
        opts.overwrite = true;
        break;
      case '--delay': {
        const n = Number.parseFloat(next());
        if (!Number.isFinite(n) || n < 0) {
          throw new Error('--delay 값은 0 이상의 숫자여야 합니다.');
        }
        opts.delaySec = n;
        break;
      }
      case '--timeout': {
        const n = Number.parseFloat(next());
        if (!Number.isFinite(n) || n < 10) {
          throw new Error('--timeout 값은 10 이상의 숫자여야 합니다.');
        }
        opts.timeoutSec = n;
        break;
      }
      case '--no-new-chat':
        opts.newChat = false;
        break;
      case '--max-restarts': {
        const n = Number.parseInt(next(), 10);
        if (!Number.isFinite(n) || n < 0) {
          throw new Error('--max-restarts 값은 0 이상의 정수여야 합니다.');
        }
        opts.maxRestarts = n;
        break;
      }
      case '--send-only':
        opts.sendOnly = true;
        break;
      case '--update-manifest':
        opts.updateManifest = true;
        break;
      case '--url':
        opts.url = next();
        opts.urlExplicit = true;
        break;
      case '--profile':
        opts.profileDir = path.resolve(next());
        break;
      case '--cdp':
        opts.cdpUrl = next();
        break;
      case '--executable-path':
        opts.executablePath = path.resolve(next());
        break;
      default:
        throw new Error(`알 수 없는 옵션: ${arg}`);
    }
  }

  return opts;
}

function loadManifest() {
  const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) {
    throw new Error('manifest.json 형식이 배열이 아닙니다.');
  }
  return data;
}

function saveManifest(items) {
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
}

function selectTargets(manifest, opts) {
  const onlySet = new Set(opts.only);
  const prioritySet = new Set(opts.priorities);
  const selected = [];
  const skippedExisting = [];

  for (const item of manifest) {
    if (onlySet.size > 0 && !onlySet.has(item.id)) continue;
    if (prioritySet.size > 0 && !prioritySet.has(String(item.priority || '').toUpperCase())) continue;

    if (!opts.all && (onlySet.size === 0 || opts.statusExplicit)) {
      if (item.status !== opts.status) continue;
    }

    const promptPath = path.join(PLAN_DIR, item.prompt);
    const refPath = path.join(PLAN_DIR, item.reference);
    const animationPath = item.animation_source
      ? originalPath(item, PLAN_DIR, path.join(REPO_ROOT, 'frontend', 'src', 'assets', 'pixel'))
      : null;
    const outputPath = path.join(SOURCES_DIR, `${item.id}.png`);

    if (!fs.existsSync(promptPath)) {
      console.warn(`[건너뜀] 프롬프트 파일 없음: ${item.id} (${promptPath})`);
      continue;
    }
    if (!fs.existsSync(refPath)) {
      console.warn(`[건너뜀] 레퍼런스 파일 없음: ${item.id} (${refPath})`);
      continue;
    }
    if (item.animation_source && !animationPath) {
      throw new Error(`필수 원본 이미지를 찾거나 허용 경로로 확인하지 못했습니다: ${item.id} (${item.animation_source})`);
    }

    if (!opts.overwrite && !opts.sendOnly && fs.existsSync(outputPath)) {
      skippedExisting.push(item.id);
      continue;
    }

    selected.push({ item, promptPath, refPath, animationPath, outputPath });
    if (selected.length >= opts.limit) break;
  }

  return { selected, skippedExisting };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function askTerminal(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function detectImageFormat(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return 'unknown';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  return 'unknown';
}

function writeNormalizedPng(buffer, outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const fmt = detectImageFormat(buffer);
  if (fmt === 'png') {
    fs.writeFileSync(outputPath, buffer);
    return { format: 'png', converted: false, bytes: buffer.length };
  }

  if (fmt === 'webp' || fmt === 'jpeg') {
    const tmpPath = `${outputPath}.tmp.${fmt}`;
    fs.writeFileSync(tmpPath, buffer);
    try {
      // ChatGPT web often serves generated images as WebP; convert to PNG for the downstream fixer pipeline.
      execFileSync(
        'python3',
        [
          '-c',
          'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGBA").save(sys.argv[2], "PNG")',
          tmpPath,
          outputPath,
        ],
        { stdio: 'pipe' }
      );
      fs.unlinkSync(tmpPath);
      const stat = fs.statSync(outputPath);
      return { format: fmt, converted: true, bytes: stat.size };
    } catch {
      fs.renameSync(tmpPath, outputPath);
      return { format: fmt, converted: false, bytes: buffer.length };
    }
  }

  throw new Error(`알 수 없는 이미지 형식입니다 (${buffer.length} bytes).`);
}

async function findVisibleLocator(page, selectors, timeoutMs = 1000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() <= deadline) {
    for (const selector of selectors) {
      const loc = page.locator(selector).first();
      if (await loc.isVisible().catch(() => false)) {
        return loc;
      }
    }
    await sleep(200);
  }
  return null;
}

async function ensureReadyForPrompt(page, targetUrl) {
  const composer = await findVisibleLocator(page, COMPOSER_SELECTORS, 4000);
  if (composer) return composer;

  console.log('\n[대기] ChatGPT 입력창이 보이지 않습니다.');
  console.log('       로그인 또는 보안 확인이 필요하면 브라우저 창에서 직접 완료해 주세요.');
  console.log(`       (필요 시 이동 주소: ${targetUrl})`);

  while (true) {
    const ans = await askTerminal('완료되면 Enter를 누르세요 (종료하려면 q 입력): ');
    if (ans.toLowerCase() === 'q') {
      throw new Error('USER_ABORT');
    }
    const found = await findVisibleLocator(page, COMPOSER_SELECTORS, 3000);
    if (found) return found;
    console.log('아직 입력창이 보이지 않습니다. 브라우저 상태를 확인한 뒤 다시 Enter를 눌러 주세요.');
  }
}

async function countAttachmentsInComposer(composer, strict = false) {
  return composer.evaluate((el, strictCount) => {
    const form = el.closest('form') || el.parentElement?.parentElement || (strictCount ? null : document);
    if (!form) return 0;
    const imgs = Array.from(form.querySelectorAll('img')).filter((img) => {
      const rect = img.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return false;
      return !strictCount || /^(blob:|data:image\/)/.test(img.src)
        || /첨부|uploaded image|user attachment/i.test(img.alt)
        || Boolean(img.closest('[data-testid*="attachment"]'));
    });
    if (!strictCount) {
      return imgs.length || Number(Boolean(form.querySelector(
        'button[aria-label*="Remove"], button[aria-label*="Delete"], button[aria-label*="제거"], button[aria-label*="삭제"], [data-testid*="attachment"]'
      )));
    }
    const removeButtons = Array.from(form.querySelectorAll('button[aria-label]')).filter((button) => {
      const label = button.getAttribute('aria-label') || '';
      return /^(Remove|Delete)\b|(제거|삭제)$/i.test(label.trim()) && button.getClientRects().length > 0;
    });
    return Math.max(imgs.length, removeButtons.length);
  }, strict).catch(() => 0);
}

async function waitForAttachmentCount(composer, expected, timeoutMs = 5000, strict = false) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const count = await countAttachmentsInComposer(composer, strict);
    if (strict ? count === expected : count >= expected) return true;
    await sleep(250);
  }
  return false;
}

async function waitForAttachmentPreview(composer, timeoutMs = 5000) {
  return waitForAttachmentCount(composer, 1, timeoutMs);
}

// Playwright's click() waits for two identical requestAnimationFrame rects ("stable"). When the
// Chrome window is occluded or in the background, macOS Chrome stops producing frames and the
// click hangs until timeout, so the composer is driven with DOM focus/editing instead.
async function focusComposer(composer) {
  await composer.evaluate((el) => {
    el.scrollIntoView({ block: 'nearest' });
    el.focus();
    if (el.isContentEditable) {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  });
}

async function readComposerText(composer) {
  return composer.evaluate((el) => {
    const text = el.tagName === 'TEXTAREA' ? el.value : el.innerText;
    return (text || '').trim();
  }).catch(() => '');
}

async function clearComposer(composer) {
  for (let round = 0; round < 5; round += 1) {
    const removed = await composer.evaluate((el) => {
      const form = el.closest('form') || el.parentElement?.parentElement || document;
      const removeRe = /(제거|삭제)$|^(Remove|Delete)\b/i;
      const btns = Array.from(form.querySelectorAll('button[aria-label]'))
        .filter((b) => removeRe.test((b.getAttribute('aria-label') || '').trim()));
      btns.forEach((b) => b.click());
      return btns.length;
    }).catch(() => 0);
    if (!removed) break;
    await sleep(500);
  }

  if ((await readComposerText(composer)).length > 0) {
    await focusComposer(composer).catch(() => {});
    await composer.evaluate((el) => {
      if (el.tagName === 'TEXTAREA') {
        el.value = '';
        el.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      document.execCommand('selectAll');
      document.execCommand('delete');
    }).catch(() => {});
  }
}

async function pasteImageIntoComposer(composer, refPath) {
  const base64 = fs.readFileSync(refPath).toString('base64');
  const fileName = path.basename(refPath);
  await focusComposer(composer);
  await composer.evaluate((el, { b64, name }) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const file = new File([bytes], name, { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const evt = new ClipboardEvent('paste', {
      bubbles: true,
      cancelable: true,
      clipboardData: dt,
    });
    el.dispatchEvent(evt);
  }, { b64: base64, name: fileName });
}

async function dropImageOntoComposer(composer, refPath) {
  const base64 = fs.readFileSync(refPath).toString('base64');
  const fileName = path.basename(refPath);
  await composer.evaluate((el, { b64, name }) => {
    const target = el.closest('form') || el;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const file = new File([bytes], name, { type: 'image/png' });
    const dt = new DataTransfer();
    dt.items.add(file);
    for (const type of ['dragenter', 'dragover', 'drop']) {
      target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    }
  }, { b64: base64, name: fileName });
}

async function attachReferenceImages(page, composer, imagePaths) {
  if (imagePaths.length > 1) {
    const clearAttachments = async () => {
      await clearComposer(composer);
      if (await countAttachmentsInComposer(composer, true)) {
        throw new Error('기존 첨부가 입력창에 남아 있어 전송을 중단했습니다.');
      }
    };
    await clearAttachments();
    const formInputs = page.locator('form input[type="file"]');
    const formCount = await formInputs.count();
    for (let i = 0; i < formCount; i += 1) {
      const accept = (await formInputs.nth(i).getAttribute('accept').catch(() => '')) || '';
      if (accept.includes('audio')) continue;
      await formInputs.nth(i).setInputFiles(imagePaths).catch(() => {});
      if (await waitForAttachmentCount(composer, imagePaths.length, 5000, true)) return;
      await clearAttachments();
    }

    const attachBtn = await findVisibleLocator(page, ATTACH_BUTTON_SELECTORS, 2500);
    if (attachBtn) {
      const chooserPromise = page.waitForEvent('filechooser', { timeout: 6000 }).catch(() => null);
      await attachBtn.click({ timeout: 3000 }).catch(() => attachBtn.evaluate((b) => b.click()).catch(() => {}));
      const chooser = await chooserPromise;
      if (chooser) {
        await chooser.setFiles(imagePaths).catch(() => {});
        if (await waitForAttachmentCount(composer, imagePaths.length, 5000, true)) return;
        await clearAttachments();
      }
    }

    for (let i = 0; i < imagePaths.length; i += 1) {
      await pasteImageIntoComposer(composer, imagePaths[i]).catch(() => {});
      if (!(await waitForAttachmentCount(composer, i + 1, 5000, true))) {
        await clearComposer(composer);
        throw new Error(`이미지 ${i + 1}/${imagePaths.length}개를 붙여넣은 뒤 첨부 개수가 확인되지 않아 전송을 중단했습니다.`);
      }
    }
    return;
  }

  const refPath = imagePaths[0];
  // 1) Synthetic clipboard paste onto the composer (same path as Cmd+V).
  await pasteImageIntoComposer(composer, refPath).catch(() => {});
  if (await waitForAttachmentPreview(composer, 4000)) {
    return;
  }

  // 2) File input inside the composer form (or page fallback).
  const formInputs = page.locator('form input[type="file"]');
  const formCount = await formInputs.count();
  for (let i = 0; i < formCount; i += 1) {
    const accept = (await formInputs.nth(i).getAttribute('accept').catch(() => '')) || '';
    if (accept.includes('audio')) continue;
    await formInputs.nth(i).setInputFiles(refPath).catch(() => {});
    if (await waitForAttachmentPreview(composer, 4000)) {
      return;
    }
  }

  // 3) Synthetic drag-and-drop onto the composer form.
  await dropImageOntoComposer(composer, refPath).catch(() => {});
  if (await waitForAttachmentPreview(composer, 4000)) {
    return;
  }

  // 4) Click attach button and handle filechooser.
  const attachBtn = await findVisibleLocator(page, ATTACH_BUTTON_SELECTORS, 2500);
  if (attachBtn) {
    const chooserPromise = page.waitForEvent('filechooser', { timeout: 6000 }).catch(() => null);
    await attachBtn.click({ timeout: 3000 }).catch(() => attachBtn.evaluate((b) => b.click()).catch(() => {}));
    const chooser = await chooserPromise;
    if (chooser) {
      await chooser.setFiles(refPath);
      if (await waitForAttachmentPreview(composer, 5000)) {
        return;
      }
    }
  }

  throw new Error('레퍼런스 이미지 첨부가 확인되지 않아 전송을 중단했습니다.');
}

async function fillPrompt(page, composer, promptText) {
  const minLen = Math.min(20, promptText.trim().length);
  const filled = async () => (await readComposerText(composer)).length >= minLen;

  await focusComposer(composer);
  await composer.fill(promptText, { timeout: 5000 }).catch(() => {});
  if (await filled()) return;

  // Fallback for ProseMirror editors that ignore direct fill().
  await focusComposer(composer);
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.insertText(promptText);
  if (await filled()) return;

  await composer.evaluate((el, text) => {
    el.focus();
    document.execCommand('selectAll');
    document.execCommand('insertText', false, text);
  }, promptText).catch(() => {});
  if (await filled()) return;

  throw new Error('프롬프트를 입력창에 넣지 못했습니다.');
}

async function findEnabledSendButton(page) {
  for (const selector of SEND_BUTTON_SELECTORS) {
    const btn = page.locator(selector).first();
    if (await btn.isVisible().catch(() => false)) {
      if (!(await btn.isDisabled().catch(() => true))) return btn;
    }
  }
  return null;
}

async function countUserAttachmentTurns(page) {
  return page.evaluate(() => document.querySelectorAll('img[alt="사용자 첨부 파일"]').length).catch(() => 0);
}

async function waitAndClickSend(page, composer, timeoutMs = 30000) {
  const sentBefore = await countUserAttachmentTurns(page);
  const isSent = async () => {
    if ((await readComposerText(composer)).length === 0) return true;
    return (await countUserAttachmentTurns(page)) > sentBefore;
  };

  const deadline = Date.now() + timeoutMs;
  let attempts = 0;
  while (Date.now() < deadline) {
    const btn = await findEnabledSendButton(page);
    if (btn) {
      attempts += 1;
      // Same rAF stability problem as the composer: fall back to a DOM click if the Playwright click stalls.
      await btn.click({ timeout: 3000 }).catch(() => btn.evaluate((b) => b.click()).catch(() => {}));
      const confirmDeadline = Date.now() + 8000;
      while (Date.now() < confirmDeadline) {
        if (await isSent()) return;
        await sleep(400);
      }
      if (attempts >= 3) break;
    }
    await sleep(400);
  }
  if (await isSent()) return;
  throw new Error('전송 버튼이 활성화되지 않았거나 전송이 확인되지 않았습니다 (레퍼런스 업로드가 완료되지 않았을 수 있습니다).');
}

async function snapshotAssistantState(page, promptText = '') {
  return page.evaluate((promptHead) => {
    const legacyTurns = document.querySelectorAll('[data-message-author-role="assistant"]');
    const turnKeys = Array.from(document.querySelectorAll('[data-turn-key]'))
      .map((el) => el.getAttribute('data-turn-key'));
    const imgSrcs = new Set();
    for (const img of document.querySelectorAll('img')) {
      const src = img.currentSrc || img.src || '';
      if (src) imgSrcs.add(src);
    }
    return {
      turnCount: legacyTurns.length,
      turnKeys,
      imgSrcs: Array.from(imgSrcs),
      promptHead,
    };
  }, promptText.trim().split('\n')[0].trim().slice(0, 40));
}

async function inspectLatestAssistantTurn(page, baseline, itemId = '') {
  const isStreaming = Boolean(await findVisibleLocator(page, STOP_BUTTON_SELECTORS, 250));

  const info = await page.evaluate(({ base, id }) => {
    const baseSrcSet = new Set(base.imgSrcs);
    const baseKeySet = new Set(base.turnKeys || []);

    // Turns live in virtualized [data-turn-key] wrappers (no [data-message-author-role] anymore).
    // Re-mounted old turns get fresh blob: URLs, so a src baseline alone is not enough.
    const keyedTurns = Array.from(document.querySelectorAll('[data-turn-key]'));
    const newTurns = keyedTurns.filter((t) => !baseKeySet.has(t.getAttribute('data-turn-key')));
    const legacyTurns = Array.from(document.querySelectorAll('[data-message-author-role="assistant"]'));
    const hasNewTurn = newTurns.length > 0 || legacyTurns.length > base.turnCount;

    let text = '';
    for (const t of newTurns.slice().reverse()) {
      const s = (t.innerText || '').trim();
      if (!s) continue;
      if (base.promptHead && s.includes(base.promptHead)) continue;
      text = s;
      break;
    }
    if (!text && legacyTurns.length > base.turnCount) {
      text = (legacyTurns[legacyTurns.length - 1].innerText || '').trim();
    }

    const userAttachments = document.querySelectorAll('img[alt="사용자 첨부 파일"]');
    const anchor = userAttachments.length > 0 ? userAttachments[userAttachments.length - 1] : null;

    // ChatGPT can mount multiple <main> containers and renders generated images without
    // [data-message-author-role] wrappers, so scan all document images and filter by alt text.
    const generatedRe = /생성된 이미지|generated image/i;
    const userAttachmentRe = /사용자 첨부|uploaded image|user attachment/i;
    const busyStateRe = /stream|pending|progress|generat|running|loading|queued/i;
    const images = [];

    for (const img of document.querySelectorAll('img')) {
      if (img.closest('[data-message-author-role="user"], form, nav, aside, header')) continue;
      const src = img.currentSrc || img.src || '';
      if (!src || baseSrcSet.has(src)) continue;
      const turn = img.closest('[data-turn-key]');
      if (turn && baseKeySet.has(turn.getAttribute('data-turn-key'))) continue;
      if (anchor && !(anchor.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
      if (src.startsWith('data:image/svg')) continue;
      const alt = (img.alt || '').trim();
      if (userAttachmentRe.test(alt)) continue;
      if (id && alt.toLowerCase().includes(id.toLowerCase())) continue;

      const style = window.getComputedStyle(img);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
      const w = img.naturalWidth || 0;
      const h = img.naturalHeight || 0;
      if (!img.complete || w < 256 || h < 256) continue;

      if (generatedRe.test(alt)) {
        const stateEl = img.closest('[data-talvt-turn-state]');
        const turnState = stateEl ? stateEl.getAttribute('data-talvt-turn-state') || '' : '';
        images.push({ src, alt, width: w, height: h, turnState, busy: busyStateRe.test(turnState) });
      }
    }

    return { hasNewTurn, images, text };
  }, { base: baseline, id: itemId });

  const errorMatch = RATE_LIMIT_PATTERNS.find((re) => re.test(info.text));
  return {
    isStreaming: isStreaming || info.images.some((img) => img.busy),
    hasNewTurn: info.hasNewTurn,
    images: info.images,
    text: info.text,
    errorText: errorMatch ? info.text.slice(0, 200) : '',
  };
}

async function downloadLatestGeneratedImage(page, imgInfo, outputPath, useDownloadButton = true) {
  if (useDownloadButton) {
    const latestTurn = page.locator('[data-message-author-role="assistant"]').last();

    const targetImg = latestTurn.locator(`img[src="${imgInfo.src.replace(/"/g, '\\"')}"]`).first();
    if (await targetImg.isVisible().catch(() => false)) {
      await targetImg.hover().catch(() => {});
      await sleep(300);
    }

    const downloadBtn = latestTurn.locator(
      'button[aria-label*="Download"], button[aria-label*="다운로드"], a[download]'
    ).last();

    if (await downloadBtn.isVisible().catch(() => false)) {
      try {
        const [download] = await Promise.all([
          page.waitForEvent('download', { timeout: 15000 }),
          downloadBtn.click(),
        ]);
        const downloadedPath = await download.path();
        if (downloadedPath && fs.existsSync(downloadedPath)) {
          const buf = fs.readFileSync(downloadedPath);
          if (buf.length >= 1024) {
            return writeNormalizedPng(buf, outputPath);
          }
        }
      } catch {
        // Fall through to direct browser-context fetch.
      }
    }
  }

  // Fallback: fetch the generated image bytes from inside the authenticated page context.
  const base64 = await page.evaluate(async (src) => {
    const res = await fetch(src, { credentials: 'include' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = String(reader.result || '');
        const comma = dataUrl.indexOf(',');
        if (comma < 0) return reject(new Error('Invalid DataURL'));
        resolve(dataUrl.slice(comma + 1));
      };
      reader.onerror = () => reject(new Error('FileReader failed'));
      reader.readAsDataURL(blob);
    });
  }, imgInfo.src);

  const buf = Buffer.from(base64, 'base64');
  if (buf.length < 1024) {
    throw new Error(`다운로드한 이미지 크기가 너무 작습니다 (${buf.length} bytes).`);
  }
  return writeNormalizedPng(buf, outputPath);
}

async function waitForGeneratedImage(page, baseline, timeoutSec, itemId = '') {
  const deadline = Date.now() + timeoutSec * 1000;
  let stablePolls = 0;
  let lastImg = null;
  let polls = 0;

  while (Date.now() < deadline) {
    polls += 1;
    const state = await inspectLatestAssistantTurn(page, baseline, itemId);

    if (state.errorText && !state.isStreaming && state.images.length === 0) {
      return { status: 'error', message: state.errorText };
    }

    if (state.images.length > 0) {
      const candidate = state.images[state.images.length - 1];
      if (!state.isStreaming) {
        if (lastImg && lastImg.src === candidate.src) {
          stablePolls += 1;
        } else {
          lastImg = candidate;
          stablePolls = 1;
        }
        // Wait two consecutive non-streaming polls so we don't grab an intermediate progressive render.
        if (stablePolls >= 2) {
          return { status: 'ok', image: candidate };
        }
      } else {
        lastImg = candidate;
        stablePolls = 0;
      }
    }

    if (polls % 15 === 0) {
      const turnState = state.images.length > 0 ? state.images[state.images.length - 1].turnState || '-' : '-';
      console.log(`   [상태] streaming=${state.isStreaming}, 감지된 새 이미지=${state.images.length}개, turn=${turnState}`);
    }

    await sleep(2000);
  }

  if (lastImg) {
    return { status: 'ok', image: lastImg };
  }
  return { status: 'timeout', message: `${timeoutSec}초 내에 생성된 이미지를 찾지 못했습니다.` };
}

async function openBrowser(opts) {
  let playwright;
  try {
    playwright = require('playwright-core');
  } catch {
    throw new Error(
      'playwright-core가 설치되어 있지 않습니다.\n먼저 `npm install --prefix tools/effect-images` 를 실행해 주세요.'
    );
  }

  const { chromium } = playwright;

  if (opts.cdpUrl) {
    // Chrome 158+ rejects Browser.setDownloadBehavior on external CDP contexts; noDefaults skips it.
    const browser = await chromium.connectOverCDP(opts.cdpUrl, { noDefaults: true });
    const context = browser.contexts()[0] || (await browser.newContext({ acceptDownloads: true }));
    const pages = context.pages();
    const page = pages.find((p) => p.url().startsWith('https://chatgpt.com')) || pages[0] || (await context.newPage());
    page.setDefaultTimeout(15000);
    await page.bringToFront().catch(() => {});
    return {
      page,
      close: async () => {
        await browser.close().catch(() => {});
      },
    };
  }

  fs.mkdirSync(opts.profileDir, { recursive: true });
  const launchOpts = {
    headless: false,
    viewport: null,
    acceptDownloads: true,
    chromiumSandbox: true,
  };
  if (opts.executablePath) {
    launchOpts.executablePath = opts.executablePath;
  } else {
    launchOpts.channel = 'chrome';
  }

  const context = await chromium.launchPersistentContext(opts.profileDir, launchOpts);
  const page = context.pages()[0] || (await context.newPage());
  return {
    page,
    close: async () => {
      await context.close().catch(() => {});
    },
  };
}

async function restartInNewChat(page, opts) {
  // Reload first so a stuck generation is dropped, then open a fresh chat (or the --url project).
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  await page.goto(opts.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await ensureReadyForPrompt(page, opts.url);
}

async function runItem(page, entry, opts) {
  const { item, promptPath, refPath, outputPath } = entry;
  const promptText = fs.readFileSync(promptPath, 'utf8').trim();

  if (opts.newChat) {
    await page.goto(opts.url, { waitUntil: 'domcontentloaded' });
  }

  const composer = await ensureReadyForPrompt(page, opts.url);
  // A failed or retried item can leave its attachment and text in the composer.
  await clearComposer(composer);
  const baseline = await snapshotAssistantState(page, promptText);

  await attachReferenceImages(page, composer, [refPath, ...(entry.animationPath ? [entry.animationPath] : [])]);
  await sleep(1000);
  await fillPrompt(page, composer, promptText);
  if (entry.animationPath && !(await waitForAttachmentCount(composer, 2, 5000, true))) {
    await clearComposer(composer);
    throw new Error('프롬프트 입력 후 참고 그림과 일러스트 원본 두 장을 확인하지 못해 전송을 중단했습니다.');
  }
  await waitAndClickSend(page, composer, 30000);

  if (opts.sendOnly) {
    return { outcome: 'sent' };
  }

  console.log('   생성 대기 중...');
  const result = await waitForGeneratedImage(page, baseline, opts.timeoutSec, item.id);

  if (result.status === 'timeout' && (entry.autoRestarts || 0) < opts.maxRestarts) {
    entry.autoRestarts = (entry.autoRestarts || 0) + 1;
    console.warn(`   [주의] ${result.message}`);
    console.warn(`   ChatGPT를 새로고침하고 새 채팅에서 다시 시작합니다 (${entry.autoRestarts}/${opts.maxRestarts}).`);
    await restartInNewChat(page, opts);
    return { outcome: 'retry' };
  }

  if (result.status !== 'ok') {
    console.warn(`   [주의] ${result.message}`);
    const ans = await askTerminal(
      `   브라우저에서 직접 확인 후 선택하세요 [r: 재시도 / d: 수동 저장 완료로 계속 / s: 건너뛰기 / q: 종료]: `
    );
    const key = ans.toLowerCase();
    if (key === 'q') throw new Error('USER_ABORT');
    if (key === 'r') return { outcome: 'retry' };
    if (key === 'd' && fs.existsSync(outputPath)) {
      return { outcome: 'saved', info: { bytes: fs.statSync(outputPath).size, format: 'manual', converted: false } };
    }
    return { outcome: 'skipped' };
  }

  let image = result.image;
  for (let attempt = 1; ; attempt += 1) {
    try {
      const saved = await downloadLatestGeneratedImage(page, image, outputPath, !opts.cdpUrl);
      return { outcome: 'saved', info: saved, image };
    } catch (err) {
      // Virtualized re-renders revoke blob: URLs; re-detect the image and fetch its new src.
      if (attempt >= 3) throw err;
      console.warn(`   [재시도] 이미지 저장 실패 (${err.message}), 다시 찾는 중...`);
      await sleep(1500);
      const state = await inspectLatestAssistantTurn(page, baseline, item.id);
      if (state.images.length > 0) image = state.images[state.images.length - 1];
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const manifest = loadManifest();
  const { selected, skippedExisting } = selectTargets(manifest, opts);

  console.log(`대상 항목: ${selected.length}개 (이미 sources에 있어 건너뜀: ${skippedExisting.length}개)`);
  for (let i = 0; i < selected.length; i += 1) {
    const { item } = selected[i];
    const size = Array.isArray(item.source_request_size) ? item.source_request_size.join('x') : '?';
    const attachments = selected[i].animationPath ? ` + ${path.relative(REPO_ROOT, selected[i].animationPath)}` : '';
    console.log(`  ${String(i + 1).padStart(2, ' ')}. [${item.priority || '-'}] ${item.id} — ${item.name} (${size})${attachments}`);
  }

  if (selected.length === 0) {
    console.log('처리할 항목이 없습니다.');
    return;
  }

  if (opts.dryRun) {
    console.log('\n(--dry-run 모드이므로 실행하지 않고 종료합니다.)');
    return;
  }

  const session = await openBrowser(opts);
  const summary = { saved: [], sent: [], skipped: [], failed: [] };

  try {
    const onChatGpt = session.page.url().startsWith('https://chatgpt.com');
    if (opts.newChat || opts.urlExplicit || !onChatGpt) {
      await session.page.goto(opts.url, { waitUntil: 'domcontentloaded' });
    }
    await ensureReadyForPrompt(session.page, opts.url);

    for (let i = 0; i < selected.length; i += 1) {
      const entry = selected[i];
      const { item, outputPath } = entry;
      console.log(`\n[${i + 1}/${selected.length}] ${item.id} (${item.name})`);

      let done = false;
      while (!done) {
        try {
          const res = await runItem(session.page, entry, opts);
          if (res.outcome === 'retry') {
            continue;
          }
          if (res.outcome === 'saved') {
            const kb = (res.info.bytes / 1024).toFixed(1);
            const dims = res.image ? ` ${res.image.width}x${res.image.height}` : '';
            const conv = res.info.converted ? ` (${res.info.format}→png)` : '';
            console.log(`   저장 완료: ${path.relative(REPO_ROOT, outputPath)}${dims}, ${kb}KB${conv}`);
            summary.saved.push(item.id);
            if (opts.updateManifest && item.status === '미제작') {
              item.status = '원본 수령';
              saveManifest(manifest);
            }
          } else if (res.outcome === 'sent') {
            console.log('   전송 완료 (--send-only)');
            summary.sent.push(item.id);
          } else {
            console.log('   건너뜀');
            summary.skipped.push(item.id);
          }
          done = true;
        } catch (err) {
          if (err && err.message === 'USER_ABORT') {
            throw err;
          }
          console.error(`   [오류] ${err.message}`);
          const ans = await askTerminal('   선택하세요 [r: 재시도 / s: 건너뛰기 / q: 종료]: ');
          const key = ans.toLowerCase();
          if (key === 'q') throw new Error('USER_ABORT');
          if (key !== 'r') {
            summary.failed.push(item.id);
            done = true;
          }
        }
      }

      if (i + 1 < selected.length && opts.delaySec > 0) {
        console.log(`   다음 항목까지 ${opts.delaySec}초 대기...`);
        await sleep(opts.delaySec * 1000);
      }
    }
  } catch (err) {
    if (err && err.message === 'USER_ABORT') {
      console.log('\n사용자 요청으로 중단했습니다.');
    } else {
      throw err;
    }
  } finally {
    await session.close();
  }

  console.log('\n=== 배치 결과 ===');
  console.log(`저장 완료: ${summary.saved.length}개`);
  if (summary.sent.length > 0) console.log(`전송 완료: ${summary.sent.length}개`);
  console.log(`건너뜀:    ${summary.skipped.length}개`);
  console.log(`실패:      ${summary.failed.length}개`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
