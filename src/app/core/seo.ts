import { DOCUMENT } from '@angular/common';
import { inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';

interface PageMeta {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  image?: string;
  structuredData?: Record<string, unknown>;
}
@Injectable({ providedIn: 'root' })
export class Seo {
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);

  set(page: PageMeta) {
    const absolute = (path: string) => new URL(path, this.document.baseURI).href;
    const canonical = absolute(page.path);
    this.title.setTitle(`${page.title} | AqarSyriaNL`);
    this.meta.updateTag({ name: 'description', content: page.description });
    this.meta.updateTag({
      name: 'robots',
      content: page.index ? 'index,follow' : 'noindex,follow',
    });
    this.meta.updateTag({ property: 'og:title', content: page.title });
    this.meta.updateTag({ property: 'og:description', content: page.description });
    this.meta.updateTag({ property: 'og:url', content: canonical });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    if (page.image) this.meta.updateTag({ property: 'og:image', content: absolute(page.image) });
    else this.meta.removeTag("property='og:image'");

    const link =
      this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]') ??
      this.document.createElement('link');
    link.rel = 'canonical';
    link.href = canonical;
    if (!link.isConnected) this.document.head.append(link);

    this.document.getElementById('market-structured-data')?.remove();
    if (page.structuredData) {
      const script = this.document.createElement('script');
      script.id = 'market-structured-data';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify({
        '@context': 'https://schema.org',
        url: canonical,
        ...page.structuredData,
      }).replaceAll('<', '\\u003c');
      this.document.head.append(script);
    }
  }
}
