import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { providePrimeNG } from 'primeng/config';

const marketplace = definePreset(Aura, {
  semantic: {
    formField: {
      paddingX: '.75rem',
      paddingY: '.65rem',
      borderRadius: 'var(--control-radius)',
      focusRing: { width: '2px', style: 'solid', color: 'var(--primary)', offset: '2px' },
    },
    overlay: {
      select: { borderRadius: 'var(--radius)', shadow: 'var(--shadow)' },
      popover: { borderRadius: 'var(--radius)', shadow: 'var(--shadow)' },
      modal: { borderRadius: 'var(--radius)', shadow: 'var(--shadow)' },
    },
    colorScheme: {
      light: {
        primary: {
          color: 'var(--primary)',
          contrastColor: '#ffffff',
          hoverColor: 'var(--primary-hover)',
          activeColor: 'var(--primary-active)',
        },
      },
    },
  },
  components: {
    button: {
      root: {
        borderRadius: 'var(--control-radius)',
        paddingY: '.65rem',
        transitionDuration: 'var(--motion)',
      },
    },
    inputtext: { root: { borderRadius: 'var(--control-radius)', borderColor: 'var(--border)' } },
    select: { root: { borderRadius: 'var(--control-radius)', borderColor: 'var(--border)' } },
    multiselect: { root: { borderRadius: 'var(--control-radius)', borderColor: 'var(--border)' } },
    checkbox: { root: { borderRadius: '5px', transitionDuration: 'var(--motion)' } },
    radiobutton: { root: { transitionDuration: 'var(--motion)' } },
    tabs: { root: { transitionDuration: 'var(--motion)' } },
    dialog: { root: { borderRadius: 'var(--radius)', shadow: 'var(--shadow)' } },
    drawer: { root: { borderColor: 'var(--border)', shadow: 'var(--shadow)' } },
    menu: { root: { borderRadius: 'var(--control-radius)', shadow: 'var(--shadow)' } },
    tooltip: { root: { background: 'var(--deep)', color: 'var(--surface)', borderRadius: '6px' } },
    skeleton: { root: { borderRadius: 'var(--control-radius)', background: 'var(--mist)' } },
    paginator: { root: { borderRadius: 'var(--control-radius)', gap: '.45rem' } },
    toast: { root: { borderRadius: 'var(--radius)', transitionDuration: 'var(--motion)' } },
  },
});

export function provideLicensedMarketplacePrime(license: string) {
  return providePrimeNG({
    license,
    theme: {
      preset: marketplace,
      options: {
        darkModeSelector: false,
        cssLayer: { name: 'primeng', order: 'theme, base, primeng, components, utilities' },
      },
    },
  });
}
