import 'react';

/** `<luuspz-signature>`, o Web Component de `public/signature/signature.js` (ver `arquitetura.md`) */
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'luuspz-signature': React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
        intro?: 'true';
        'primary-color'?: string;
        'secondary-color'?: string;
      };
    }
  }
}
