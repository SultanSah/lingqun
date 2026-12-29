// LingQun Web Bridge · Platform Adapters (Gemini / ChatGPT Plus / Doubao / DeepSeek Web)
// Pure, zero-dependency DOM adapters executed via chrome.scripting.executeScript.
// IMPORTANT: pageInspect / pageSubmitPrompt / pagePollResponse MUST remain 100% self-contained
// (no references to outer closures) because chrome.scripting serializes them via .toString().

export const PLATFORMS = {
  gemini: {
    id: 'gemini',
    label: 'Gemini 网页版',
    shortBadge: 'Gem',
    gradient: 'linear-gradient(135deg, #4796FF 0%, #1B5FD4 55%, #6B5CFF 100%)',
    url: 'https://gemini.google.com/app',
    urlMatch: 'https://gemini.google.com/*',
    hostPatterns: ['gemini.google.com'],
    loginHostHints: ['accounts.google.com', 'consent.google.com'],
    inputSelectors: [
      'rich-textarea .ql-editor[contenteditable="true"]',
      'div.ql-editor[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"][aria-label*="prompt" i]',
      'div[contenteditable="true"][aria-label*="输入" i]',
      'div[contenteditable="true"][role="textbox"]'
    ],
    sendSelectors: [
      'button.send-button:not([disabled])',
      'button[aria-label*="Send message" i]:not([disabled])',
      'button[aria-label*="发送" i]:not([disabled])',
      'button[mattooltip*="Send" i]:not([disabled])',
      '.send-button-container button:not([disabled])'
    ],
    stopSelectors: [
      'button[aria-label*="Stop response" i]',
      'button[aria-label*="停止回答" i]',
      'button[aria-label*="停止生成" i]',
      'mat-icon[fonticon="stop"]',
      '.stop-icon'
    ],
    responseSelectors: [
      'model-response .markdown',
      'model-response message-content',
      'message-content .markdown',
      '.model-response-text .markdown',
      '.response-container-content .markdown'
    ],
    submitWithEnter: true
  },

  chatgpt: {
    id: 'chatgpt',
    label: 'ChatGPT Plus',
    shortBadge: 'GPT',
    gradient: 'linear-gradient(135deg, #19C398 0%, #0B8264 100%)',
    url: 'https://chatgpt.com/',
    urlMatch: 'https://chatgpt.com/*',
    hostPatterns: ['chatgpt.com', 'chat.openai.com'],
    loginHostHints: ['auth.openai.com', 'auth0.openai.com', 'login.openai.com'],
    inputSelectors: [
      '#prompt-textarea',
      'div.ProseMirror[contenteditable="true"]',
      'textarea[data-id="root"]',
      'div[contenteditable="true"][id="prompt-textarea"]',
      'div[contenteditable="true"][role="textbox"]'
    ],
    sendSelectors: [
      'button[data-testid="send-button"]:not([disabled])',
      'button[aria-label*="Send prompt" i]:not([disabled])',
      'button[aria-label*="发送" i]:not([disabled])',
      'form button[type="submit"]:not([disabled])'
    ],
    stopSelectors: [
      'button[data-testid="stop-button"]',
      'button[aria-label="Stop streaming"]',
      'button[aria-label="Stop generating"]',
      'button[aria-label*="Stop streaming" i]',
      'button[aria-label*="Stop generating" i]',
      'button[aria-label="停止生成"]',
      'button[aria-label="停止回答"]',
      'button[aria-label="停止流式传输"]'
    ],
    responseSelectors: [
      '[data-message-author-role="assistant"] .markdown',
      'article[data-turn="assistant"] .markdown',
      '[data-message-author-role="assistant"] .prose',
      'article[data-turn="assistant"] .prose',
      '[data-message-author-role="assistant"] .whitespace-pre-wrap',
      '[data-message-author-role="assistant"]',
      'article[data-turn="assistant"]',
      'article[data-testid^="conversation-turn-"] [data-message-author-role="assistant"]',
      'article[data-testid^="conversation-turn-"] .markdown'
    ],
    submitWithEnter: true
  },

  doubao: {
    id: 'doubao',
    label: '豆包网页版',
    shortBadge: '豆包',
    gradient: 'linear-gradient(135deg, #17D1C6 0%, #00949E 100%)',
    url: 'https://www.doubao.com/chat/',
    urlMatch: 'https://www.doubao.com/*',
    hostPatterns: ['www.doubao.com', 'doubao.com'],
    loginHostHints: ['sso.doubao.com', 'passport.doubao.com'],
    inputSelectors: [
      'textarea[data-testid="chat_input_input"]',
      'textarea[placeholder*="发消息"]',
      'textarea[placeholder*="输入"]',
      'div[data-testid="chat_input_input"][contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      'textarea'
    ],
    sendSelectors: [
      'button[data-testid="chat_input_send_button"]:not([disabled])',
      '#flow-end-msg-send:not([disabled])',
      'button[aria-label*="发送"]:not([disabled])'
    ],
    stopSelectors: [
      'button[data-testid="chat_input_stop_button"]',
      '[data-testid="chat_input_stop_button"]',
      'button[aria-label*="停止"]',
      '[class*="stop-btn"]'
    ],
    responseSelectors: [
      '[data-testid="receive_message"] [data-testid="message_text_content"]',
      '[data-testid="receive_message"] .flow-markdown-body',
      '[data-testid="receive_message"] [class*="markdown"]',
      '[data-testid="receive_message"]',
      '[class*="receive-message"] [class*="markdown"]'
    ],
    submitWithEnter: true
  },

  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek 网页版',
    shortBadge: 'DS',
    gradient: 'linear-gradient(135deg, #5B7BFF 0%, #334CE8 100%)',
    url: 'https://chat.deepseek.com/',
    urlMatch: 'https://chat.deepseek.com/*',
    hostPatterns: ['chat.deepseek.com'],
    loginHostHints: ['chat.deepseek.com/sign_in'],
    inputSelectors: [
      'textarea#chat-input',
      'textarea[placeholder*="DeepSeek" i]',
      'textarea[placeholder*="消息"]',
      'textarea'
    ],
    sendSelectors: [
      'div[role="button"][aria-disabled="false"]:has(svg)',
      'button[aria-label*="发送"]:not([disabled])',
      'button[type="submit"]:not([disabled])'
    ],
    stopSelectors: [
      'div[role="button"][aria-label*="停止"]',
      'button[aria-label*="停止"]',
      'button[aria-label*="Stop" i]'
    ],
    responseSelectors: [
      '.ds-markdown--block',
      '.ds-markdown',
      '[class*="assistant"] .markdown-body'
    ],
    submitWithEnter: true
  }
};

