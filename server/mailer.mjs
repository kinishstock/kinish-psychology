// Почта для восстановления пароля. Провайдер подключается через HTTPS API: MAIL_API_URL и MAIL_API_KEY из окружения.
// Адаптер под конкретного провайдера выбирается владельцем проекта (см. docs/deploy.md). Без настроек письма не уходят.
export function createMailer(config, fetchImpl = fetch) {
  const url = config.mailApiUrl || '';
  const off = { configured: false, send: async () => { throw new Error('mail_not_configured'); } };
  if (!url || !config.mailApiKey) return off;
  if (!url.startsWith('https://')) throw new Error('mail_api_url_must_be_https');
  if (!config.mailFrom) return off;
  return {
    configured: true,
    send: async ({ to, subject, text }) => {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.mailApiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: config.mailFrom, to, subject, text }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error(`mail_http_${response.status}`);
    },
  };
}
