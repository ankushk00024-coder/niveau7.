"use client";

import Link from "next/link";
import { Lock, Mail } from "lucide-react";
import { LegalPage, type LegalSection } from "@/components/marketing/LegalPage";
import { useI18n } from "@/lib/i18n";

const S: LegalSection[] = [
  {
    h: { en: "Who we are", fr: "Qui nous sommes" },
    p: [{ en: "Parlé 7 helps people prepare for TEF Canada and TCF Canada. This policy explains what we collect, why, where it is stored and the rights you have under Quebec’s Law 25 and Canada’s PIPEDA.", fr: "Parlé 7 aide à préparer le TEF Canada et le TCF Canada. Cette politique explique ce que nous recueillons, pourquoi, où c’est stocké et vos droits selon la Loi 25 du Québec et la LPRPDE." }],
  },
  {
    h: { en: "What we collect", fr: "Ce que nous recueillons" },
    p: [
      { en: "Account: email, display name, first language, province and time zone. Learning: your goal, attempts (texts and transcripts), scores, plans and progress.", fr: "Compte : courriel, nom affiché, langue maternelle, province et fuseau horaire. Apprentissage : objectif, essais (textes et transcriptions), scores, plans et progrès." },
      { en: "Voice recordings only after you turn on voice consent; you choose how long we keep them (30, 90 or 365 days) and can delete them all in one tap.", fr: "Enregistrements vocaux seulement après votre consentement ; vous choisissez leur durée de conservation (30, 90 ou 365 jours) et pouvez tout supprimer d’un geste." },
      { en: "Certificates you choose to upload, used to verify results and — only with your consent — to measure our accuracy.", fr: "Les attestations que vous choisissez de téléverser, pour vérifier les résultats et — seulement avec votre accord — mesurer notre précision." },
      { en: "Payments: if you subscribe, Stripe processes your payment and keeps your card details; we never receive your full card number. We keep your subscription status, invoices (amount, tax, date) and the billing address Stripe collects, so we can open Premium for you and meet our tax and accounting obligations.", fr: "Paiements : si vous vous abonnez, Stripe traite votre paiement et conserve les données de votre carte ; nous ne recevons jamais votre numéro de carte complet. Nous conservons l’état de votre abonnement, vos factures (montant, taxes, date) et l’adresse de facturation recueillie par Stripe, afin d’ouvrir Premium et de respecter nos obligations fiscales et comptables." },
    ],
  },
  {
    h: { en: "How we use it", fr: "Comment nous l’utilisons" },
    p: [
      { en: "To score your practice, plan your study and show your readiness. AI providers receive only the text or audio needed for a task — never your email or name.", fr: "Pour noter votre pratique, planifier vos études et montrer votre préparation. Les fournisseurs d’IA ne reçoivent que le texte ou l’audio nécessaire — jamais votre courriel ni votre nom." },
      { en: "Research use (improving scoring, examiner gold set, Results Wall) happens only if you opt in, and samples are anonymised.", fr: "L’usage de recherche (amélioration de la notation, jeu de référence, mur des résultats) n’a lieu que si vous y consentez, et les échantillons sont anonymisés." },
    ],
  },
  {
    h: { en: "Consultants and schools", fr: "Consultants et écoles" },
    p: [{ en: "If you join a consultant or school, you choose exactly what they see (levels, readiness, activity, writing samples). Recordings, messages, payments and your first language are never shared. You can stop sharing at any time.", fr: "Si vous rejoignez un consultant ou une école, vous choisissez ce qu’ils voient (niveaux, préparation, activité, extraits). Enregistrements, messages, paiements et langue maternelle ne sont jamais partagés. Vous pouvez arrêter à tout moment." }],
  },
  {
    h: { en: "Where it is stored", fr: "Où c’est stocké" },
    p: [{ en: "During this preview, account data is stored with Supabase in a US East (North Virginia) data region, protected by row-level security, in private storage buckets with links that expire within an hour. Practice recordings stay on your device. We will move to a Canadian data region before the commercial launch and tell you when we do. Our vendors and data-processing agreements are listed and reviewed before launch.", fr: "Pendant cet aperçu, les données de compte sont stockées chez Supabase dans une région de données de l’est des États-Unis (Virginie du Nord), protégées par la sécurité au niveau des lignes, dans des espaces privés avec des liens qui expirent en moins d’une heure. Les enregistrements d’entraînement restent sur votre appareil. Nous passerons à une région de données canadienne avant le lancement commercial et vous en informerons. Nos fournisseurs et ententes de traitement sont listés et revus avant le lancement." }],
  },
  {
    h: { en: "Your rights", fr: "Vos droits" },
    p: [
      { en: "Access and portability: download everything (data + recordings) as a ZIP from Me → Your data. Correction: edit your profile at any time. Deletion: delete your account from Me → Your data; everything on our servers is erased within 30 days.", fr: "Accès et portabilité : téléchargez tout (données + enregistrements) en ZIP depuis Moi → Vos données. Rectification : modifiez votre profil à tout moment. Suppression : supprimez votre compte depuis Moi → Vos données ; tout est effacé de nos serveurs sous 30 jours." },
      { en: "You can withdraw any consent in Me → Privacy & consent. You may also file a complaint with the Commission d’accès à l’information du Québec or the Office of the Privacy Commissioner of Canada.", fr: "Vous pouvez retirer tout consentement dans Moi → Confidentialité. Vous pouvez aussi porter plainte auprès de la Commission d’accès à l’information du Québec ou du Commissariat à la protection de la vie privée du Canada." },
    ],
  },
  {
    h: { en: "Age", fr: "Âge" },
    p: [{ en: "Parlé 7 is for people 18 and over.", fr: "Parlé 7 est réservé aux 18 ans et plus." }],
  },
  {
    h: { en: "Person in charge of personal information", fr: "Responsable de la protection des renseignements personnels" },
    p: [{ en: "Under Law 25 we name a person responsible for personal information. Their name and title will be published here before the commercial launch. Until then, reach us through “Help & feedback” in the app and choose “A question”.", fr: "Conformément à la Loi 25, nous désignons une personne responsable des renseignements personnels. Son nom et son titre seront publiés ici avant le lancement commercial. D’ici là, écrivez-nous via « Aide et commentaires » dans l’appli (« Une question »)." }],
  },
];

export default function PrivacyPage() {
  const { t } = useI18n();
  return (
    <LegalPage
      icon={<Lock size={24} />}
      kicker={{ en: "Privacy · Law 25", fr: "Confidentialité · Loi 25" }}
      title={{ en: "Your data, your call.", fr: "Vos données, votre choix." }}
      updated="2026-11-29"
      sections={S}
      aside={
        <div className="rounded-[22px] bg-ink-900 p-5 text-white" data-testid="privacy-officer">
          <Mail size={18} className="text-aqua" />
          <div className="mt-2 font-semibold">{t({ en: "Privacy officer", fr: "Responsable de la vie privée" })}</div>
          <p className="mt-1 text-[13px] text-white/65">{t({ en: "Named before the commercial launch. Questions now: “Help & feedback” in the app.", fr: "Désigné avant le lancement commercial. Questions : « Aide et commentaires » dans l’appli." })}</p>
          <Link href="/app/me" className="mt-3 inline-block text-[13px] font-semibold text-aqua">
            {t({ en: "Export or delete my data →", fr: "Exporter ou supprimer mes données →" })}
          </Link>
        </div>
      }
    />
  );
}
