// Rascunho em português. Não revisado por advogado. Os dados vêm de js/legal-config.js; o que não está confirmado aparece como [FILL IN: campo].
export default {
  privacy: {
    title: "Política de privacidade",
    sections: [
      { heading: "1. Quem trata os seus dados", paragraphs: [
        "Controlador: {operatorName}, {legalForm}, número de registro: {registration}.",
        "Endereço: {address}. Contacto para pedidos sobre dados: {contactEmail}.",
      ] },
      { heading: "2. Que dados recolhemos", paragraphs: [
        "Pedido de contacto: nome (opcional), telefone ou e-mail (um dos dois é necessário para responder), horário preferido, canal de contacto escolhido, marcação de consentimento e versão do texto aceite. O texto da sua mensagem não é enviado nem guardado.",
        "Conta: e-mail, nome, telefone (opcional). As palavras-passe são guardadas apenas como hash.",
        "Progresso nos cursos e resultados dos exercícios. As respostas aos exercícios são guardadas cifradas.",
        "Marcações de consultas: data e hora, serviço, estado da marcação.",
        "Pedidos e acesso aos materiais: detalhes do pedido, estado, data de acesso. Não recebemos dados de cartões: o pagamento ainda não está ligado.",
        "Notas do especialista sobre um cliente: cifradas e visíveis apenas para o especialista.",
        "Registo de ações do administrador: quem abriu ou alterou um registo e quando. O texto das notas e os contactos não entram no registo.",
        "Dados técnicos: endereço IP nos registos de pedidos (para impedir adivinhação de palavras-passe e spam) e o cookie de sessão.",
      ] },
      { heading: "3. Finalidades", paragraphs: [
        "Responder a um pedido e marcar uma consulta. Criar uma conta e dar acesso aos materiais. Manter os registos de marcações e pedidos. Proteger o serviço contra abusos. Tratar os seus pedidos sobre dados.",
        "As mensagens de marketing são enviadas apenas com o seu consentimento separado. A caixa não vem pré-marcada.",
      ] },
      { heading: "4. Bases legais", paragraphs: [
        "[DECISION: base legal de cada finalidade (consentimento, contrato, interesse legítimo), confirmada por advogado. Ver docs/compliance/legal-basis-register.md.]",
      ] },
      { heading: "5. Cookies", paragraphs: [
        "O site usa apenas o cookie de sessão de login (kp_session), necessário à área de conta. A versão atual não tem cookies de análise nem de publicidade.",
      ] },
      { heading: "6. Armazenamento e destinatários", paragraphs: [
        "Os dados são guardados num servidor alojado em: {hosting}. Os e-mails (recuperação de palavra-passe, respostas a pedidos) são enviados através de: {mailProvider}.",
        "Não vendemos dados nem os cedemos a redes publicitárias. A comunicação a terceiros limita-se ao necessário para o serviço e é coberta por um contrato de subcontratação.",
        "[DECISION: se os dados são transferidos para fora do país do cliente e que garantias são aplicadas, após revisão por advogado.]",
      ] },
      { heading: "7. Prazos de conservação", paragraphs: [
        "Pedidos: {retention.requests}. Contas: {retention.accounts}. Marcações e pedidos: {retention.bookingsOrders}. Consentimentos: {retention.consents}. Notas do especialista: {retention.notes}. Registo do administrador: {retention.adminLog}. Cópias de segurança: {retention.backups}.",
        "Terminado o prazo, os dados são eliminados ou anonimizados.",
      ] },
      { heading: "8. Segurança", paragraphs: [
        "As palavras-passe são guardadas como hash. As notas e as respostas aos exercícios são cifradas com uma chave guardada separadamente da base de dados. As cópias de segurança são cifradas. O acesso do administrador é limitado por função e cada ação é registada.",
        "Nenhum sistema é totalmente seguro. Se suspeitar de uma fuga, escreva para o contacto da secção 1.",
      ] },
      { heading: "9. Os seus direitos", paragraphs: [
        "Pode pedir uma cópia dos seus dados, corrigi-los, eliminar a sua conta, limitar ou opor-se ao tratamento e retirar o consentimento. A retirada não afeta os tratamentos feitos antes dela.",
        "Para exercer os seus direitos, escreva para o contacto da secção 1. Pode também apresentar reclamação a: {supervisoryAuthority}.",
      ] },
      { heading: "10. Menores", paragraphs: [
        "O serviço não se destina a pessoas com menos de {minAge}. Quando as regras aplicáveis o exigirem, é necessário o consentimento de um dos pais ou de um representante legal para usar o serviço.",
      ] },
      { heading: "11. Alterações", paragraphs: [
        "Podemos atualizar esta política. Uma nova versão é publicada nesta página com uma nova data. Se as finalidades mudarem, voltaremos a pedir o seu consentimento.",
      ] },
    ],
  },
  offer: {
    title: "Oferta pública: serviços e materiais digitais",
    sections: [
      { heading: "1. Disposições gerais", paragraphs: [
        "Estas condições regem os serviços e materiais digitais oferecidos no site Dr. Kinish. Prestador: {operatorName}, {legalForm}, número de registro: {registration}. Endereço: {address}. Contacto: {contactEmail}.",
        "Usar o site e enviar um pedido significa que leu estas condições. O contrato de um serviço pago é celebrado quando a marcação é confirmada ou o pagamento é feito, como descrito abaixo.",
      ] },
      { heading: "2. Serviços", paragraphs: [
        "Videoaulas: materiais gravados, abertos na área de conta.",
        "Consulta individual: encontro online com um especialista num horário combinado.",
        "Uma consulta não é cuidado médico, psiquiátrico nem psicoterapia. Qualificação do especialista: {qualification}.",
      ] },
      { heading: "3. Emergências", paragraphs: [
        "O site e as consultas não se destinam a emergências. Se a sua vida ou saúde estiver em risco, contacte os serviços de emergência: [FILL IN: número de emergência do país do cliente, após verificação].",
      ] },
      { heading: "4. Marcação de consulta", paragraphs: [
        "Um pedido de consulta não é uma marcação confirmada. A marcação considera-se confirmada quando o especialista altera o seu estado. Verá o estado na área de conta.",
      ] },
      { heading: "5. Preços, moeda e impostos", paragraphs: [
        "Os preços são apresentados em {currency}. [DECISION: apresentação e conversão de preços para outros países, e tratamento fiscal, a confirmar.] Não declaramos qualquer estatuto fiscal enquanto não for verificado.",
        "O pagamento ainda não está ligado. Até lá, não é possível comprar materiais ou consultas pagas, e não é concedido acesso a materiais pagos.",
        "O acesso a um material pago só se abre após um pagamento confirmado. Os métodos de pagamento serão indicados aqui quando forem ligados.",
      ] },
      { heading: "6. Acesso aos materiais digitais", paragraphs: [
        "O acesso abre logo que o pagamento é confirmado ou o acesso gratuito é concedido. A entrega imediata de conteúdo digital exige um consentimento separado e afeta o direito de desistência, como descrito na política de reembolso.",
      ] },
      { heading: "7. Cancelamento e reembolsos", paragraphs: [
        "O cancelamento de consultas e os reembolsos estão descritos na Política de reembolso e cancelamento, que faz parte desta oferta.",
      ] },
      { heading: "8. Resultados e responsabilidade", paragraphs: [
        "O especialista não garante nenhum resultado específico. [DECISION: limitação de responsabilidade, a redigir por advogado.]",
      ] },
      { heading: "9. Propriedade intelectual", paragraphs: [
        "Os materiais do site estão protegidos. Não podem ser copiados, cedidos a terceiros ou publicados sem autorização escrita do Prestador.",
      ] },
      { heading: "10. Dados pessoais", paragraphs: [
        "O tratamento de dados pessoais está descrito na Política de privacidade. Um pedido ou registo pode exigir um consentimento separado.",
      ] },
      { heading: "11. Lei aplicável e litígios", paragraphs: [
        "Lei aplicável: {applicableLaw}. [DECISION: procedimento para resolver litígios e foro, a confirmar por advogado.]",
      ] },
    ],
  },
  consent: {
    title: "Consentimento para o tratamento de dados pessoais",
    sections: [
      { heading: "O que confirma", paragraphs: [
        "Ao marcar a caixa, concorda que {operatorName} trate os dados que fornece num pedido, no registo e na sua conta: nome, telefone ou e-mail, horário preferido, dados sobre marcações, pedidos e resultados de exercícios.",
        "Finalidades: responder ao seu pedido, marcar uma consulta, área de conta, dar acesso aos materiais, manter o registo de pedidos.",
      ] },
      { heading: "Consentimentos separados", paragraphs: [
        "Mensagens de marketing: caixa separada, não pré-marcada.",
        "Contacto após um pedido: caixa separada, necessária para responder ao seu pedido.",
        "Entrega imediata de conteúdo digital: caixa separada, necessária para aceder aos materiais antes de terminar o prazo de desistência. Os efeitos estão descritos na política de reembolso.",
      ] },
      { heading: "Retirada", paragraphs: [
        "Pode retirar o consentimento a qualquer momento escrevendo para {contactEmail}. A retirada não afeta os tratamentos feitos antes. Se os dados retirados forem necessários para o funcionamento do serviço, a conta pode ser restringida.",
      ] },
      { heading: "Versão", paragraphs: [
        "Versão do texto: draft-2. O consentimento aceite é guardado com a sua versão e data.",
      ] },
    ],
  },
  refund: {
    title: "Política de reembolso e cancelamento",
    sections: [
      { heading: "1. Âmbito", paragraphs: [
        "Esta política abrange o cancelamento de consultas individuais e os reembolsos de videoaulas e outros materiais digitais vendidos no site. Faz parte da oferta pública.",
      ] },
      { heading: "2. Cancelamento de uma consulta", paragraphs: [
        "Pode cancelar uma consulta confirmada escrevendo para {contactEmail} no mínimo {cancelWindow} antes do início.",
        "[DECISION: prazo de cancelamento e se é cobrado cancelamento tardio, a decidir pelo proprietário e a verificar por advogado.]",
        "Se for o especialista a cancelar, a marcação fica como «cancelada» na sua conta e pode marcar novamente.",
      ] },
      { heading: "3. Reembolso de uma consulta", paragraphs: [
        "[DECISION: regra de reembolso de uma consulta paga antecipadamente: reembolso total, parcial ou nenhum, e condições de cada caso. {refundRule}]",
      ] },
      { heading: "4. Materiais digitais", paragraphs: [
        "O acesso a uma videoaula abre imediatamente após o pagamento. Se aceitar a entrega imediata, o direito legal de desistência sobre conteúdo digital pode terminar quando o acesso começa. [DECISION: se oferecer reembolso de materiais digitais quando não existe direito de desistência, e em que condições. Cada mercado exige revisão jurídica.]",
        "Os materiais gratuitos não são reembolsáveis, porque nada foi pago.",
      ] },
      { heading: "5. Erros de pagamento", paragraphs: [
        "Se for cobrado duas vezes ou se um pagamento falhar depois de debitado, escreva para {contactEmail}. Verificaremos o registo do pagamento e devolveremos a cobrança duplicada. Esta secção aplica-se apenas depois de o pagamento estar ligado.",
      ] },
      { heading: "6. Como pedir um reembolso ou cancelamento", paragraphs: [
        "Escreva para {contactEmail} com o e-mail da sua conta e o nome da marcação ou do material. Não envie números de cartão nem palavras-passe.",
        "Confirmamos por escrito a receção do pedido e a decisão. [DECISION: prazo de resposta, a definir pelo proprietário.]",
      ] },
      { heading: "7. Alterações", paragraphs: [
        "Esta política pode mudar. Às compras aplica-se a versão em vigor no momento da compra.",
      ] },
    ],
  },
};
