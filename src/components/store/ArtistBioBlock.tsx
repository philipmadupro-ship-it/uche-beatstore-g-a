'use client';

import { useState } from 'react';
import { MusicReactiveBackdrop } from '@/components/ui/MusicReactiveBackdrop';
import Link from 'next/link';
import { ChevronDown, Globe, Mail, ArrowRight } from '@/lib/ui/silverline';
import { ParticleText } from '@/components/store/ParticleText';
import { sanitizeUrl } from './helpers';
import { resolveCreatorLink } from '@/lib/store/social-links';
import { slugify } from '@/lib/slug';
import type { CreatorProfile } from './types';

interface Props {
  creator: CreatorProfile | null;
  accentColor?: string;
  /**
   * Draw the producer name as real text instead of the particle canvas.
   *
   * `ParticleText` runs an animation loop over a canvas sized to the container.
   * That is the signature of the storefront on a desktop, and it is the wrong
   * trade on a phone — it costs battery, it is the largest paint on the page,
   * and the name reads worse at 390px than plain type does. The Store Editor's
   * hero section exposes this per breakpoint, so the choice is the producer's
   * rather than a hardcoded media query.
   */
  plainTitle?: boolean;
}

export function ArtistBioBlock({ creator, accentColor, plainTitle = false }: Props) {
  const [licenseExpanded, setLicenseExpanded] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);
  const bioIsLong = (creator?.bio?.length ?? 0) > 160;
  const hero = sanitizeUrl(creator?.hero_image_url);

  const socialLinks: Array<{ href: string; label: string; icon: React.ReactNode; color: string }> = [];
  const instagram = resolveCreatorLink('instagram', creator?.instagram_handle);
  const twitter = resolveCreatorLink('x', creator?.twitter_handle);
  const spotify = resolveCreatorLink('spotify', creator?.spotify_url);
  const soundcloud = resolveCreatorLink('soundcloud', creator?.soundcloud_url);
  const website = resolveCreatorLink('website', creator?.website_url);
  const email = resolveCreatorLink('email', creator?.contact_email);
  if (instagram) {
    socialLinks.push({
      href: instagram.href, label: 'Instagram', color: 'hover:text-[#E1306C]', icon: (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      )
    });
  }
  if (twitter) {
    socialLinks.push({
      href: twitter.href, label: 'X / Twitter', color: 'hover:text-white', icon: (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.736-8.854L2.5 2.25h6.894l4.259 5.63zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      )
    });
  }
  if (spotify) {
    socialLinks.push({
      href: spotify.href, label: 'Spotify', color: 'hover:text-[#1DB954]', icon: (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor">
          <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />
        </svg>
      )
    });
  }
  if (soundcloud) {
    socialLinks.push({
      href: soundcloud.href, label: 'SoundCloud', color: 'hover:text-[#FF5500]', icon: (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
          <path d="M1.175 12.225c-.014.095 0 .19 0 .285l1.3 5.48H1.175c-.65 0-1.175-.524-1.175-1.175v-3.62c0-.65.524-1.175 1.175-1.175v.205zm2.6-3.92c-.65 0-1.175.524-1.175 1.175v7.63h1.3V8.48c0-.65-.474-1.175-1.125-1.175zm1.3-.3c-.65 0-1.175.524-1.175 1.175v8.43h1.3V9.18c0-.65-.474-1.155-1.125-1.175zm1.3-1.24c-.65 0-1.175.524-1.175 1.175v9.67h1.3V7.94c0-.65-.474-1.175-1.125-1.175zm1.3.175c-.65 0-1.175.524-1.175 1.175v9.495l1.3-.7V7.115c0-.65-.474-1.175-1.125-1.175zm1.3 0c-.65 0-1.175.524-1.175 1.175v9.67c.27.095.555.175.855.175.38 0 .745-.095 1.065-.27V7.115c0-.65-.474-1.175-1.125-1.175z" />
        </svg>
      )
    });
  }
  if (website) {
    socialLinks.push({ href: website.href, label: 'Website', color: 'hover:text-white', icon: <Globe size={16} /> });
  }
  if (email) {
    socialLinks.push({ href: email.href, label: email.label, color: 'hover:text-white', icon: <Mail size={15} /> });
  }

  return (
    <div className="relative w-full overflow-hidden">
      {hero ? (
        <img loading="eager" src={hero} alt="" className="absolute inset-0 z-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 z-0 bg-gradient-to-br from-white/10 via-white/[0.04] to-black" />
      )}
      {/* Gradient: darker at top so particles stand out against any hero image */}
      <div className="absolute inset-0 z-[1] bg-gradient-to-b from-black/75 via-black/65 to-black" />
      {/* Above the darkening gradient, below the type: the hero breathes with
          whatever the visitor is previewing. */}
      <MusicReactiveBackdrop className="inset-0 z-[2]" />

      <div className="relative z-10 mx-auto max-w-[1200px] py-6 text-center md:py-10">
        <div className="px-4 md:px-8">
          <p className="text-[10px] font-mono uppercase tracking-[0.3em] text-white/80 mb-2">Beat store</p>
          <h1 className="sr-only">{creator?.display_name || 'Producer'}</h1>
        </div>
        {/* ParticleText sits outside the horizontal padding so the canvas
            gets the full max-w container width. Akira Expanded is extremely
            wide — every pixel counts before the font-scale-down kicks in. */}
        {plainTitle ? (
          <p
            aria-hidden
            className="px-4 font-heading break-words text-[32px] leading-[1.05] md:px-8 md:text-[56px]"
            style={{ color: accentColor || '#FFFFFF' }}
          >
            {creator?.display_name || 'Producer'}
          </p>
        ) : (
          <ParticleText
            text={creator?.display_name || 'Producer'}
            color={accentColor || '#FFFFFF'}
            className="relative w-full h-[80px] md:h-[140px]"
          />
        )}
        <div className="px-4 md:px-8">
        {creator?.bio && (
          <div className="mt-4">
            {/* The producer's storefront text colour (`--store-text`, set by
                `storefrontThemeStyle`) at the 80% body copy uses; outside a
                storefront root it falls back to exactly `text-white/80`. */}
            <p
              className={`mx-auto max-w-2xl text-xs leading-relaxed transition-all ${bioIsLong && !bioExpanded ? 'line-clamp-3' : ''}`}
              style={{ color: 'color-mix(in srgb, var(--store-text, #FFFFFF) 80%, transparent)' }}
            >
              {creator.bio}
            </p>
            {bioIsLong && (
              <button
                onClick={() => setBioExpanded((o) => !o)}
                className="mx-auto mt-1.5 text-[11px] font-mono text-white/60 hover:text-white/80 transition-colors flex items-center gap-1"
              >
                {bioExpanded ? 'Read less' : 'Read more'}
                <ChevronDown size={10} className={`transition-transform ${bioExpanded ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>
        )}
        {creator?.license_notes && (
          <div className="mx-auto mt-4 max-w-2xl">
            <button
              onClick={() => setLicenseExpanded((o) => !o)}
              className="mx-auto flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-white/60 hover:text-white/80 transition-colors"
            >
              License Terms
              <ChevronDown size={11} className={`transition-transform ${licenseExpanded ? 'rotate-180' : ''}`} />
            </button>
            {licenseExpanded && (
              <p className="mt-2 text-[11px] font-mono text-[var(--text-readable)] leading-relaxed whitespace-pre-wrap bg-white/[0.04] rounded-lg px-3 py-2 border border-white/10">
                {creator.license_notes}
              </p>
            )}
          </div>
        )}

        {/* Calm chrome: one quiet text link + icon-only socials, so the
            hero stays a gallery header, not a button bar. */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
          {creator?.display_name && (
            <Link
              href={`/store/producer/${slugify(creator.display_name)}`}
              className="tap group inline-flex min-h-8 pointer-coarse:min-h-11 items-center gap-1.5 rounded-md border border-white/15 bg-gradient-to-b from-white/10 to-white/[0.03] px-2.5 text-[9px] font-mono uppercase tracking-wider text-white/80 transition-colors hover:border-white/20 hover:text-white"
            >
              View full profile
              <ArrowRight size={11} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
          {socialLinks.length > 0 && (
            <span className="flex flex-wrap justify-center items-center gap-1.5">
              {socialLinks.map(({ href, label, icon, color }) => (
                <a
                  key={href}
                  href={href}
                  target={href.startsWith('mailto:') ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  title={label}
                  aria-label={label}
                  className={`tap flex w-9 h-9 items-center justify-center rounded-md hover:bg-white/5 text-white/60 ${color} transition-colors`}
                >
                  {icon}
                </a>
              ))}
            </span>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
