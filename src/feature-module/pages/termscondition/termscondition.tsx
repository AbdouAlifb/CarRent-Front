/* eslint-disable react/no-unescaped-entities */
import React, { useEffect } from "react";
import AOS from "aos";
import "aos/dist/aos.css";
import "./termscondition.css";

/* ── Download button ─────────────────────────────────────────────────────── */
const DownloadButton: React.FC = () => (
  <a
    href="/assets/cardnd-politiques-client-b2c.pdf"
    download="CarDND-Politiques-Client-B2C.pdf"
    className="tc-download-btn"
  >
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
    Télécharger le PDF
  </a>
);

/* ── Helpers ─────────────────────────────────────────────────────────────── */
const DocBadge: React.FC<{ label: string; variant: "a" | "b" | "c" | "x" }> = ({ label, variant }) => (
  <div className={`tc-doc-badge tc-doc-badge-${variant}`}>{label}</div>
);

const ArticleNum: React.FC<{ n: string }> = ({ n }) => (
  <span className="tc-article-num">{n}</span>
);

/* ── Page ─────────────────────────────────────────────────────────────────── */
const TermsCondition: React.FC = () => {
  useEffect(() => {
    AOS.init({ duration: 800, once: true });
  }, []);

  return (
    <div className="main-wrapper">
      {/* ── Hero ── */}
      <div className="tc-hero" data-aos="fade-down">
        <div className="tc-hero-inner">
          <div className="tc-version-badge">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            Document public · Référence CARDND-LEGAL-CLIENT-2026-001
          </div>
          <h1>Politiques Client B2C</h1>
          <p className="tc-hero-sub">
            Conditions Générales d'Utilisation, Politique de Confidentialité,
            Consentement Marketing et Politique d'Annulation
          </p>
          <div className="tc-hero-meta">
            <span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              Dernière mise à jour : Mars 2026 — Version 1.3
            </span>
            <span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
              Audience : Clients B2C
            </span>
            <DownloadButton />
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="tc-page">
        <div className="tc-layout">

          {/* ── Table of contents ── */}
          <nav className="tc-toc" data-aos="fade-right">
            <div className="tc-toc-inner">
              <p className="tc-toc-title">Sommaire</p>
              <ul className="tc-toc-list">
                <li><a href="#doc-a">Document A — CGU</a></li>
                <li><a href="#art-1">1. Ce que fait CarDND</a></li>
                <li><a href="#art-2">2. Votre compte</a></li>
                <li><a href="#art-3">3. Réservation & paiement</a></li>
                <li><a href="#art-4">4. Annulations & remboursements</a></li>
                <li><a href="#art-5">5. Location de véhicules</a></li>
                <li><a href="#art-6">6. Responsabilités</a></li>
                <li><a href="#art-7">7. Notifications système</a></li>
                <li><a href="#art-8">8. Évolution de la plateforme</a></li>
                <div className="tc-toc-divider" />
                <li><a href="#doc-b">Document B — Confidentialité</a></li>
                <li><a href="#art-9">9. Données collectées</a></li>
                <li><a href="#art-10">10. Utilisation des données</a></li>
                <li><a href="#art-11">11. Hébergement & sécurité</a></li>
                <li><a href="#art-12">12. Vos droits</a></li>
                <li><a href="#art-13">13. Droit applicable</a></li>
                <div className="tc-toc-divider" />
                <li><a href="#doc-c">Document C — Consentement</a></li>
                <div className="tc-toc-divider" />
                <li><a href="#annexe-a">Annexe A — Annulations</a></li>
              </ul>
            </div>
          </nav>

          {/* ── Main content ── */}
          <div className="tc-content">

            {/* ══ Document A ══ */}
            <div id="doc-a" className="tc-doc tc-doc-a" data-aos="fade-up">
              <div className="tc-doc-header">
                <DocBadge label="A" variant="a" />
                <div className="tc-doc-header-text">
                  <h2>Conditions Générales d'Utilisation Client</h2>
                  <p>Règles applicables à l'utilisation de la plateforme, aux réservations, paiements et annulations</p>
                </div>
              </div>
              <div className="tc-doc-body">

                {/* Art. 1 */}
                <div id="art-1" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="1" />
                    Ce que fait CarDND
                  </div>
                  <p>
                    CarDND est une place de marché numérique qui met en relation des prestataires de services et des
                    clients au Maroc. Aujourd'hui, CarDND propose la location de véhicules. La plateforme peut
                    s'élargir à d'autres services : bien-être et spa, voyages et séjours, activités de loisirs.
                  </p>
                  <ul className="tc-list">
                    <li>CarDND ne fournit pas le service lui-même. Chaque prestation est délivrée par un prestataire partenaire indépendant.</li>
                    <li>CarDND facilite la mise en relation, sécurise le parcours de paiement lorsque ce mode est disponible, et fournit un support de premier niveau.</li>
                    <li>Votre contrat de service est conclu avec le prestataire concerné, et non avec CarDND.</li>
                    <li>CarDND agit comme plateforme de mise en relation et d'intermédiation commerciale, sans qualité de loueur ni de partie au contrat de location.</li>
                  </ul>
                  <div className="tc-callout" style={{ marginTop: 12 }}>
                    Quand de nouvelles catégories de services sont ajoutées, les présentes CGU s'appliquent automatiquement. Si un service nécessite des conditions particulières, elles vous seront présentées au moment de la réservation et prévaudront en cas de contradiction.
                  </div>
                </div>

                {/* Art. 2 */}
                <div id="art-2" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="2" />
                    Votre compte
                  </div>
                  <p>
                    Pour utiliser CarDND, vous devez créer un compte avec des informations exactes, complètes et à
                    jour. Vous êtes responsable de votre mot de passe et de toute activité réalisée depuis votre
                    compte. Si vous suspectez un accès non autorisé, contactez CarDND immédiatement.
                  </p>
                  <p>
                    Les conditions d'éligibilité varient selon le service réservé. Pour la location de véhicules,
                    elles peuvent notamment inclure un âge minimum, une ancienneté minimale du permis de conduire
                    et la présentation de documents justificatifs. Ces conditions sont affichées sur la page du
                    service ou de l'offre concernée.
                  </p>
                </div>

                {/* Art. 3 */}
                <div id="art-3" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="3" />
                    Réservation et paiement
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">3.1 Comment ça marche</div>
                    <p>
                      Vous choisissez un service, un prestataire, des dates et, selon le service, un lieu de prise
                      en charge ou d'exécution. Deux modes de paiement peuvent être proposés selon l'offre :
                    </p>
                    <ul className="tc-list">
                      <li><strong>Paiement en ligne :</strong> carte bancaire via NAPS, avec 3D Secure lorsque requis. Le montant peut être autorisé ou bloqué sur votre carte. La capture définitive intervient après confirmation de disponibilité par le prestataire.</li>
                      <li><strong>Paiement sur place :</strong> vous réglez directement le prestataire selon les conditions indiquées dans l'offre.</li>
                    </ul>
                    <div className="tc-table-wrap" style={{ marginTop: 14 }}>
                      <table className="tc-table">
                        <thead>
                          <tr>
                            <th>Étape</th>
                            <th>Déroulement (paiement en ligne)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr><td>1</td><td>Le client initie le paiement.</td></tr>
                          <tr><td>2</td><td>Le montant est autorisé ou mis en attente sur la carte.</td></tr>
                          <tr><td>3</td><td>Le prestataire confirme la disponibilité.</td></tr>
                          <tr><td>4</td><td>CarDND capture le paiement et confirme définitivement la réservation.</td></tr>
                          <tr><td>5</td><td>Si le prestataire refuse ou ne répond pas, l'autorisation est annulée/libérée. Le délai d'apparition peut varier selon la banque.</td></tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">3.2 Prix et commission</div>
                    <p>
                      Les prix affichés sont TTC, sauf mention contraire. Le prix inclut la commission
                      d'intermédiation prélevée par CarDND. Cette commission n'apparaît pas comme frais
                      supplémentaire : le prix affiché est le prix à payer, <strong>sans frais cachés</strong>.
                    </p>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">3.3 Confirmation et reçu</div>
                    <p>
                      Lorsque le paiement en ligne est capturé après confirmation du prestataire, vous recevez
                      une confirmation de réservation et, le cas échéant, un reçu électronique. Si l'autorisation
                      est annulée avant capture, aucun paiement définitif n'est encaissé par CarDND.
                    </p>
                  </div>
                </div>

                {/* Art. 4 */}
                <div id="art-4" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="4" />
                    Annulations et remboursements
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">4.1 Principe général</div>
                    <p>
                      CarDND est une plateforme multi-services. Chaque catégorie de service dispose de sa propre
                      politique d'annulation. La politique applicable à votre réservation vous est clairement
                      présentée avant confirmation et/ou paiement.
                    </p>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">4.2 Annulation gratuite avant le début du service</div>
                    <p>
                      Pour la location de véhicules, le client peut annuler <strong>sans frais</strong> lorsque
                      l'annulation intervient au moins <strong>24 heures</strong> avant la date et l'heure prévues
                      de prise en charge. En dessous de ce délai, la politique d'annulation spécifique au véhicule
                      s'applique (affichée avant confirmation).
                    </p>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">4.3 Politique spécifique par catégorie</div>
                    <p>Consultez l'Annexe A pour la politique détaillée de chaque service disponible. La politique applicable est toujours affichée au checkout, avant confirmation et/ou paiement.</p>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">4.4 Remboursements</div>
                    <p>
                      Les remboursements sont effectués sur le même moyen de paiement, dans un délai indicatif
                      de <strong>5 à 10 jours ouvrables</strong> après validation. Ce délai peut varier selon
                      la banque ou le prestataire de paiement. En cas d'annulation par le prestataire, le client
                      reçoit un remboursement intégral.
                    </p>
                  </div>
                </div>

                {/* Art. 5 */}
                <div id="art-5" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="5" />
                    Conditions spécifiques à la location de véhicules
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">5.1 Documents et éligibilité</div>
                    <ul className="tc-list">
                      <li>Le client doit présenter les documents demandés : pièce d'identité nationale ou passeport, permis de conduire valide, et tout document complémentaire indiqué dans l'offre.</li>
                      <li>Clients marocains : CIN et permis de conduire.</li>
                      <li>Clients non marocains : passeport et permis de conduire. Un permis international peut être demandé selon la nationalité ou les conditions du prestataire.</li>
                      <li>L'âge minimum, l'ancienneté minimale du permis et les conditions d'éligibilité sont définis par le prestataire et affichés sur l'offre.</li>
                    </ul>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">5.2 Caution (franchise) et garanties</div>
                    <p>
                      Une caution peut être exigée par le prestataire. Son montant, son mode de remise et ses
                      conditions de restitution sont indiqués sur l'offre ou communiqués avant la confirmation.
                      La caution couvre notamment les dommages, franchises d'assurance, retards, contraventions,
                      frais de nettoyage exceptionnel, frais de carburant manquant, péages et stationnements.
                    </p>
                    <div className="tc-callout">
                      Sauf mention contraire, la caution est gérée directement par le prestataire partenaire. CarDND n'encaisse pas et ne conserve pas la caution.
                    </div>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">5.3 Prise en charge et restitution</div>
                    <ul className="tc-list">
                      <li>Le client doit respecter la date, l'heure et le lieu de prise en charge et de restitution convenus.</li>
                      <li>Un état du véhicule peut être réalisé au départ et au retour. Vérifiez l'état du véhicule et signalez toute anomalie avant le départ.</li>
                      <li>Tout retard de restitution peut entraîner des frais supplémentaires.</li>
                      <li>Toute prolongation doit être demandée avant la fin de la réservation et reste soumise à la disponibilité du véhicule.</li>
                    </ul>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">5.4 Carburant, kilométrage et utilisation</div>
                    <ul className="tc-list">
                      <li>La politique carburant est celle indiquée par le prestataire. À défaut, le véhicule doit être restitué avec un niveau équivalent à celui constaté au départ.</li>
                      <li>Si un kilométrage limité est indiqué, tout dépassement peut être facturé selon le tarif applicable.</li>
                      <li>Le véhicule doit être utilisé de manière normale, prudente et conforme au Code de la route.</li>
                      <li>Il est interdit d'utiliser le véhicule pour des activités illicites, courses, compétitions, sous-location, transport non autorisé ou usage hors route (sauf autorisation explicite du prestataire).</li>
                    </ul>
                  </div>

                  <div className="tc-sub">
                    <div className="tc-sub-title">5.5 Accidents, pannes, amendes et dommages</div>
                    <ul className="tc-list">
                      <li>En cas d'accident, panne, vol ou incident, contactez immédiatement le prestataire et le support CarDND.</li>
                      <li>Ne réalisez pas de réparation par vous-même sans accord du prestataire, sauf urgence absolue.</li>
                      <li>En cas d'accident, coopérez avec le prestataire pour établir les documents nécessaires (constat).</li>
                      <li>Les amendes, péages, stationnements et frais résultant de votre utilisation restent à votre charge.</li>
                    </ul>
                    <p style={{ marginTop: 10 }}>
                      La gestion technique, contractuelle et assurantielle du véhicule relève du prestataire
                      partenaire. CarDND peut accompagner le client dans les échanges mais ne se substitue pas
                      au prestataire ou à l'assureur pour les dommages, franchises ou retenues de caution.
                    </p>
                  </div>
                </div>

                {/* Art. 6 */}
                <div id="art-6" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="6" />
                    Responsabilités
                  </div>
                  <p>CarDND s'engage à référencer des prestataires vérifiés, à faciliter la mise en relation, à fournir un support de premier niveau et à sécuriser les paiements en ligne lorsque ce mode est disponible.</p>
                  <ul className="tc-list">
                    <li>La qualité du service, sa conformité et sa bonne exécution relèvent du prestataire.</li>
                    <li>Les dommages, franchises, cautions et conditions opérationnelles sont régis par les conditions du prestataire.</li>
                    <li>CarDND facilite la résolution des litiges mais ne se substitue pas au prestataire dans l'exécution du service.</li>
                    <li>Le contrat de location, la remise du véhicule, l'assurance, la gestion des dommages, les accidents et les amendes relèvent du prestataire concerné.</li>
                  </ul>
                </div>

                {/* Art. 7 */}
                <div id="art-7" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="7" />
                    Notifications système
                  </div>
                  <p>En utilisant CarDND, vous acceptez de recevoir les communications nécessaires au fonctionnement du service :</p>
                  <ul className="tc-list">
                    <li>Confirmations de réservation et rappels.</li>
                    <li>Mises à jour de statut : disponibilité, modification, annulation.</li>
                    <li>Notifications de paiement, reçus, remboursements ou libération d'autorisation bancaire.</li>
                    <li>Alertes de sécurité : connexion inhabituelle, mot de passe modifié.</li>
                    <li>Messages de support en réponse à vos demandes.</li>
                  </ul>
                  <div className="tc-callout">
                    Ces notifications ne sont pas du marketing. Elles sont indispensables au fonctionnement de votre compte et de vos réservations et ne peuvent pas être désactivées.
                  </div>
                </div>

                {/* Art. 8 */}
                <div id="art-8" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="8" />
                    Évolution de la plateforme
                  </div>
                  <p>
                    CarDND peut ajouter de nouvelles catégories de services à tout moment. Les présentes CGU
                    s'appliquent à tous les services proposés. Si un nouveau service nécessite des conditions
                    spécifiques (éligibilité, politique d'annulation, règles particulières), celles-ci seront
                    affichées au moment de la réservation.
                  </p>
                </div>

              </div>
            </div>

            {/* ══ Document B ══ */}
            <div id="doc-b" className="tc-doc tc-doc-b" data-aos="fade-up">
              <div className="tc-doc-header">
                <DocBadge label="B" variant="b" />
                <div className="tc-doc-header-text">
                  <h2>Politique de Confidentialité Client</h2>
                  <p>Établie en référence à la Loi n° 09-08 relative à la protection des données personnelles</p>
                </div>
              </div>
              <div className="tc-doc-body">

                {/* Art. 9 */}
                <div id="art-9" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="9" />
                    Données que nous collectons
                  </div>
                  <div className="tc-table-wrap">
                    <table className="tc-table">
                      <thead>
                        <tr>
                          <th>Donnée</th>
                          <th>Pourquoi</th>
                          <th>Conservation indicative</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td>Nom, prénom, email, téléphone</td>
                          <td>Compte, contact, confirmation de réservation, support</td>
                          <td>Durée du compte + 3 ans</td>
                        </tr>
                        <tr>
                          <td>Pièce d'identité, permis de conduire, passeport</td>
                          <td>Vérification d'éligibilité, contrôles de sécurité, exécution de la réservation</td>
                          <td>Durée du compte + 3 ans, sauf obligation différente</td>
                        </tr>
                        <tr>
                          <td>Données de paiement</td>
                          <td>Traitement via NAPS ou prestataire de paiement sécurisé</td>
                          <td>Numéro complet non conservé par CarDND</td>
                        </tr>
                        <tr>
                          <td>Historique de réservations</td>
                          <td>Suivi, support, litiges, amélioration du service</td>
                          <td>Durée du compte + 5 ans</td>
                        </tr>
                        <tr>
                          <td>Adresse IP, données de navigation et logs</td>
                          <td>Sécurité, prévention de fraude, diagnostic technique</td>
                          <td>12 mois sauf nécessité de sécurité ou obligation légale</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Art. 10 */}
                <div id="art-10" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="10" />
                    Utilisation de vos données
                  </div>
                  <ul className="tc-list">
                    <li>Exécuter votre réservation et traiter votre paiement.</li>
                    <li>Vérifier votre identité et votre éligibilité au service réservé.</li>
                    <li>Vous envoyer les notifications système nécessaires au fonctionnement du service.</li>
                    <li>Améliorer la plateforme via des statistiques et analyses internes.</li>
                    <li>Répondre à vos demandes de support et gérer les litiges.</li>
                    <li>Prévenir la fraude, les abus et les incidents de sécurité.</li>
                  </ul>
                  <div className="tc-callout">
                    CarDND ne vend pas vos données personnelles. Vos informations sont partagées uniquement avec le prestataire concerné, les prestataires techniques, les prestataires de paiement, ou les autorités compétentes lorsque la loi l'exige.
                  </div>
                </div>

                {/* Art. 11 */}
                <div id="art-11" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="11" />
                    Hébergement et sécurité
                  </div>
                  <p>
                    Les données sont hébergées au Maroc, conformément aux exigences applicables à la plateforme
                    et aux paiements. CarDND met en place des mesures techniques et organisationnelles
                    raisonnables : chiffrement en transit, contrôles d'accès, journalisation des accès sensibles
                    et protection des documents transmis.
                  </p>
                  <p>
                    CarDND effectue, le cas échéant, les déclarations, demandes d'autorisation ou formalités
                    requises auprès de la CNDP lorsque le traitement concerné l'exige.
                  </p>
                </div>

                {/* Art. 12 */}
                <div id="art-12" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="12" />
                    Vos droits
                  </div>
                  <p>Conformément à la Loi n° 09-08, vous pouvez demander à :</p>
                  <ul className="tc-list">
                    <li>Accéder à vos données personnelles.</li>
                    <li>Rectifier vos données si elles sont inexactes ou incomplètes.</li>
                    <li>Demander leur suppression, sous réserve des obligations légales, comptables, contractuelles ou de sécurité.</li>
                    <li>Vous opposer au traitement de vos données à des fins de prospection commerciale.</li>
                  </ul>
                  <div className="tc-callout">
                    Contact : <strong>privacy@cardnd.com</strong> — Délai de réponse indicatif : 30 jours. Vous pouvez également adresser une réclamation à la CNDP.
                  </div>
                </div>

                {/* Art. 13 */}
                <div id="art-13" className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="13" />
                    Droit applicable
                  </div>
                  <p>
                    Les présentes conditions sont régies par le <strong>droit marocain</strong>. Les tribunaux
                    compétents sont ceux de <strong>Casablanca</strong>, sauf disposition impérativement
                    applicable différente. Les clients bénéficient, le cas échéant, de la protection prévue par
                    la Loi n° 31-08 relative à la protection du consommateur.
                  </p>
                </div>

              </div>
            </div>

            {/* ══ Document C ══ */}
            <div id="doc-c" className="tc-doc tc-doc-c" data-aos="fade-up">
              <div className="tc-doc-header">
                <DocBadge label="C" variant="c" />
                <div className="tc-doc-header-text">
                  <h2>Consentement aux communications commerciales</h2>
                  <p>Case séparée, pré-décochée — opt-in uniquement</p>
                </div>
              </div>
              <div className="tc-doc-body">

                <div className="tc-article">
                  <p>
                    En cochant la case dédiée lors de la création de compte, vous autorisez CarDND à vous envoyer :
                  </p>
                  <ul className="tc-list">
                    <li>Des offres promotionnelles et codes de réduction sur les services CarDND.</li>
                    <li>Des newsletters avec idées, destinations, conseils et nouveautés.</li>
                    <li>Des offres de partenaires sélectionnés par CarDND lorsque cela est applicable.</li>
                  </ul>
                </div>

                <div className="tc-article">
                  <div className="tc-article-title" style={{ fontSize: 13, color: '#64748b' }}>
                    Ce qui n'est PAS concerné par ce consentement
                  </div>
                  <p>Les communications suivantes vous seront envoyées même sans consentement marketing, car elles sont nécessaires au fonctionnement du service :</p>
                  <ul className="tc-list">
                    <li>Confirmations de réservation.</li>
                    <li>Rappels de prise en charge et de restitution.</li>
                    <li>Reçus de paiement, notifications de remboursement ou libération d'autorisation bancaire.</li>
                    <li>Messages de support.</li>
                    <li>Alertes de sécurité du compte.</li>
                  </ul>
                </div>

                <div className="tc-article">
                  <div className="tc-article-title" style={{ fontSize: 13, color: '#64748b' }}>
                    Votre contrôle
                  </div>
                  <p>Vous pouvez retirer votre consentement à tout moment via :</p>
                  <ul className="tc-list">
                    <li>Le lien « Se désabonner » en bas de chaque email promotionnel.</li>
                    <li>Les paramètres du compte, rubrique Notifications ou Marketing.</li>
                  </ul>
                  <div className="tc-callout">
                    Le retrait du consentement ne bloque pas les communications système nécessaires au fonctionnement de votre compte ou de vos réservations.
                  </div>
                </div>

              </div>
            </div>

            {/* ══ Annexe A ══ */}
            <div id="annexe-a" className="tc-doc tc-doc-x" data-aos="fade-up">
              <div className="tc-doc-header">
                <DocBadge label="A1" variant="x" />
                <div className="tc-doc-header-text">
                  <h2>Annexe A — Politiques d'Annulation par catégorie</h2>
                  <p>La politique applicable est affichée au checkout avant confirmation de la réservation</p>
                </div>
              </div>
              <div className="tc-doc-body">

                <div className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="A1" />
                    Location de véhicules
                  </div>
                  <p>Cette politique s'applique à toute réservation de véhicule (voiture, moto ou autre véhicule disponible sur CarDND).</p>

                  <div className="tc-table-wrap">
                    <table className="tc-table">
                      <thead>
                        <tr>
                          <th>Moment de l'annulation</th>
                          <th>Frais d'annulation</th>
                          <th>Remboursement</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="tc-cancel-free">
                          <td>Au moins 24h avant la prise en charge</td>
                          <td>Aucun</td>
                          <td>Remboursement intégral ou libération de l'autorisation bancaire</td>
                        </tr>
                        <tr className="tc-cancel-fee">
                          <td>Moins de 24h avant la prise en charge</td>
                          <td>1,5 × tarif journalier</td>
                          <td>Montant total moins les frais d'annulation</td>
                        </tr>
                        <tr className="tc-cancel-noshow">
                          <td>Non-présentation (no-show)</td>
                          <td>1,5 × tarif journalier</td>
                          <td>Montant total moins les frais d'annulation</td>
                        </tr>
                        <tr className="tc-cancel-agency">
                          <td>Annulation par le prestataire</td>
                          <td>Aucun frais pour le client</td>
                          <td>Remboursement intégral. Geste commercial possible à la discrétion de CarDND.</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="tc-example">
                    <div className="tc-example-label">Exemple concret</div>
                    <p>
                      Vous réservez une voiture à <strong>350 MAD/jour</strong> pour 5 jours
                      (total : <strong>1 750 MAD</strong>) et vous annulez <strong>12 heures</strong> avant la
                      prise en charge.
                      <br />
                      Frais d'annulation : 1,5 × 350 = <strong>525 MAD</strong>.
                      <br />
                      Remboursement : 1 750 − 525 = <strong>1 225 MAD</strong>.
                    </p>
                  </div>
                </div>

                <div className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="A2" />
                    Bien-être &amp; Spa
                  </div>
                  <div className="tc-coming-soon">
                    Politique à définir au lancement du service — sera complétée lors de l'ajout de la catégorie Bien-être & Spa à la plateforme.
                  </div>
                </div>

                <div className="tc-article">
                  <div className="tc-article-title">
                    <ArticleNum n="A3" />
                    Voyages &amp; Séjours
                  </div>
                  <div className="tc-coming-soon">
                    Politique à définir au lancement du service — sera complétée lors de l'ajout de la catégorie Voyages & Séjours. Tiendra compte des délais propres au secteur (hôtels, billets, packages).
                  </div>
                </div>

              </div>
            </div>

            {/* Footer note */}
            <div className="tc-footer-note" data-aos="fade-up">
              <p style={{ margin: 0 }}>
                Ce document présente les conditions d'utilisation de CarDND Version 1.3 — Mars 2026.
                Il ne remplace pas le contrat de location spécifique conclu entre vous et le prestataire pour
                une réservation donnée. Pour toute question : <strong>support@cardnd.com</strong>
              </p>
              <div style={{ marginTop: 16 }}>
                <DownloadButton />
              </div>
            </div>

          </div>
          {/* end tc-content */}
        </div>
        {/* end tc-layout */}
      </div>
    </div>
  );
};

export default TermsCondition;
