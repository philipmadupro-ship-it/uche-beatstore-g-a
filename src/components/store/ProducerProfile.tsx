'use client';

/**
 * The "About the producer" block — name + bio + social icons. Repeated
 * in the Producer tab of /store/projects/[id], /store/projects/access/
 * [token], and /store/playlists/[id]. Centralised here so adding a new
 * social (or restyling the row) is one edit.
 */

import Link from 'next/link';
import { Mail, Globe, AtSign, Link2 } from '@/lib/ui/silverline';
import { slugify } from '@/lib/slug';
import { resolveCreatorLink } from '@/lib/store/social-links';

export interface ProducerProfileCreator {
  display_name?: string | null;
  bio?: string | null;
  instagram_handle?: string | null;
  twitter_handle?: string | null;
  website_url?: string | null;
  contact_email?: string | null;
}

export function ProducerProfile({ creator }: { creator: ProducerProfileCreator | null }) {
  if (!creator?.display_name) {
    return <p className="text-[13px] text-white/50">Producer details unavailable.</p>;
  }
  const instagram = resolveCreatorLink('instagram', creator.instagram_handle);
  const twitter = resolveCreatorLink('x', creator.twitter_handle);
  const website = resolveCreatorLink('website', creator.website_url);
  const email = resolveCreatorLink('email', creator.contact_email);
  return (
    <>
      <Link
        href={`/store/producer/${slugify(creator.display_name)}`}
        className="inline-block max-w-full text-[20px] font-semibold text-white hover:text-white transition-colors break-all"
      >
        {creator.display_name}
      </Link>
      {creator.bio && (
        <p className="mt-3 text-[13px] text-white/65 leading-relaxed max-w-2xl whitespace-pre-line">
          {creator.bio}
        </p>
      )}
      <div className="mt-5 flex items-center gap-2 flex-wrap">
        {instagram && (
          <SocialIcon href={instagram.href} title="Instagram">
            <AtSign size={14} />
          </SocialIcon>
        )}
        {twitter && (
          <SocialIcon href={twitter.href} title="X / Twitter">
            <Link2 size={14} />
          </SocialIcon>
        )}
        {website && (
          <SocialIcon href={website.href} title="Website">
            <Globe size={14} />
          </SocialIcon>
        )}
        {email && (
          <SocialIcon href={email.href} title="Email">
            <Mail size={14} />
          </SocialIcon>
        )}
      </div>
    </>
  );
}

function SocialIcon({ href, title, children }: { href: string; title: string; children: React.ReactNode }) {
  const isMail = href.startsWith('mailto:');
  return (
    <a
      href={href}
      title={title}
      target={isMail ? undefined : '_blank'}
      rel={isMail ? undefined : 'noopener noreferrer'}
      aria-label={title}
      className="flex size-10 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.05] text-white/65 transition-colors hover:bg-white/[0.10] hover:text-white"
    >
      {children}
    </a>
  );
}
