// ИИ-ассистент на сайте (демо). Всегда представляется ИИ. Голос — синтетический, не голос специалиста.
// Сначала контакты, затем текст или голос (микрофон только по нажатию), затем проверка записи.
// Сохраняется только в демо-CRM в браузере после подтверждения человеком. Звонков и писем не отправляет.
import { t, getLang } from './i18n/index.js';
import { esc, urgentHtml } from './ui.js';
import { buildIntakePayload, sendIntake } from './intake-client.js';
import { detectCrisis, validateContact, buildContact, extractPoints, voiceLocale } from './assistant-flow.js';

const PHONE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z"/></svg>';
const MIC_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-2.1A7 7 0 0 0 19 12z"/></svg>';

let dialog = null;
let recognizer = null;
let state = freshState();

function freshState() {
  return { step: 'contact', name: '', phone: '', email: '', consent: false, errors: {}, text: '', recording: false, voiceError: '', speak: false };
}

export function assistantButtonHtml() {
  return `<button class="assistant-open" type="button" data-assistant-open aria-haspopup="dialog" aria-label="${esc(t('assistant.open'))}" title="${esc(t('assistant.open'))}">${PHONE_ICON}</button>`;
}

export function initAssistant() {
  document.addEventListener('click', (event) => {
    if (event.target.closest?.('[data-assistant-open]')) openAssistant();
  });
}

function openAssistant() {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'assistant';
    dialog.setAttribute('aria-labelledby', 'assistant-title');
    document.body.appendChild(dialog);
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('submit', onSubmit);
    dialog.addEventListener('close', () => {
      stopVoice();
      state = freshState();
    });
  }
  render();
  dialog.showModal();
}

function bubble(text) {
  return `<p class="assistant__msg">${esc(text)}</p>`;
}

function speakText(text) {
  if (!state.speak || !globalThis.speechSynthesis || !globalThis.SpeechSynthesisUtterance) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = document.documentElement.lang || getLang();
  globalThis.speechSynthesis.cancel();
  globalThis.speechSynthesis.speak(utterance);
}

// Название бренда выводим тем же шрифтом, что и шапка сайта.
const brandHtml = (text) => esc(text).replace('Dr. Kinish', '<span class="assistant__brand">Dr. Kinish</span>');

function render() {
  if (!dialog) return;
  const views = { contact: contactView, channel: channelView, text: textView, voice: voiceView, review: reviewView, crisis: crisisView, done: doneView };
  dialog.innerHTML = `
    <div class="assistant__head">
      <h2 id="assistant-title">${brandHtml(t('assistant.title'))}</h2>
      <button type="button" class="btn btn--small" data-assistant-close>${esc(t('assistant.close'))}</button>
    </div>
    ${views[state.step]()}`;
  dialog.querySelector('[data-focus]')?.focus();
}

function speakToggle() {
  return `<label class="assistant__speak"><input type="checkbox" data-speak ${state.speak ? 'checked' : ''}> ${esc(t('assistant.speak'))}</label>`;
}

function contactView() {
  const err = (key) => (state.errors[key] ? `<p class="field__error">${esc(t(state.errors[key]))}</p>` : '');
  return `${bubble(t('assistant.contactLead'))}
    <form class="form assistant__form" data-form="contact" novalidate>
      <label class="field"><span>${esc(t('assistant.phoneLabel'))}</span>
        <input name="phone" type="tel" autocomplete="tel" placeholder="${esc(t('contacts.phonePlaceholder'))}" value="${esc(state.phone)}" data-focus>${err('phone')}</label>
      <label class="field"><span>${esc(t('assistant.emailLabel'))}</span>
        <input name="email" type="email" autocomplete="email" placeholder="name@gmail.com" value="${esc(state.email)}">${err('email')}</label>
      <label class="field"><span>${esc(t('assistant.nameLabel'))}</span>
        <input name="name" type="text" autocomplete="name" value="${esc(state.name)}"></label>
      <label class="assistant__check"><input type="checkbox" name="consent" ${state.consent ? 'checked' : ''}> ${brandHtml(t('assistant.consent'))}</label>
      ${err('consent')}
      <div class="actions"><button class="btn btn--primary" type="submit">${esc(t('assistant.next'))}</button></div>
    </form>`;
}

