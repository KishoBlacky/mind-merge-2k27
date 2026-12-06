// Unique futuristic vector icons mapped to each Mind Merge 2K27 event slug.

const BASE_PROPS = {
  viewBox: '0 0 32 32',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.75',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
};

const ICONS = {
  'business-quiz': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M12 22h8" />
      <path d="M13 26h6" />
      <path d="M10 14a6 6 0 1 1 9.5 4.9c-.9.6-1.5 1.4-1.5 2.4V22h-4v-.7c0-1-.6-1.8-1.5-2.4A6 6 0 0 1 10 14Z" />
      <path d="M16 11v3l2 1.5" />
    </svg>
  ),

  'best-marketer': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M5 18v-4a2 2 0 0 1 2-2h4l10-5v18l-10-5H7a2 2 0 0 1-2-2Z" />
      <path d="M11 20v6a2 2 0 0 1-4 0v-6" />
      <path d="M25 13c1.6 1.5 1.6 4.5 0 6" />
      <path d="M28 10.5c2.5 2.8 2.5 8.2 0 11" />
    </svg>
  ),

  'content-creation-poster-meme-creation': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <rect x="4" y="6" width="24" height="20" rx="3" />
      <path d="M8 21l5-5 4 4 3-3 4 4" />
      <circle cx="11.5" cy="11.5" r="2" />
      <path d="M21 10l2-2 2 2" />
    </svg>
  ),

  'best-ceo': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M5 23h22l-2-12-5 5-4-8-4 8-5-5-2 12Z" />
      <path d="M7 26h18" />
      <circle cx="16" cy="6" r="1.2" fill="currentColor" />
    </svg>
  ),

  'business-auction': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M13 6l6 6-4 4-6-6 4-4Z" />
      <path d="M17 14l8 8" />
      <path d="M11 8l-2-2" />
      <path d="M20 11l2-2" />
      <rect x="5" y="24" width="12" height="3" rx="1.2" />
    </svg>
  ),

  adspark: (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M17 4L7 18h8l-1 10 11-15h-8l0-9Z" />
    </svg>
  ),

  'corporate-walk': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <polygon points="16,4 27,13 22,27 10,27 5,13" />
      <path d="M5 13h22" />
      <path d="M16 4l-4 9 4 14 4-14-4-9Z" />
    </svg>
  ),

  'cultural-group-dance': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M12 22V8l13-3v14" />
      <circle cx="9" cy="23" r="3" />
      <circle cx="22" cy="20" r="3" />
      <path d="M12 12l13-3" />
    </svg>
  ),

  'ipl-auction': (className) => (
    <svg className={className} {...BASE_PROPS}>
      <path d="M10 6h12v7a6 6 0 0 1-12 0V6Z" />
      <path d="M10 8H6v3a3 3 0 0 0 4 2.8" />
      <path d="M22 8h4v3a3 3 0 0 1-4 2.8" />
      <path d="M16 19v4" />
      <path d="M11 26h10" />
    </svg>
  ),
};

export default function EventIcon({ slug, className = 'h-6 w-6' }) {
  const render = ICONS[slug];
  if (render) return render(className);
  return (
    <svg className={className} {...BASE_PROPS}>
      <circle cx="16" cy="16" r="10" />
      <path d="M16 10v6l4 2" />
    </svg>
  );
}