export const PLATFORM_ORDER = ['gemini', 'chatgpt', 'doubao', 'deepseek'];

export function buildEffectiveSpec(platformId, overrides = {}) {
  const base = PLATFORMS[platformId];
  if (!base) throw new Error(`Unsupported platform: ${platformId}`);
  const clean = s => (typeof s === 'string' && s.trim() ? [s.trim()] : []);
  return {
    ...base,
    inputSelectors: [...clean(overrides?.inputSelector), ...base.inputSelectors],
    sendSelectors: [...clean(overrides?.sendSelector), ...base.sendSelectors],
    responseSelectors: [...clean(overrides?.responseSelector), ...base.responseSelectors]
  };
}

/**
 * Executed inside the target AI web tab to inspect readiness & login/CAPTCHA state.
 * Never bypasses login or CAPTCHA — strictly reports status so the owner can sign in manually.
 */
export function pageInspect(spec) {
  const isVisible = el => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  // Response turns on modern SPAs (e.g. ChatGPT content-visibility:auto or background tabs)
  // can report 0x0 bounding rect while still holding complete DOM text; check computed visibility only.
  const isResponseUsable = el => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    return true;
  };
  const findFirst = selectors => {
    for (const sel of selectors) {
      try {
        const list = document.querySelectorAll(sel);
        for (const el of list) {
          if (isVisible(el)) return { el, selector: sel };
        }
      } catch {}
    }
    return null;
  };
  const extractClean = el => {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(
      'button, nav, svg, style, script, .sr-only, [aria-hidden="true"], [data-testid*="action"], [class*="toolbar"], [class*="copy-btn"], .code-block-decoration'
    ).forEach(n => n.remove());
    clone.querySelectorAll('pre').forEach(pre => {
      const code = pre.querySelector('code');
      const raw = (code ? code.innerText : pre.innerText) || (code ? code.textContent : pre.textContent) || '';
      const langMatch = (code?.className || '').match(/language-([a-z0-9_+-]+)/i);
      const lang = langMatch ? langMatch[1] : '';
      const fence = document.createTextNode(`\n\`\`\`${lang}\n${raw.replace(/\n$/, '')}\n\`\`\`\n`);
      pre.replaceWith(fence);
    });
    const text = (clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
    return text;
  };
  const readMessageId = el => {
    const carrier = el.closest('[data-message-id], [data-turn-id], article[data-testid], model-response[id]');
    if (!carrier) return '';
    return carrier.getAttribute('data-message-id')
      || carrier.getAttribute('data-turn-id')
      || carrier.getAttribute('data-testid')
      || carrier.getAttribute('id')
      || '';
  };
  const readLatestResponse = selectors => {
    let fallback = { responseCount: 0, lastText: '', lastMessageId: '', matchedSelector: '' };
    for (const sel of selectors) {
      try {
        const nodes = [...document.querySelectorAll(sel)].filter(isResponseUsable);
        if (!nodes.length) continue;
        // Scan backwards to skip trailing empty streaming/placeholder nodes.
        for (let i = nodes.length - 1; i >= 0; i--) {
          const text = extractClean(nodes[i]);
          if (text) {
            return {
              responseCount: nodes.length,
              lastText: text,
              lastMessageId: readMessageId(nodes[i]),
              matchedSelector: sel
            };
          }
        }
        if (!fallback.responseCount) {
          fallback = {
            responseCount: nodes.length,
            lastText: '',
            lastMessageId: readMessageId(nodes[nodes.length - 1]),
            matchedSelector: sel
          };
        }
      } catch {}
    }
    return fallback;
  };

  const href = location.href;
  const host = location.hostname.toLowerCase();
  const captchaFrame = document.querySelector(
    'iframe[src*="challenges.cloudflare.com"], iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], #cf-challenge-running, .cf-turnstile'
  );
  if (captchaFrame && isVisible(captchaFrame)) {
    return { ready: false, needsHuman: true, reason: 'captcha', detail: '检测到人机校验 / Turnstile 验证', url: href };
  }
  const loginRedirect = (spec.loginHostHints || []).some(h => href.toLowerCase().includes(h.toLowerCase()))
    || /\/(?:sign_in|signin|login|auth\/login)/i.test(location.pathname);
  if (loginRedirect) {
    return { ready: false, needsHuman: true, reason: 'login', detail: '页面已跳转到登录页，请先手动登录', url: href };
  }

  const input = findFirst(spec.inputSelectors);
  if (!input) {
    const loginBtn = document.querySelector('[data-testid="login-button"], a[href*="accounts.google.com/ServiceLogin"]');
    return {
      ready: false,
      needsHuman: Boolean(loginBtn && isVisible(loginBtn)),
      reason: loginBtn && isVisible(loginBtn) ? 'login' : 'no_input',
      detail: loginBtn && isVisible(loginBtn) ? '页面未登录，请先在浏览器手动登录' : '未找到聊天输入框（页面可能仍在加载或已改版）',
      url: href,
      host
    };
  }

  const latest = readLatestResponse(spec.responseSelectors);
  const stopBtn = findFirst(spec.stopSelectors);
  return {
    ready: true,
    needsHuman: false,
    reason: 'ok',
    inputSelector: input.selector,
    responseCount: latest.responseCount,
    lastText: latest.lastText,
    lastMessageId: latest.lastMessageId,
    matchedSelector: latest.matchedSelector,
    generating: Boolean(stopBtn),
    stopSelector: stopBtn?.selector || '',
    url: href
  };
}

