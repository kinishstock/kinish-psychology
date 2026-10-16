// Borrador en español. No revisado por un abogado. Los datos vienen de js/legal-config.js; lo no confirmado se muestra como [FILL IN: campo].
export default {
  privacy: {
    title: "Política de privacidad",
    sections: [
      { heading: "1. Quién trata sus datos", paragraphs: [
        "Responsable del tratamiento: {operatorName}, {legalForm}, número de registro: {registration}.",
        "Dirección: {address}. Contacto para solicitudes sobre datos: {contactEmail}.",
      ] },
      { heading: "2. Qué datos recogemos", paragraphs: [
        "Solicitud de contacto: nombre (opcional), teléfono o correo electrónico (uno de los dos es necesario para responder), horario preferido, canal de contacto elegido, casilla de consentimiento y versión del texto aceptado. El texto de su mensaje no se envía ni se guarda.",
        "Cuenta: correo electrónico, nombre, teléfono (opcional). Las contraseñas se guardan solo como hash.",
        "Progreso en los cursos y resultados de los ejercicios. Las respuestas a los ejercicios se guardan cifradas.",
        "Reservas de consultas: fecha y hora, servicio, estado de la reserva.",
        "Pedidos y acceso a materiales: detalles del pedido, estado, fecha de acceso. No recibimos datos de tarjetas: el cobro todavía no está conectado.",
        "Notas del especialista sobre un cliente: cifradas y visibles solo para el especialista.",
        "Registro de acciones del administrador: quién abrió o cambió un registro y cuándo. El texto de las notas y los datos de contacto no se escriben en el registro.",
        "Datos técnicos: dirección IP en los registros de solicitudes (para evitar adivinar contraseñas y el spam) y la cookie de sesión.",
      ] },
      { heading: "3. Finalidades", paragraphs: [
        "Responder a una solicitud y organizar una consulta. Crear una cuenta y dar acceso a los materiales. Llevar los registros de reservas y pedidos. Proteger el servicio frente a abusos. Atender sus solicitudes sobre datos.",
        "Los mensajes de marketing se envían solo con su consentimiento por separado. La casilla no viene marcada de antemano.",
      ] },
      { heading: "4. Bases jurídicas", paragraphs: [
        "[DECISION: base jurídica para cada finalidad (consentimiento, contrato, interés legítimo), confirmada por un abogado. Véase docs/compliance/legal-basis-register.md.]",
      ] },
      { heading: "5. Cookies", paragraphs: [
        "El sitio solo usa la cookie de sesión de inicio (kp_session), que necesita el área de cuenta. La versión actual no tiene cookies de análisis ni publicitarias.",
      ] },
      { heading: "6. Almacenamiento y destinatarios", paragraphs: [
        "Los datos se guardan en un servidor alojado en: {hosting}. Los correos (restablecimiento de contraseña, respuestas a solicitudes) se envían a través de: {mailProvider}.",
        "No vendemos datos ni los cedemos a redes publicitarias. La comunicación a terceros se limita a lo que necesita el servicio y está cubierta por un contrato de encargado del tratamiento.",
        "[DECISION: si los datos se transfieren fuera del país del cliente y qué garantías se aplican, tras revisión de un abogado.]",
      ] },
      { heading: "7. Plazos de conservación", paragraphs: [
        "Solicitudes: {retention.requests}. Cuentas: {retention.accounts}. Reservas y pedidos: {retention.bookingsOrders}. Consentimientos: {retention.consents}. Notas del especialista: {retention.notes}. Registro del administrador: {retention.adminLog}. Copias de seguridad: {retention.backups}.",
        "Cuando termina el plazo, los datos se eliminan o se anonimizan.",
      ] },
      { heading: "8. Seguridad", paragraphs: [
        "Las contraseñas se guardan como hash. Las notas y las respuestas a los ejercicios se cifran con una clave guardada aparte de la base de datos. Las copias de seguridad están cifradas. El acceso del administrador se limita por rol y cada acción queda registrada.",
        "Ningún sistema es totalmente seguro. Si sospecha una filtración, escriba a la dirección de la sección 1.",
      ] },
      { heading: "9. Sus derechos", paragraphs: [
        "Puede pedir una copia de sus datos, corregirlos, eliminar su cuenta, limitar o oponerse al tratamiento y retirar su consentimiento. La retirada no afecta a los tratamientos realizados antes.",
        "Para ejercer sus derechos, escriba al contacto de la sección 1. También puede reclamar ante: {supervisoryAuthority}.",
      ] },
      { heading: "10. Menores", paragraphs: [
        "El servicio no está dirigido a personas menores de {minAge}. Cuando las normas aplicables lo exijan, para usar el servicio se necesita el consentimiento de un padre, madre o tutor legal.",
      ] },
      { heading: "11. Cambios", paragraphs: [
        "Podemos actualizar esta política. Una nueva versión se publica en esta página con una nueva fecha. Si cambian las finalidades, volveremos a pedir su consentimiento.",
      ] },
    ],
  },
  offer: {
    title: "Oferta pública: servicios y materiales digitales",
    sections: [
      { heading: "1. Disposiciones generales", paragraphs: [
        "Estas condiciones regulan los servicios y materiales digitales ofrecidos en el sitio Dr. Kinish. Prestador: {operatorName}, {legalForm}, número de registro: {registration}. Dirección: {address}. Contacto: {contactEmail}.",
        "Usar el sitio y enviar una solicitud significa que ha leído estas condiciones. El contrato de un servicio de pago se forma cuando la reserva se confirma o se realiza el pago, como se describe más abajo.",
      ] },
      { heading: "2. Servicios", paragraphs: [
        "Vídeo-lecciones: materiales grabados, que se abren en el área de cuenta.",
        "Consulta individual: encuentro en línea con un especialista en un horario acordado.",
        "Una consulta no es atención médica, psiquiátrica ni psicoterapéutica. Cualificación del especialista: {qualification}.",
      ] },
      { heading: "3. Emergencias", paragraphs: [
        "El sitio y las consultas no están pensados para emergencias. Si su vida o su salud están en riesgo, contacte con los servicios de emergencia: [FILL IN: número de emergencias del país del cliente, tras verificación].",
      ] },
      { heading: "4. Reserva de una consulta", paragraphs: [
        "Una solicitud de consulta no es una reserva confirmada. La reserva se confirma cuando el especialista cambia su estado. Verá el estado en su área de cuenta.",
      ] },
      { heading: "5. Precios, moneda e impuestos", paragraphs: [
        "Los precios se muestran en {currency}. [DECISION: cómo se muestran y convierten los precios para otros países, y el tratamiento fiscal, por confirmar.] No declaramos ningún estatus fiscal hasta que esté verificado.",
        "El cobro todavía no está conectado. Hasta entonces no se pueden comprar materiales ni consultas de pago, y no se concede acceso a materiales de pago.",
        "El acceso a un material de pago se abre solo después de un pago confirmado. Los métodos de pago se indicarán aquí cuando se conecten.",
      ] },
      { heading: "6. Acceso a materiales digitales", paragraphs: [
        "El acceso se abre en cuanto se confirma el pago o se concede el acceso gratuito. La entrega inmediata de contenido digital requiere un consentimiento por separado y afecta al derecho de desistimiento, como se describe en la política de reembolsos.",
      ] },
      { heading: "7. Cancelación y reembolsos", paragraphs: [
        "La cancelación de consultas y los reembolsos se describen en la Política de reembolso y cancelación, que forma parte de esta oferta.",
      ] },
      { heading: "8. Resultados y responsabilidad", paragraphs: [
        "El especialista no garantiza ningún resultado concreto. [DECISION: limitación de responsabilidad, que redactará un abogado.]",
      ] },
      { heading: "9. Propiedad intelectual", paragraphs: [
        "Los materiales del sitio están protegidos. No pueden copiarse, cederse a terceros ni publicarse sin permiso escrito del Prestador.",
      ] },
      { heading: "10. Datos personales", paragraphs: [
        "El tratamiento de datos personales se describe en la Política de privacidad. Una solicitud o un registro pueden requerir un consentimiento por separado.",
      ] },
      { heading: "11. Ley aplicable y controversias", paragraphs: [
        "Ley aplicable: {applicableLaw}. [DECISION: procedimiento para resolver controversias y lugar, a confirmar por un abogado.]",
      ] },
    ],
  },
  consent: {
    title: "Consentimiento para el tratamiento de datos personales",
    sections: [
      { heading: "Lo que usted confirma", paragraphs: [
        "Al marcar la casilla, acepta que {operatorName} trate los datos que facilita en una solicitud, en el registro y en su cuenta: nombre, teléfono o correo electrónico, horario preferido, datos sobre reservas, pedidos y resultados de ejercicios.",
        "Finalidades: responder a su solicitud, organizar una consulta, área de cuenta, dar acceso a materiales, llevar el registro de pedidos.",
      ] },
      { heading: "Consentimientos por separado", paragraphs: [
        "Mensajes de marketing: casilla aparte, no marcada de antemano.",
        "Seguimiento tras una solicitud: casilla aparte, necesaria para responder a su solicitud.",
        "Entrega inmediata de contenido digital: casilla aparte, necesaria para acceder a los materiales antes de que termine el plazo de desistimiento. Sus efectos se describen en la política de reembolsos.",
      ] },
      { heading: "Retirada", paragraphs: [
        "Puede retirar su consentimiento en cualquier momento escribiendo a {contactEmail}. La retirada no afecta a los tratamientos realizados antes. Si los datos retirados son necesarios para el funcionamiento del servicio, su cuenta puede quedar restringida.",
      ] },
      { heading: "Versión", paragraphs: [
        "Versión del texto: draft-2. El consentimiento aceptado se guarda con su versión y fecha.",
      ] },
    ],
  },
  refund: {
    title: "Política de reembolso y cancelación",
    sections: [
      { heading: "1. Alcance", paragraphs: [
        "Esta política se refiere a la cancelación de consultas individuales y a los reembolsos de vídeo-lecciones y otros materiales digitales vendidos en el sitio. Forma parte de la oferta pública.",
      ] },
      { heading: "2. Cancelación de una consulta", paragraphs: [
        "Puede cancelar una consulta confirmada escribiendo a {contactEmail} como mínimo {cancelWindow} antes de su inicio.",
        "[DECISION: plazo de cancelación y si se cobra una cancelación tardía, a decidir por el propietario y revisar por un abogado.]",
        "Si cancela el especialista, la reserva aparece como «cancelada» en su cuenta y puede volver a reservar.",
      ] },
      { heading: "3. Reembolso de una consulta", paragraphs: [
        "[DECISION: regla de reembolso de una consulta pagada por adelantado: reembolso total, parcial o ninguno, y condiciones de cada caso. {refundRule}]",
      ] },
      { heading: "4. Materiales digitales", paragraphs: [
        "El acceso a una vídeo-lección se abre inmediatamente después del pago. Si acepta la entrega inmediata, el derecho legal de desistimiento sobre contenido digital puede terminar al iniciarse el acceso. [DECISION: si ofrecer reembolso de materiales digitales cuando no existe derecho de desistimiento, y en qué condiciones. Cada mercado requiere revisión jurídica.]",
        "Los materiales gratuitos no son reembolsables, porque no se ha pagado nada.",
      ] },
      { heading: "5. Errores de pago", paragraphs: [
        "Si le cobran dos veces o un pago falla después del cargo, escriba a {contactEmail}. Revisaremos el registro del pago y devolveremos el cargo duplicado. Esta sección solo se aplica tras conectar el cobro.",
      ] },
      { heading: "6. Cómo solicitar un reembolso o una cancelación", paragraphs: [
        "Escriba a {contactEmail} con el correo de su cuenta y el nombre de la reserva o del material. No envíe números de tarjeta ni contraseñas.",
        "Confirmamos por escrito la recepción de la solicitud y la decisión. [DECISION: plazo de respuesta, que fija el propietario.]",
      ] },
      { heading: "7. Cambios", paragraphs: [
        "Esta política puede cambiar. A cada compra se aplica la versión vigente en el momento de la compra.",
      ] },
    ],
  },
};
