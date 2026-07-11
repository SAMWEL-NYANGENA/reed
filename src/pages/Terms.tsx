import type { ReactNode } from "react";
import { Link } from "react-router-dom";

const SECTIONS: { title: string; body: ReactNode }[] = [
  {
    title: "1. Who we are",
    body: (
      <p>
        ReedSay ("ReedSay", "we", "us", or "our") is a marketplace operated by{" "}
        <strong>[Placeholder: Registered company name, e.g. ReedSay Technologies Ltd]</strong>, a company registered
        in Kenya under registration number <strong>[Placeholder: Company registration number]</strong>, with its
        registered address at <strong>[Placeholder: Registered business address]</strong>. These Terms of Service
        ("Terms") govern your access to and use of the ReedSay website, mobile experience, and related services
        (together, the "Platform").
      </p>
    ),
  },
  {
    title: "2. What ReedSay is (and isn't)",
    body: (
      <p>
        ReedSay connects households ("Employers") with domestic and household service workers ("Workers") — nannies,
        cleaners, cooks, gardeners, security guards, and similar roles. We provide identity/reference verification,
        a moderated introduction process, and in-app messaging once a hire is confirmed. ReedSay is <strong>not</strong>{" "}
        an employment agency, staffing agency, or employer of record: we do not employ Workers, and any working
        arrangement, contract, wages, or terms of engagement agreed between an Employer and a Worker is solely
        between those two parties. ReedSay is not a party to that arrangement.
      </p>
    ),
  },
  {
    title: "3. Eligibility and accounts",
    body: (
      <p>
        You must be at least 18 years old and able to form a binding contract under Kenyan law to register. You
        agree to provide accurate information (including a valid phone number, used for verification and account
        recovery) and to keep your login credentials confidential. You are responsible for all activity under your
        account. We may suspend or terminate accounts that provide false information or violate these Terms.
      </p>
    ),
  },
  {
    title: "4. Verification",
    body: (
      <p>
        Workers may be asked to submit a National ID and reference letters for review. A "Verified" badge reflects
        that ReedSay reviewed the documents a Worker submitted and does not guarantee the Worker's character,
        competence, conduct, or suitability for any particular household. Employers are responsible for their own
        due diligence — including in-person interviews, reference calls, and any background checks required by law
        — before engaging a Worker.
      </p>
    ),
  },
  {
    title: "5. The hire and payment process",
    body: (
      <p>
        When an Employer requests to hire a Worker, our team contacts the Worker to confirm genuine availability
        before any payment is requested (workers who mark themselves available in-app may be confirmed
        automatically). Once confirmed, the Employer may be asked to pay a one-time unlock fee via M-Pesa to open
        direct messaging with the Worker. This fee compensates ReedSay for the introduction and verification
        service — it is <strong>not</strong> a wage, deposit, or payment held on behalf of the Worker, and it is
        separate from whatever the Employer and Worker later agree to pay for actual work performed. Fees are shown
        before payment is collected and, unless required by law, are non-refundable once the chat has been unlocked.
      </p>
    ),
  },
  {
    title: "6. Worker availability",
    body: (
      <p>
        Workers control their own visibility on the Platform via an availability toggle. Marking yourself
        "available" represents to Employers and to ReedSay that you are genuinely able to take on new work; misuse
        of this toggle (e.g. remaining listed while unavailable) may result in removal from search results or
        account suspension.
      </p>
    ),
  },
  {
    title: "7. Fees and payments",
    body: (
      <p>
        Payments are processed through Safaricom M-Pesa. ReedSay does not store your M-Pesa PIN and is not liable
        for delays, failures, or reversals caused by Safaricom or your mobile network operator. ReedSay may change
        its fees at any time; changes apply to hires requested after the change takes effect.
      </p>
    ),
  },
  {
    title: "8. Conduct",
    body: (
      <p>
        You agree not to: circumvent the Platform to avoid fees after being introduced through it; harass,
        discriminate against, or endanger another user; post false, misleading, or defamatory information; or use
        the Platform for any unlawful purpose. We may remove content or suspend accounts that violate this section.
      </p>
    ),
  },
  {
    title: "9. Disclaimers and limitation of liability",
    body: (
      <p>
        The Platform is provided "as is." To the fullest extent permitted by Kenyan law, ReedSay disclaims all
        warranties, express or implied, regarding the accuracy of listings, the conduct of any Employer or Worker,
        or the outcome of any working relationship formed through the Platform. ReedSay's total liability arising
        out of or relating to these Terms or the Platform shall not exceed the total fees you paid to ReedSay in the
        three (3) months preceding the claim, except where such limitation is not permitted by law.
      </p>
    ),
  },
  {
    title: "10. Privacy",
    body: (
      <p>
        Contact details such as phone numbers are stored separately from public profile information and are only
        shared with the other party to a hire once that hire has been paid/confirmed. See our{" "}
        <strong>[Placeholder: link to Privacy Policy]</strong> for full details on what we collect and how it's
        used.
      </p>
    ),
  },
  {
    title: "11. Termination",
    body: (
      <p>
        You may stop using the Platform at any time. We may suspend or terminate your access if we reasonably
        believe you've violated these Terms, misused the Platform, or posed a risk to other users.
      </p>
    ),
  },
  {
    title: "12. Governing law and disputes",
    body: (
      <p>
        These Terms are governed by the laws of the Republic of Kenya. Any dispute arising out of or relating to
        these Terms or the Platform shall be subject to the exclusive jurisdiction of the courts of{" "}
        <strong>[Placeholder: e.g. Nairobi, Kenya]</strong>, save where the parties agree to resolve the matter
        through <strong>[Placeholder: arbitration / mediation body, if applicable]</strong>.
      </p>
    ),
  },
  {
    title: "13. Changes to these Terms",
    body: (
      <p>
        We may update these Terms from time to time. If we make material changes, we'll notify users through the
        Platform. Continued use after changes take effect constitutes acceptance of the updated Terms.
      </p>
    ),
  },
  {
    title: "14. Contact",
    body: (
      <p>
        Questions about these Terms can be sent to <strong>[Placeholder: support@reedsay.com]</strong> or{" "}
        <strong>[Placeholder: support phone number]</strong>.
      </p>
    ),
  },
];

export function Terms() {
  return (
    <div className="min-h-screen px-6 py-16 max-w-2xl mx-auto">
      <Link to="/" className="flex items-center gap-2 mb-10">
        <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold">
          R
        </div>
        <span className="font-display font-semibold text-lg text-slate-900">ReedSay</span>
      </Link>
      <h1 className="font-display text-3xl font-semibold text-slate-900">Terms of Service</h1>
      <p className="mt-4 text-slate-500 text-sm">
        Last updated: <strong>[Placeholder: effective date]</strong>. This is a draft for internal review — replace
        every <strong>[Placeholder: ...]</strong> before publishing, and have it reviewed by a Kenyan-qualified
        lawyer before relying on it.
      </p>

      <div className="mt-10 flex flex-col gap-8">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-lg font-semibold text-slate-900">{section.title}</h2>
            <div className="mt-2 text-sm text-slate-600 leading-relaxed">{section.body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