/**
 * Executed inside the target AI web tab to insert prompt text and trigger submission.
 */
export async function pageSubmitPrompt(spec, promptText) {
  const isVisible = el => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const findFirst = selectors => {
    for (const sel of selectors) {
      try {
        const list = document.querySelectorAll(sel);
        for (const el of list) {
          if (isVisible(el)) return { el, selector: sel };
        }
      } catch {}
    }
    return null;
  };
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const captchaFrame = document.querySelector(
    'iframe[src*="challenges.cloudflare.com"], iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], #cf-challenge-running'
  );
  if (captchaFrame && isVisible(captchaFrame)) {
    return { ok: false, needsHuman: true, reason: 'captcha', error: '检测到人机校验，请手动完成验证' };
  }
  const loginRedirect = (spec.loginHostHints || []).some(h => location.href.toLowerCase().includes(h.toLowerCase()))
    || /\/(?:sign_in|signin|login|auth\/login)/i.test(location.pathname);
  if (loginRedirect) {
    return { ok: false, needsHuman: true, reason: 'login', error: '账号未登录，请手动登录' };
  }

  const found = findFirst(spec.inputSelectors);
  if (!found) {
    return { ok: false, needsHuman: false, reason: 'no_input', error: '未找到网页聊天输入框' };
  }

  const input = found.el;
  input.focus();
  await sleep(60);

  if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
    const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (setter) setter.call(input, promptText);
    else input.value = promptText;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: promptText }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  } else {
    // ContentEditable (ProseMirror / Quill / Slate / Angular)
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(input);
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand('delete', false);
      const inserted = document.execCommand('insertText', false, promptText);
      if (!inserted || !String(input.textContent || '').trim()) {
        input.textContent = promptText;
        input.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: promptText }));
      }
    } catch {
      input.textContent = promptText;
      input.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: promptText }));
    }
  }

  await sleep(220);

  // Try explicit send button first
  const sendBtn = findFirst(spec.sendSelectors);
  if (sendBtn && !sendBtn.el.disabled && sendBtn.el.getAttribute('aria-disabled') !== 'true') {
    sendBtn.el.click();
    return { ok: true, method: 'button', selector: sendBtn.selector };
  }

  // Fallback: press Enter cleanly
  if (spec.submitWithEnter !== false) {
    const keyOpts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
    input.dispatchEvent(new KeyboardEvent('keydown', keyOpts));
    input.dispatchEvent(new KeyboardEvent('keypress', keyOpts));
    input.dispatchEvent(new KeyboardEvent('keyup', keyOpts));
    await sleep(180);
    // Retry send button if pressing Enter enabled it
    const retryBtn = findFirst(spec.sendSelectors);
    if (retryBtn && !retryBtn.el.disabled && retryBtn.el.getAttribute('aria-disabled') !== 'true') {
      const currentVal = (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') ? input.value : input.textContent;
      if (String(currentVal || '').trim().length > 0) {
        retryBtn.el.click();
      }
    }
    return { ok: true, method: 'enter' };
  }

  return { ok: false, needsHuman: false, reason: 'no_send', error: '已填入文本但未找到可点击的发送按钮' };
}

