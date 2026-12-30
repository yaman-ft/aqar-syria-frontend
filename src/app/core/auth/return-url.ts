import { MarketplaceCapability } from '../api/models';

const ownerPaths = [
  /^\/account\/owner(?:\/(?:properties|listings|properties\/new|listings\/new|renewals|verification|contact-requests))?$/,
  /^\/account\/owner\/properties\/[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}(?:\/(?:edit|media|verification))?$/,
  /^\/account\/owner\/listings\/[1-9]\d{0,15}(?:\/(?:edit|history))?$/,
  /^\/account\/owner\/contact-requests\/[1-9]\d{0,15}$/,
];

const organizationPaths = ownerPaths.map(
  (pattern) => new RegExp(pattern.source.replace('/owner', '/organization')),
);

export function authorizedReturn(
  url: string | null,
  has: (capability: MarketplaceCapability) => boolean,
): string | null {
  if (!url || url.length > 1500 || /[\\\u0000-\u0020\u007f]/.test(url)) return null;
  if (url === '/organization-invitations/respond') return url;
  const [path] = url.split(/[?#]/, 1);
  if (/^\/(?:listings(?:\/[a-z0-9-]{1,160})?|map|home|about-us)?$/.test(path)) return url;
  if (/^\/account\/(?:profile|security|notifications)$/.test(path)) return url;
  if (has('owner_workspace') && ownerPaths.some((pattern) => pattern.test(path))) return url;
  if (/^\/account\/organizations(?:\/apply)?$/.test(path)) return url;
  if (
    has('organization_workspace') &&
    (organizationPaths.some((pattern) => pattern.test(path)) ||
      /^\/account\/organization\/(?:profile|members|invitations)$/.test(path))
  )
    return url;
  if (path === '/account/favorites' && has('listing_favorites')) return url;
  if (/^\/account\/contact-requests(?:\/[1-9]\d{0,15})?$/.test(path) && has('contact_requests'))
    return url;
  if (!has('seeker_workspace')) return null;
  if (
    /^\/account\/seeker(?:\/(?:recommendations|preferences(?:\/new|\/[1-9]\d{0,15}\/edit)?))?$/.test(
      path,
    )
  )
    return url;
  if (path === '/account/seeker/favorites' && has('listing_favorites')) return url;
  if (
    /^\/account\/seeker\/contact-requests(?:\/[1-9]\d{0,15})?$/.test(path) &&
    has('contact_requests')
  )
    return url;
  return null;
}
