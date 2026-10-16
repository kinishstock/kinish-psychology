// English draft. Not yet reviewed by a lawyer. Facts come from js/legal-config.js; missing facts show as [FILL IN: field].
export default {
  privacy: {
    title: "Privacy policy",
    sections: [
      { heading: "1. Who processes your data", paragraphs: [
        "Controller: {operatorName}, {legalForm}, registration: {registration}.",
        "Address: {address}. Contact for data requests: {contactEmail}.",
      ] },
      { heading: "2. What we collect", paragraphs: [
        "Contact request: name (optional), phone or email (one of them is needed to reply), preferred time, chosen contact channel, consent flag and consent text version. The text of your message is not sent or stored.",
        "Account: email, name, phone (optional). Passwords are stored only as a hash.",
        "Course progress and exercise results. Exercise answers are stored encrypted.",
        "Consultation bookings: date and time, service, booking status.",
        "Orders and access to materials: order details, status, date of access. We do not receive card data: payment processing is not connected yet.",
        "Specialist notes about a client: stored encrypted and visible only to the specialist.",
        "Administrator action log: who opened or changed a record and when. Note text and contact details are not written to the log.",
        "Technical data: IP address in request logs (to prevent password guessing and spam) and the session cookie.",
      ] },
      { heading: "3. Purposes", paragraphs: [
        "Reply to a request and arrange a consultation. Create an account and give access to materials. Keep booking and order records. Protect the service from abuse. Handle your data requests.",
        "Marketing messages are sent only with your separate consent. The box is not pre-ticked.",
      ] },
      { heading: "4. Legal bases", paragraphs: [
        "[DECISION: legal basis for each purpose (consent, contract, legitimate interest), confirmed by a lawyer. See docs/compliance/legal-basis-register.md.]",
      ] },
      { heading: "5. Cookies", paragraphs: [
        "The site uses only the login session cookie (kp_session), which the account area needs. The current version has no analytics or advertising cookies.",
      ] },
      { heading: "6. Storage and recipients", paragraphs: [
        "Data is stored on a server hosted by {hosting}. Emails (password reset, replies to requests) are sent through {mailProvider}.",
        "We do not sell data or pass it to advertising networks. Disclosure to third parties is limited to what the service needs and is covered by a processing agreement.",
        "[DECISION: whether data is transferred outside the client's country, and the safeguards used, after a lawyer's review.]",
      ] },
      { heading: "7. Retention", paragraphs: [
        "Requests: {retention.requests}. Accounts: {retention.accounts}. Bookings and orders: {retention.bookingsOrders}. Consents: {retention.consents}. Specialist notes: {retention.notes}. Administrator log: {retention.adminLog}. Backups: {retention.backups}.",
        "After the period ends, data is deleted or anonymised.",
      ] },
      { heading: "8. Security", paragraphs: [
        "Passwords are stored as hashes. Notes and exercise answers are encrypted with a key kept separately from the database. Backups are encrypted. Administrator access is limited by role, and every action is logged.",
        "No system is fully secure. If you suspect a leak, contact the address in section 1.",
      ] },
      { heading: "9. Your rights", paragraphs: [
        "You can request a copy of your data, correct it, delete your account, restrict or object to processing, and withdraw consent. Withdrawal does not affect processing done before it.",
        "To exercise your rights, write to the contact in section 1. You may also complain to: {supervisoryAuthority}.",
      ] },
      { heading: "10. Minors", paragraphs: [
        "The service is not intended for anyone under {minAge}. Where the applicable rules require it, minors need the consent of a parent or legal guardian before they use the service.",
      ] },
      { heading: "11. Changes", paragraphs: [
        "We may update this policy. A new version is published on this page with a new date. If purposes change, we will ask for consent again.",
      ] },
    ],
  },
  offer: {
    title: "Public offer: services and digital materials",
    sections: [
      { heading: "1. General", paragraphs: [
        "These terms govern services and digital materials offered on the Dr. Kinish site. Provider: {operatorName}, {legalForm}, registration: {registration}. Address: {address}. Contact: {contactEmail}.",
        "Using the site and sending a request means you have read these terms. A contract for a paid service is formed when the booking is confirmed or payment is made, as described below.",
      ] },
      { heading: "2. Services", paragraphs: [
        "Video lessons: recorded materials, opened in the account area.",
        "Individual consultation: an online meeting with a specialist at an agreed time.",
        "A consultation is not medical, psychiatric or psychotherapeutic care. Specialist qualification: {qualification}.",
      ] },
      { heading: "3. Emergencies", paragraphs: [
        "The site and consultations are not for emergencies. If your life or health is at risk, contact emergency services: [FILL IN: emergency number for the client's country, after verification].",
      ] },
      { heading: "4. Booking a consultation", paragraphs: [
        "A consultation request is not a confirmed booking. A booking is confirmed when the specialist changes its status. You will see the status in your account.",
      ] },
      { heading: "5. Prices, currency and taxes", paragraphs: [
        "Prices are shown in {currency}. [DECISION: how prices are shown and converted for other countries, and the tax treatment, to be confirmed.] We do not state any tax status until it is verified.",
        "Payment processing is not connected yet. Until it is, paid materials and consultations cannot be bought, and access to paid materials is not granted.",
        "Access to a paid material opens only after a confirmed payment. Payment methods will be listed here when they are connected.",
      ] },
      { heading: "6. Access to digital materials", paragraphs: [
        "Access opens right after payment is confirmed or free access is granted. Immediate delivery of digital content requires a separate consent (see the consent text) and affects the right of withdrawal as described in the refund policy.",
      ] },
      { heading: "7. Cancellation and refunds", paragraphs: [
        "Consultation cancellation and refunds are described in the Refund and cancellation policy, which is part of this offer.",
      ] },
      { heading: "8. Results and liability", paragraphs: [
        "The specialist does not guarantee any particular result. [DECISION: limitation of liability, to be drafted by a lawyer.]",
      ] },
      { heading: "9. Intellectual property", paragraphs: [
        "Site materials are protected. They may not be copied, passed to third parties or published without written permission from the Provider.",
      ] },
      { heading: "10. Personal data", paragraphs: [
        "Data processing is described in the Privacy policy. A request or registration may require a separate consent.",
      ] },
      { heading: "11. Governing law and disputes", paragraphs: [
        "Governing law: {applicableLaw}. [DECISION: dispute procedure and venue, to be confirmed by a lawyer.]",
      ] },
    ],
  },
  consent: {
    title: "Consent to personal data processing",
    sections: [
      { heading: "What you confirm", paragraphs: [
        "By ticking the box, you agree that {operatorName} processes the data you give in a request, at registration and in your account: name, phone or email, preferred time, booking, order and exercise result details.",
        "Purposes: replying to your request, arranging a consultation, the account area, giving access to materials, keeping order records.",
      ] },
      { heading: "Separate consents", paragraphs: [
        "Marketing messages: a separate box, not pre-ticked.",
        "Follow-up after a request: a separate box, needed to reply to your request.",
        "Immediate delivery of digital content: a separate box, needed to access materials before the withdrawal period ends. Its effect is described in the refund policy.",
      ] },
      { heading: "Withdrawal", paragraphs: [
        "You can withdraw consent at any time by writing to {contactEmail}. Withdrawal does not affect processing done before it. If the withdrawn data is needed for the service to work, your account may be restricted.",
      ] },
      { heading: "Version", paragraphs: [
        "Text version: draft-2. The accepted consent is stored with its version and date.",
      ] },
    ],
  },
  refund: {
    title: "Refund and cancellation policy",
    sections: [
      { heading: "1. Scope", paragraphs: [
        "This policy covers cancellation of individual consultations and refunds for video lessons and other digital materials sold on the site. It is part of the public offer.",
      ] },
      { heading: "2. Cancelling a consultation", paragraphs: [
        "You can cancel a confirmed consultation by writing to {contactEmail} at least {cancelWindow} before its start.",
        "[DECISION: cancellation window and whether a late cancellation is charged, to be decided by the owner and checked by a lawyer.]",
        "If the specialist cancels, the booking is marked as cancelled in your account and you may rebook.",
      ] },
      { heading: "3. Refund of a consultation", paragraphs: [
        "[DECISION: refund rule for a consultation paid in advance: full refund, partial refund or none, and the conditions for each. {refundRule}]",
      ] },
      { heading: "4. Digital materials", paragraphs: [
        "Access to a video lesson opens immediately after payment. If you agree to immediate delivery, the statutory right of withdrawal for digital content may end when access starts. [DECISION: whether to offer refunds for digital materials when no withdrawal right applies, and on what conditions. Requires lawyer review for each market.]",
        "Free materials are not refundable because nothing is paid.",
      ] },
      { heading: "5. Payment errors", paragraphs: [
        "If you are charged twice or a payment fails after you were charged, write to {contactEmail}. We check the payment record and refund a duplicate charge. This section applies only after payment is connected.",
      ] },
      { heading: "6. How to request a refund or cancellation", paragraphs: [
        "Write to {contactEmail} with the email of your account and the name of the booking or material. Do not send card numbers or passwords.",
        "We confirm receipt of the request and the decision in writing. [DECISION: response time, to be set by the owner.]",
      ] },
      { heading: "7. Changes", paragraphs: [
        "This policy may change. The version in force at the time of purchase applies to that purchase.",
      ] },
    ],
  },
};
