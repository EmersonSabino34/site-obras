import type { ComponentType, ReactNode, SVGProps } from "react";

import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/locales";
import { site, whatsappLink } from "@/lib/site";

import { ContactForm } from "../contact-form";
import { SocialLogo } from "../brand-logos";
import { MailIcon, MapPinIcon, PhoneIcon, ShareIcon, WhatsAppIcon } from "../icons";
import { Container, SectionHeading } from "../ui";

function ContactItem({
  icon: Icon,
  label,
  children,
  accent = false,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  children: ReactNode;
  accent?: boolean;
}) {
  return (
    <li className="flex gap-4 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-navy-800 p-5">
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-xl ${
          accent ? "bg-whatsapp text-navy-950" : "bg-navy-900 dark:bg-navy-950 text-brand-400"
        }`}
      >
        <Icon className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">{label}</p>
        <div className="mt-1">{children}</div>
      </div>
    </li>
  );
}

const linkClass =
  "break-words text-lg font-semibold text-navy-900 dark:text-white underline decoration-transparent underline-offset-4 transition-colors hover:text-brand-700 hover:decoration-brand-500";

export function Contact({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const { contact, form, anchors, services } = dict;

  return (
    <section id={anchors.contact} className="bg-slate-50 py-20 sm:py-28 dark:bg-navy-900">
      <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <SectionHeading eyebrow={contact.eyebrow} title={contact.title} intro={contact.intro} />

          <ul className="mt-10 grid gap-4">
            <ContactItem icon={WhatsAppIcon} label={contact.whatsappLabel} accent>
              <a
                href={whatsappLink(dict.common.whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {site.phoneDisplay}
              </a>
              <p className="text-sm text-slate-500 dark:text-slate-400">{contact.whatsappValue}</p>
            </ContactItem>

            <ContactItem icon={PhoneIcon} label={contact.phoneLabel}>
              <a href={site.phoneHref} className={linkClass}>
                {site.phoneDisplay}
              </a>
              <p className="text-sm text-slate-500 dark:text-slate-400">({contact.phoneNote})</p>
            </ContactItem>

            <ContactItem icon={MailIcon} label={contact.emailLabel}>
              <a href={`mailto:${site.email}`} className={linkClass}>
                {site.email}
              </a>
            </ContactItem>

            <ContactItem icon={ShareIcon} label={contact.socialLabel}>
              <ul className="mt-1 space-y-2">
                {site.social.map((network) => (
                  <li key={network.id}>
                    <a
                      href={network.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-2.5 ${linkClass}`}
                    >
                      <SocialLogo id={network.id} shape="square" className="size-6" />
                      {network.name}
                      <span className="text-base font-normal text-slate-500 dark:text-slate-400">{network.handle}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{contact.socialNote}</p>
            </ContactItem>

            <ContactItem icon={MapPinIcon} label={contact.areaLabel}>
              <p className="text-lg font-semibold text-navy-900 dark:text-white">{contact.areaValue}</p>
            </ContactItem>
          </ul>
        </div>

        <ContactForm
          lang={lang}
          labels={form}
          services={services.items.map((item) => item.title)}
          phoneError={dict.account.errors.phone}
          whatsappNumber={site.whatsappNumber}
        />
      </Container>
    </section>
  );
}
