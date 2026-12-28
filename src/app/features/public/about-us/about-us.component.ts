import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Locale } from '../../../core/locale';
import { MarketHeader } from '../../../layouts/market-header';

@Component({
  imports: [RouterLink, MarketHeader],
  templateUrl: './about-us.component.html',
  styleUrl: './about-us.component.css',
})
export class AboutUsComponent {
  protected readonly locale = inject(Locale);
  protected readonly sections = [
    {
      title: ['عن المنصة', 'About the marketplace'],
      copy: [
        'تجمع المنصة الباحثين عن العقارات والمالكين والمكاتب العقارية في سوريا. يمكن مقارنة عروض البيع والإيجار حسب الموقع والنوع والمواصفات.',
        'The platform brings together property seekers, owners and real estate organizations in Syria. Compare sale and rental listings by location, property type and specifications.',
      ],
    },
    {
      title: ['رؤيتنا ورسالتنا', 'Our vision and mission'],
      copy: [
        'نسعى إلى جعل البحث العقاري في سوريا أسهل وأكثر وضوحاً. نعمل على تنظيم المعلومات، وتسهيل المقارنة، وإعطاء المستخدمين خيارات واضحة للخصوصية والتواصل.',
        'We want property discovery in Syria to be easier and clearer. Our mission is to organize listing information, make comparison practical and give people clear choices about privacy and contact.',
      ],
    },
    {
      title: ['البحث حسب الموقع', 'Search by location'],
      copy: [
        'استكشف المحافظات عبر الخريطة والمرشحات، أو احفظ تفضيلاتك لتلقي توصيات ترتبط بما تبحث عنه.',
        'Explore governorates using the map and filters, or save your preferences to see recommendations that reflect what you are looking for.',
      ],
    },
    {
      title: ['كيف تعمل المنصة', 'How it works'],
      copy: [
        'يضيف المالك العقار وصوره ثم ينشئ إعلاناً ويرسله للمراجعة. بعد نشره يمكن للباحث الاطلاع على التفاصيل وإرسال طلب تواصل إلى المعلن.',
        'An owner adds a property and its photos, creates a listing and submits it for review. Once published, seekers can read the details and send a contact request to the advertiser.',
      ],
    },
    {
      title: ['لمن صُممت المنصة', 'Who it serves'],
      copy: [
        'للباحث عن سكن أو عقار تجاري، وللمالك الذي يرغب في عرض عقاره، وللجهات العقارية التي تدير إعلاناتها عبر حساباتها المصرّح بها.',
        'AqarSyriaNL serves people searching for homes or commercial property, owners advertising their properties and real estate organizations working through authorized accounts.',
      ],
    },
    {
      title: ['الثقة والشفافية', 'Trust and transparency'],
      copy: [
        'الوضوح والخصوصية والمراجعة المسؤولة أساس المنصة. تخضع الإعلانات للمراجعة قبل النشر، ويمكن طلب مراجعة مستندات العقار. التوثيق يوضح نتيجة مراجعة المستندات ولا يضمن الملكية القانونية.',
        'Clarity, privacy and responsible review guide the marketplace. Listings are reviewed before publication, and owners can request a document review. Verification records the outcome of that review and does not guarantee legal ownership.',
      ],
    },
  ] as const;
  protected languageIndex() {
    return this.locale.current() === 'ar' ? 0 : 1;
  }
}
