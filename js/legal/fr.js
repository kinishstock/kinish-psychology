// Projet en français. Non relu par un juriste. Les informations viennent de js/legal-config.js ; ce qui n’est pas confirmé s’affiche sous la forme [FILL IN: champ].
export default {
  privacy: {
    title: "Politique de confidentialité",
    sections: [
      { heading: "1. Qui traite vos données", paragraphs: [
        "Responsable du traitement : {operatorName}, {legalForm}, numéro d’enregistrement : {registration}.",
        "Adresse : {address}. Contact pour les demandes relatives aux données : {contactEmail}.",
      ] },
      { heading: "2. Les données que nous collectons", paragraphs: [
        "Demande de contact : prénom (facultatif), téléphone ou e-mail (l’un des deux est nécessaire pour répondre), créneau souhaité, canal de contact choisi, case de consentement et version du texte accepté. Le texte de votre message n’est ni transmis ni conservé.",
        "Compte : e-mail, prénom, téléphone (facultatif). Les mots de passe ne sont conservés que sous forme de hachage.",
        "Progression dans les cours et résultats des exercices. Les réponses aux exercices sont chiffrées.",
        "Réservations de consultations : date et heure, prestation, statut de la réservation.",
        "Commandes et accès aux contenus : détails de la commande, statut, date d’accès. Nous ne recevons aucune donnée de carte bancaire : le paiement n’est pas encore connecté.",
        "Notes du praticien sur un client : chiffrées et visibles uniquement par le praticien.",
        "Journal des actions de l’administrateur : qui a ouvert ou modifié un enregistrement et quand. Le texte des notes et les coordonnées n’y figurent pas.",
        "Données techniques : adresse IP dans les journaux de requêtes (pour empêcher les tentatives de devinette de mot de passe et le spam) et cookie de session.",
      ] },
      { heading: "3. Finalités", paragraphs: [
        "Répondre à une demande et organiser une consultation. Créer un compte et donner accès aux contenus. Tenir les registres de réservations et de commandes. Protéger le service contre les abus. Traiter vos demandes relatives aux données.",
        "Les messages marketing ne sont envoyés qu’avec votre consentement distinct. La case n’est pas cochée par défaut.",
      ] },
      { heading: "4. Bases juridiques", paragraphs: [
        "[DECISION: base juridique de chaque finalité (consentement, exécution du contrat, intérêt légitime), à confirmer par un juriste. Voir docs/compliance/legal-basis-register.md.]",
      ] },
      { heading: "5. Cookies", paragraphs: [
        "Le site n’utilise que le cookie de session de connexion (kp_session), nécessaire à l’espace personnel. La version actuelle n’a ni cookies d’analyse ni cookies publicitaires.",
      ] },
      { heading: "6. Hébergement et destinataires", paragraphs: [
        "Les données sont conservées sur un serveur hébergé par : {hosting}. Les e-mails (réinitialisation du mot de passe, réponses aux demandes) sont envoyés via : {mailProvider}.",
        "Nous ne vendons pas les données et ne les transmettons pas à des réseaux publicitaires. La communication à des tiers se limite à ce qui est nécessaire au service et fait l’objet d’un contrat de sous-traitance.",
        "[DECISION: transfert éventuel des données hors du pays du client et garanties appliquées, après examen juridique.]",
      ] },
      { heading: "7. Durées de conservation", paragraphs: [
        "Demandes : {retention.requests}. Comptes : {retention.accounts}. Réservations et commandes : {retention.bookingsOrders}. Consentements : {retention.consents}. Notes du praticien : {retention.notes}. Journal de l’administrateur : {retention.adminLog}. Sauvegardes : {retention.backups}.",
        "À l’expiration de ces durées, les données sont supprimées ou rendues anonymes.",
      ] },
      { heading: "8. Sécurité", paragraphs: [
        "Les mots de passe sont conservés sous forme de hachage. Les notes et les réponses aux exercices sont chiffrées avec une clé conservée séparément de la base de données. Les sauvegardes sont chiffrées. L’accès administrateur est limité par rôle et chaque action est journalisée.",
        "Aucun système n’offre une sécurité absolue. En cas de suspicion de fuite, écrivez à l’adresse de la section 1.",
      ] },
      { heading: "9. Vos droits", paragraphs: [
        "Vous pouvez demander une copie de vos données, les faire rectifier, supprimer votre compte, limiter le traitement, vous y opposer et retirer votre consentement. Le retrait ne remet pas en cause les traitements effectués auparavant.",
        "Pour exercer vos droits, écrivez au contact de la section 1. Vous pouvez aussi déposer une réclamation auprès de : {supervisoryAuthority}.",
      ] },
      { heading: "10. Mineurs", paragraphs: [
        "Le service n’est pas destiné aux personnes âgées de moins de {minAge}. Lorsque les règles applicables l’exigent, l’accord d’un parent ou d’un représentant légal est nécessaire pour utiliser le service.",
      ] },
      { heading: "11. Modifications", paragraphs: [
        "Nous pouvons mettre à jour cette politique. Une nouvelle version est publiée sur cette page avec une nouvelle date. Si les finalités changent, nous vous demanderons à nouveau votre consentement.",
      ] },
    ],
  },
  offer: {
    title: "Offre publique : services et contenus numériques",
    sections: [
      { heading: "1. Dispositions générales", paragraphs: [
        "Les présentes conditions régissent les services et contenus numériques proposés sur le site Dr. Kinish. Prestataire : {operatorName}, {legalForm}, numéro d’enregistrement : {registration}. Adresse : {address}. Contact : {contactEmail}.",
        "L’utilisation du site et l’envoi d’une demande signifient que vous avez pris connaissance de ces conditions. Le contrat pour un service payant est conclu lorsque la réservation est confirmée ou que le paiement est effectué, comme décrit ci-dessous.",
      ] },
      { heading: "2. Services", paragraphs: [
        "Vidéos pédagogiques : contenus enregistrés, accessibles dans l’espace personnel.",
        "Consultation individuelle : rendez-vous en ligne avec un praticien à un horaire convenu.",
        "Une consultation n’est ni un soin médical, ni psychiatrique, ni une psychothérapie. Qualification du praticien : {qualification}.",
      ] },
      { heading: "3. Urgences", paragraphs: [
        "Le site et les consultations ne sont pas destinés aux situations d’urgence. En cas de danger pour la vie ou la santé, contactez les services d’urgence : [FILL IN: numéro d’urgence du pays du client, après vérification].",
      ] },
      { heading: "4. Réservation d’une consultation", paragraphs: [
        "Une demande de consultation n’est pas une réservation confirmée. La réservation est confirmée lorsque le praticien modifie son statut. Vous voyez ce statut dans votre espace personnel.",
      ] },
      { heading: "5. Prix, devise et impôts", paragraphs: [
        "Les prix sont indiqués en {currency}. [DECISION: affichage et conversion des prix pour d’autres pays, et régime fiscal, à confirmer.] Nous n’affirmons aucun statut fiscal tant qu’il n’est pas vérifié.",
        "Le paiement n’est pas encore connecté. Tant qu’il ne l’est pas, les contenus et consultations payants ne peuvent pas être achetés et l’accès aux contenus payants n’est pas accordé.",
        "L’accès à un contenu payant ne s’ouvre qu’après un paiement confirmé. Les modes de paiement seront indiqués ici lors de leur mise en place.",
      ] },
      { heading: "6. Accès aux contenus numériques", paragraphs: [
        "L’accès s’ouvre dès que le paiement est confirmé ou que l’accès gratuit est accordé. La fourniture immédiate d’un contenu numérique exige un consentement distinct et affecte le droit de rétractation, comme décrit dans la politique de remboursement.",
      ] },
      { heading: "7. Annulation et remboursement", paragraphs: [
        "L’annulation des consultations et les remboursements sont décrits dans la Politique de remboursement et d’annulation, qui fait partie de la présente offre.",
      ] },
      { heading: "8. Résultats et responsabilité", paragraphs: [
        "Le praticien ne garantit aucun résultat particulier. [DECISION: limitation de responsabilité, rédigée par un juriste.]",
      ] },
      { heading: "9. Propriété intellectuelle", paragraphs: [
        "Les contenus du site sont protégés. Ils ne peuvent pas être copiés, transmis à des tiers ou publiés sans l’autorisation écrite du Prestataire.",
      ] },
      { heading: "10. Données personnelles", paragraphs: [
        "Le traitement des données personnelles est décrit dans la Politique de confidentialité. Une demande ou une inscription peut nécessiter un consentement distinct.",
      ] },
      { heading: "11. Droit applicable et litiges", paragraphs: [
        "Droit applicable : {applicableLaw}. [DECISION: procédure de règlement des litiges et juridiction compétente, à confirmer par un juriste.]",
      ] },
    ],
  },
  consent: {
    title: "Consentement au traitement des données personnelles",
    sections: [
      { heading: "Ce que vous confirmez", paragraphs: [
        "En cochant la case, vous acceptez que {operatorName} traite les données que vous transmettez dans une demande, lors de l’inscription et dans votre espace personnel : prénom, téléphone ou e-mail, créneau souhaité, informations sur les réservations, commandes et résultats d’exercices.",
        "Finalités : réponse à votre demande, organisation d’une consultation, espace personnel, accès aux contenus, suivi des commandes.",
      ] },
      { heading: "Consentements distincts", paragraphs: [
        "Messages marketing : case séparée, non cochée par défaut.",
        "Suivi après une demande : case séparée, nécessaire pour répondre à votre demande.",
        "Fourniture immédiate d’un contenu numérique : case séparée, nécessaire pour accéder aux contenus avant la fin du délai de rétractation. Ses effets sont décrits dans la politique de remboursement.",
      ] },
      { heading: "Retrait", paragraphs: [
        "Vous pouvez retirer votre consentement à tout moment en écrivant à {contactEmail}. Le retrait ne remet pas en cause les traitements effectués auparavant. Si les données retirées sont nécessaires au fonctionnement du service, votre compte peut être restreint.",
      ] },
      { heading: "Version", paragraphs: [
        "Version du texte : draft-2. Le consentement accepté est conservé avec sa version et sa date.",
      ] },
    ],
  },
  refund: {
    title: "Politique de remboursement et d’annulation",
    sections: [
      { heading: "1. Champ d’application", paragraphs: [
        "Cette politique concerne l’annulation des consultations individuelles et les remboursements des vidéos pédagogiques et autres contenus numériques vendus sur le site. Elle fait partie de l’offre publique.",
      ] },
      { heading: "2. Annulation d’une consultation", paragraphs: [
        "Vous pouvez annuler une consultation confirmée en écrivant à {contactEmail} au plus tard {cancelWindow} avant son début.",
        "[DECISION: délai d’annulation et facturation éventuelle d’une annulation tardive, à décider par le propriétaire et à vérifier par un juriste.]",
        "Si c’est le praticien qui annule, la réservation passe au statut « annulée » dans votre espace et vous pouvez reprendre rendez-vous.",
      ] },
      { heading: "3. Remboursement d’une consultation", paragraphs: [
        "[DECISION: règle de remboursement d’une consultation payée à l’avance : remboursement intégral, partiel ou aucun, et conditions de chaque cas. {refundRule}]",
      ] },
      { heading: "4. Contenus numériques", paragraphs: [
        "L’accès à une vidéo s’ouvre immédiatement après le paiement. Si vous acceptez la fourniture immédiate, le droit de rétractation pour un contenu numérique peut prendre fin au début de l’accès. [DECISION: proposer ou non un remboursement des contenus numériques lorsque le droit de rétractation n’existe pas, et à quelles conditions. Un examen juridique est nécessaire pour chaque marché.]",
        "Les contenus gratuits ne sont pas remboursables, puisque rien n’a été payé.",
      ] },
      { heading: "5. Erreurs de paiement", paragraphs: [
        "Si vous êtes débité deux fois ou si un paiement échoue après le débit, écrivez à {contactEmail}. Nous vérifierons l’enregistrement du paiement et rembourserons le double débit. Cette section ne s’applique qu’après la mise en place du paiement.",
      ] },
      { heading: "6. Comment demander un remboursement ou une annulation", paragraphs: [
        "Écrivez à {contactEmail} en indiquant l’e-mail de votre compte et le nom de la réservation ou du contenu. N’envoyez ni numéros de carte ni mots de passe.",
        "Nous confirmons par écrit la réception de la demande et la décision. [DECISION: délai de réponse, à fixer par le propriétaire.]",
      ] },
      { heading: "7. Modifications", paragraphs: [
        "Cette politique peut évoluer. La version en vigueur au moment de l’achat s’applique à cet achat.",
      ] },
    ],
  },
};