function channelView() {
  return `${bubble(t('assistant.channelQ'))}
    <div class="assistant__actions">
      <button class="btn btn--primary" type="button" data-channel="voice" data-focus>${MIC_ICON} ${esc(t('assistant.channel.voice'))}</button>
      <button class="btn" type="button" data-channel="text">${esc(t('assistant.channel.text'))}</button>
    </div>
    <p class="muted">${esc(t('assistant.channelNote'))}</p>
    ${speakToggle()}`;
}

function textView() {
  return `${bubble(t('assistant.textLead'))}
    <form class="form assistant__form" data-form="capture" novalidate>
      <label class="field"><span>${esc(t('assistant.captureLabel'))}</span>
        <textarea name="text" rows="5" maxlength="2000" data-focus>${esc(state.text)}</textarea></label>
      <div class="actions"><button class="btn btn--primary" type="submit">${esc(t('assistant.send'))}</button></div>
    </form>`;
}

function voiceView() {
  const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  const status = state.voiceError
    ? `<p class="field__error">${esc(t(state.voiceError))}</p>`
    : state.recording ? `<p class="assistant__live" role="status">${esc(t('assistant.listening'))}</p>` : '';
  const mic = Rec
    ? `<button class="btn ${state.recording ? '' : 'btn--primary'}" type="button" data-mic>${MIC_ICON} ${esc(t(state.recording ? 'assistant.voiceStop' : 'assistant.voiceStart'))}</button>`
    : `<p class="muted">${esc(t('assistant.voiceUnsupported'))}</p>`;
  return `${bubble(t('assistant.voiceLead'))}
    <p class="muted">${esc(t('assistant.voicePrivacy'))}</p>
    <div class="assistant__actions">${mic}</div>${status}
    <form class="form assistant__form" data-form="capture" novalidate>
      <label class="field"><span>${esc(t('assistant.captureLabel'))}</span>
        <textarea name="text" rows="4" maxlength="2000">${esc(state.text)}</textarea></label>
      <div class="actions"><button class="btn" type="submit">${esc(t('assistant.send'))}</button></div>
    </form>
    ${speakToggle()}`;
}

