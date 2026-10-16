# Реестр юрисдикций

Источник истины в коде: `JURISDICTIONS` и `marketState()` в `js/compliance.js`. Таблица ниже — копия на момент написания.

| Код | Рынок | review_status | implementation_status | verified_at | Официальный источник | Открытые вопросы |
|---|---|---|---|---|---|---|
| EU | ЕС и ЕЭЗ | not_reviewed | disabled_pending_review | — | commission.europa.eu (защита данных) | GDPR применимость, требования к цифровому контенту, профессиональные нормы |
| UA | Украина | not_reviewed | disabled_pending_review | — | zakon.rada.gov.ua | закон о защите персональных данных, медицинская тайна, защита прав потребителей, профессиональный статус |
| US | США | not_reviewed | disabled_pending_review | — | ftc.gov (health privacy) | FTC Act, Health Breach Notification Rule, штаты, HIPAA — только если применимо |
| GB | Великобритания | not_reviewed | disabled_pending_review | — | ico.org.uk | UK GDPR, DPA 2018, электронный маркетинг |
| CA | Канада | not_reviewed | disabled_pending_review | — | priv.gc.ca | не проверено |
| AU | Австралия | not_reviewed | disabled_pending_review | — | oaic.gov.au | не проверено |
| CH | Швейцария | not_reviewed | disabled_pending_review | — | edoeb.admin.ch | не проверено |
| BR | Бразилия | not_reviewed | disabled_pending_review | — | gov.br/anpd | не проверено |

Статус `implemented` не ставится ни одной юрисдикции: ни шаблонов документов, ни проверки нет.

Официальные источники в этой сессии не открывались. Ссылки взяты из технического задания. Перед использованием откройте каждую и зафиксируйте дату проверки.