/**
 * Executed inside the target AI web tab on each poll tick to extract the latest assistant reply.
 */
export function pagePollResponse(spec) {
  const isVisible = el => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const isResponseUsable = el => {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    return true;
  };
  const findFirst = selectors => {
    for (const sel of selectors) {
      try {
        const list = document.querySelectorAll(sel);
        for (const el of list) {
          if (isVisible(el)) return { el, selector: sel };
        }
      } catch {}
    }
    return null;
  };
  const extractClean = el => {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(
      'button, nav, svg, style, script, .sr-only, [aria-hidden="true"], [data-testid*="action"], [class*="toolbar"], [class*="copy-btn"], .code-block-decoration'
    ).forEach(n => n.remove());
    clone.querySelectorAll('pre').forEach(pre => {
      const code = pre.querySelector('code');
      const raw = (code ? code.innerText : pre.innerText) || (code ? code.textContent : pre.textContent) || '';
      const langMatch = (code?.className || '').match(/language-([a-z0-9_+-]+)/i);
      const lang = langMatch ? langMatch[1] : '';
      const fence = document.createTextNode(`\n\`\`\`${lang}\n${raw.replace(/\n$/, '')}\n\`\`\`\n`);
      pre.replaceWith(fence);
    });
    return (clone.innerText || clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  };
  const readMessageId = el => {
    const carrier = el.closest('[data-message-id], [data-turn-id], article[data-testid], model-response[id]');
    if (!carrier) return '';
    return carrier.getAttribute('data-message-id')
      || carrier.getAttribute('data-turn-id')
      || carrier.getAttribute('data-testid')
      || carrier.getAttribute('id')
      || '';
  };

  const captchaFrame = document.querySelector(
    'iframe[src*="challenges.cloudflare.com"], iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], #cf-challenge-running'
  );
  if (captchaFrame && isVisible(captchaFrame)) {
    return { needsHuman: true, reason: 'captcha', generating: false, responseCount: 0, lastText: '', lastMessageId: '', matchedSelector: '', url: location.href };
  }
  const loginRedirect = (spec.loginHostHints || []).some(h => location.href.toLowerCase().includes(h.toLowerCase()))
    || /\/(?:sign_in|signin|login|auth\/login)/i.test(location.pathname);
  if (loginRedirect) {
    return { needsHuman: true, reason: 'login', generating: false, responseCount: 0, lastText: '', lastMessageId: '', matchedSelector: '', url: location.href };
  }

  const stopBtn = findFirst(spec.stopSelectors);
  const generating = Boolean(stopBtn);
  let responseCount = 0;
  let lastText = '';
  let lastMessageId = '';
  let matchedSelector = '';

  for (const sel of spec.responseSelectors) {
    try {
      const nodes = [...document.querySelectorAll(sel)].filter(isResponseUsable);
      if (!nodes.length) continue;
      for (let i = nodes.length - 1; i >= 0; i--) {
        const text = extractClean(nodes[i]);
        if (text) {
          responseCount = nodes.length;
          lastText = text;
          lastMessageId = readMessageId(nodes[i]);
          matchedSelector = sel;
          break;
        }
      }
      if (lastText) break;
      if (!responseCount) {
        responseCount = nodes.length;
        lastMessageId = readMessageId(nodes[nodes.length - 1]);
        matchedSelector = sel;
      }
    } catch {}
  }

  return {
    needsHuman: false,
    generating,
    stopSelector: stopBtn?.selector || '',
    responseCount,
    lastText,
    lastMessageId,
    matchedSelector,
    url: location.href
  };
}