function reviewView() {
  const points = extractPoints(state.text);
  const list = (items) => (items.length ? `<ul>${items.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : `<p class="muted">${esc(t('assistant.reviewNone'))}</p>`);
  return `${bubble(t('assistant.reviewLead'))}
    <form id="assistant-save-form" class="form assistant__form" data-form="save" novalidate>
      <label class="field"><span>${esc(t('assistant.captureLabel'))}</span>
        <textarea name="text" rows="5" maxlength="2000">${esc(state.text)}</textarea></label>
    </form>
    <h3 class="assistant__h">${esc(t('assistant.reviewThoughts'))}</h3>${list(points.thoughts)}
    <h3 class="assistant__h">${esc(t('assistant.reviewTasks'))}</h3>${list(points.tasks)}
    ${state.saveError ? `<p class="field__error" role="alert">${esc(t('assistant.saveFailed'))}</p>` : ''}
    <div class="assistant__actions">
      <button class="btn btn--primary" type="submit" form="assistant-save-form" data-save>${esc(t('assistant.save'))}</button>
      <button class="btn" type="button" data-restart>${esc(t('assistant.restart'))}</button>
    </div>
    <p class="muted">${esc(t('assistant.demoNote'))}</p>`;
}

function crisisView() {
  return `${bubble(t('assistant.crisis'))}<p class="notice"><strong>${urgentHtml()}</strong></p>
    <div class="actions"><button class="btn" type="button" data-restart>${esc(t('assistant.restart'))}</button></div>`;
}

function doneView() {
  return `${bubble(t('assistant.saved'))}
    <div class="actions"><button class="btn" type="button" data-restart>${esc(t('assistant.restart'))}</button></div>`;
}

function stopVoice() {
  if (!recognizer) return;
  const rec = recognizer;
  recognizer = null;
  try { rec.abort(); } catch { /* уже остановлен */ }
}

function startVoice() {
  const Rec = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  if (!Rec) return;
  recognizer = new Rec();
  recognizer.lang = voiceLocale(getLang());
  recognizer.continuous = true;
  recognizer.interimResults = true;
  const base = state.text;
  recognizer.onresult = (event) => {
    let spoken = '';
    for (let i = 0; i < event.results.length; i++) spoken += event.results[i][0].transcript;
    state.text = [base, spoken.trim()].filter(Boolean).join(' ');
    const field = dialog.querySelector('[data-form=capture] textarea');
    if (field) field.value = state.text;
  };
  recognizer.onerror = (event) => {
    // Отказ в микрофоне: объясняем и предлагаем писать текстом.
    const denied = event.error === 'not-allowed' || event.error === 'service-not-allowed';
    state = { ...state, voiceError: denied ? 'assistant.voiceDenied' : 'assistant.voiceError' };
  };
  recognizer.onend = () => {
    recognizer = null;
    state = { ...state, recording: false };
    if (dialog?.open) render();
  };
  state = { ...state, recording: true, voiceError: '' };
  render();
  recognizer.start();
}

function onClick(event) {
  const target = event.target;
  if (target.closest('[data-assistant-close]')) return dialog.close();
  if (target.closest('[data-restart]')) {
    stopVoice();
    state = freshState();
    return render();
  }
  if (target.closest('[data-mic]')) {
    if (state.recording) {
      stopVoice();
      state = { ...state, recording: false };
      return render();
    }
    return startVoice();
  }
  const channel = target.closest('[data-channel]')?.dataset.channel;
  if (channel) {
    state = { ...state, step: channel, channel };
    speakText(t(`assistant.${channel === 'voice' ? 'voiceLead' : 'textLead'}`));
    return render();
  }
  if (target.matches?.('[data-speak]')) {
    state = { ...state, speak: target.checked };
  }
}

async function onSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const kind = form.dataset.form;

  if (kind === 'contact') {
    const values = { phone: String(data.get('phone') || ''), email: String(data.get('email') || ''), consent: data.get('consent') === 'on' };
    const name = String(data.get('name') || '');
    if (detectCrisis(name)) return showCrisis();
    const errors = validateContact(values);
    state = { ...state, phone: values.phone, email: values.email, consent: values.consent, name, errors };
    if (Object.keys(errors).length) return render();
    state = { ...state, step: 'channel', errors: {} };
    return render();
  }

  if (kind === 'capture') {
    stopVoice();
    const text = String(data.get('text') || '').trim();
    if (detectCrisis(text)) return showCrisis();
    state = { ...state, text, recording: false, step: 'review' };
    return render();
  }

  if (kind === 'save') {
    const text = String(data.get('text') || '').trim();
    if (detectCrisis(text)) return showCrisis();
    const contact = buildContact({ phone: state.phone, email: state.email, consent: state.consent });
    // В API уходят только контакты и согласие. Текст обращения остаётся в этой вкладке и не отправляется.
    try {
      await sendIntake(buildIntakePayload({
        name: state.name, phone: contact.phone, email: contact.email, channel: state.channel || 'text', consent: contact.consent, language: getLang(),
      }));
    } catch {
      state = { ...state, saveError: true };
      return render();
    }
    state = { ...state, step: 'done', text: '', saveError: false };
    speakText(t('assistant.saved'));
    return render();
  }
}

function showCrisis() {
  stopVoice();
  state = { ...state, step: 'crisis', text: '', recording: false };
  speakText(t('assistant.crisis'));
  render();
}
