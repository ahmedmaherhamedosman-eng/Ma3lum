import { useEffect, useState } from "react";
import { FacebookIcon, TikTokIcon, YoutubeIcon } from "@/components/SocialIcons";
import { supabase } from "@/integrations/supabase/client";

export const defaultSocialLinks = [
  {
    platform: "facebook",
    label: "فيسبوك",
    href: "https://www.facebook.com/people/%D9%85%D9%8E%D8%B9%D9%84%D9%8F%D9%88%D9%85-%D8%A7%D9%84%D8%AA%D8%B9%D9%84%D9%8A%D9%85%D9%8A%D8%A9/61592678940406/?rdid=zpQTm0J8hUEWSdKW&share_url=https%3A%2F%2Fwww.facebook.com%2Fshare%2F1AqyVbBk9s%2F",
    icon: FacebookIcon,
  },
  {
    platform: "youtube",
    label: "يوتيوب",
    href: "https://www.youtube.com/@ma3looom",
    icon: YoutubeIcon,
  },
  {
    platform: "tiktok",
    label: "تيك توك",
    href: "https://www.tiktok.com/@ma3loom2026",
    icon: TikTokIcon,
  },
] as const;

export type SocialLink = (typeof defaultSocialLinks)[number];

// Module-level cache: header + footer mount this hook together, but the
// social_links table only needs one fetch per page load.
let cachedLinks: SocialLink[] | null = null;
let linksPromise: Promise<SocialLink[]> | null = null;

function loadSocialLinks(): Promise<SocialLink[]> {
  if (cachedLinks) return Promise.resolve(cachedLinks);
  if (!linksPromise) {
    linksPromise = Promise.resolve(
      supabase
        .from("social_links" as never)
        .select("platform, url")
      .then(({ data }: { data: { platform: string; url: string }[] | null }) => {
        if (!data) return [...defaultSocialLinks];
        const urls = new Map(data.map((item) => [item.platform, item.url]));
        cachedLinks = defaultSocialLinks.map((link) => ({
          ...link,
          href: urls.get(link.platform) || link.href,
        }));
        return cachedLinks;
        }),
    );
  }
  return linksPromise;
}

export function useSocialLinks() {
  const [links, setLinks] = useState<SocialLink[]>(
    () => cachedLinks ?? [...defaultSocialLinks],
  );

  useEffect(() => {
    let active = true;
    void loadSocialLinks().then((loaded) => {
      if (active) setLinks(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  return links.filter((link) => link.href.trim());
}