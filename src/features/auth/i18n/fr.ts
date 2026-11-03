/** Sign-in, sign-up and password pages (also the password field and divider of the vehicle sign-in sheet). */
export const fr = {
  /* Layout */
  'layout.claim': 'Votre Maroc, <serif>clés en main.</serif>',
  'layout.agencies': 'Agences vérifiées dans 20 villes',
  'layout.card': 'Carte débitée seulement à la confirmation',
  'layout.voucher': 'Bon QR + code PIN à l’agence',

  /* Options step */
  'options.login.lead': 'Bon retour',
  'options.login.accent': 'parmi nous.',
  'options.login.sub': 'Connectez-vous pour gérer vos réservations, vos favoris et vos messages.',
  'options.login.email': 'Se connecter avec e-mail et mot de passe',
  'options.register.lead': 'Créer un',
  'options.register.accent': 'compte.',
  'options.register.sub': 'Réservez plus vite, retrouvez vos bons et échangez avec votre agence.',
  'options.register.email': 'S’inscrire avec e-mail et mot de passe',
  noAccount: 'Vous n’avez pas de compte ?',
  haveAccount: 'Vous avez déjà un compte ?',
  googleSuccess: 'Connexion réussie avec Google !',

  /* Shared parts */
  or: 'ou',
  backToOptions: 'Retour aux options',
  backToLogin: 'Retour à la connexion',
  'password.show': 'Afficher le mot de passe',
  'password.hide': 'Masquer le mot de passe',
  'password.rules': 'Règles du mot de passe',
  'password.ruleMet': ' : respecté',
  'password.ruleToDo': ' : à respecter',
  'rule.length': '8 caractères min.',
  'rule.upper': '1 majuscule',
  'rule.digit': '1 chiffre',

  /* Fields */
  'field.email': 'E-mail *',
  'field.emailPlaceholder': 'Entrez votre e-mail',
  'field.emailExample': 'vous@exemple.com',
  'field.password': 'Mot de passe *',
  'field.passwordPlaceholder': 'Entrez votre mot de passe',
  'field.name': 'Nom complet *',
  'field.namePlaceholder': 'Votre nom complet',
  'field.code': 'Code reçu par e-mail *',
  'field.codePlaceholder': 'Entrez le code',
  'field.newPassword': 'Nouveau mot de passe *',
  'field.newPasswordPlaceholder': 'Entrez le nouveau mot de passe',
  'field.confirm': 'Confirmez le mot de passe *',
  'field.confirmPlaceholder': 'Confirmez le mot de passe',

  /* Validation */
  'error.emailRequired': 'Saisissez votre e-mail.',
  'error.emailInvalid': 'Format d’e-mail invalide.',
  'error.passwordChoose': 'Choisissez un mot de passe.',
  'error.passwordLength': 'Au moins 8 caractères.',
  'error.passwordUpper': 'Ajoutez une lettre majuscule.',
  'error.passwordDigit': 'Ajoutez un chiffre.',
  'error.passwordRequired': 'Saisissez votre mot de passe.',
  'error.nameRequired': 'Saisissez votre nom complet.',
  'error.codeRequired': 'Saisissez le code reçu par e-mail.',
  'error.codeLength': 'Le code contient au moins 4 caractères.',
  'error.confirmRequired': 'Confirmez le mot de passe.',
  'error.confirmMismatch': 'Les mots de passe ne correspondent pas.',

  /* Sign in */
  'login.seoTitle': 'Se connecter',
  'login.seoDescription': 'Connectez-vous à Cardnd pour gérer vos réservations, vos favoris et vos messages.',
  // The old site's notice, word for word (login.tsx:44, AU-04).
  'login.expired': 'Votre session a expiré. Veuillez vous reconnecter.',
  'login.success': 'Connexion réussie',
  'login.lead': 'Se',
  'login.accent': 'connecter.',
  'login.sub': 'Avec votre e-mail et votre mot de passe.',
  'login.remember': 'Se souvenir de moi',
  'login.forgot': 'Mot de passe oublié ?',

  /* Sign up */
  'register.seoDescription':
    'Créez votre compte Cardnd pour réserver plus vite, retrouver vos bons et échanger avec votre agence.',
  'register.success': 'Compte créé : bienvenue sur Cardnd !',
  'register.sub': 'Quelques secondes, puis vous reprenez là où vous en étiez.',
  'register.marketing': 'J’accepte de recevoir des communications marketing et des offres promotionnelles',
  'register.submit': 'Créer mon compte',
  'register.terms':
    'En créant un compte, vous acceptez les <terms>Conditions générales</terms> et la <privacy>Politique de confidentialité</privacy>.',

  /* Forgot password */
  'forgot.seoTitle': 'Mot de passe oublié',
  'forgot.seoDescription': 'Recevez un code par e-mail pour choisir un nouveau mot de passe Cardnd.',
  'forgot.lead': 'Mot de passe',
  'forgot.accent': 'oublié ?',
  'forgot.sub': 'Entrez votre e-mail : nous vous envoyons un code pour le réinitialiser.',
  'forgot.submit': 'Envoyer le code',
  'forgot.sentLead': 'Vérifiez votre',
  'forgot.sentAccent': 'boîte mail.',
  'forgot.sentText':
    'Si un compte existe pour {email}, vous recevrez un code de réinitialisation dans quelques minutes.',
  'forgot.enterCode': 'Saisir le code reçu',

  /* Reset password */
  'reset.seoTitle': 'Nouveau mot de passe',
  'reset.seoDescription': 'Choisissez un nouveau mot de passe pour votre compte Cardnd.',
  'reset.lead': 'Nouveau',
  'reset.accent': 'mot de passe.',
  'reset.sub': 'Il doit être différent de vos mots de passe précédents.',
  'reset.done': 'Mot de passe réinitialisé : vous pouvez vous connecter.',
} as const;
